-- Verificación pública de certificados y apertura del PDF original.
-- Aplicado en Supabase como migraciones certificado_original_busqueda y certificado_original_cedula_bcrypt.
-- Los datos (hash bcrypt de la cédula, clave del PDF e id del archivo en Drive) NO van en este repositorio.
--
-- buscar_certificado(consulta): pública. Busca por ID, código de integridad, código de verificación (clave),
--   cédula o nombre completo exacto. Devuelve original=true solo con la clave o la cédula, que únicamente tiene
--   el titular (el código de integridad y el ID aparecen en la carpeta pública de Drive).
-- abrir_certificado(id, prueba, ip): solo service_role (la usa la función certificado-original). Devuelve la clave
--   y el archivo si la prueba es la clave o la cédula de ese certificado.
-- Límite: 30 búsquedas y 20 aperturas por IP cada 10 minutos.

create table if not exists public.certificado_acceso (
  id_certificado text primary key,
  cedula_hash text,          -- bcrypt de los dígitos de la cédula (nunca la cédula completa)
  clave text not null,       -- código de verificación impreso junto al QR; abre el PDF cifrado
  pdf_drive_id text,
  nombre_norm text,
  creado_en timestamptz default now()
);
alter table public.certificado_acceso enable row level security;
revoke all on public.certificado_acceso from anon, authenticated;

create table if not exists public.intentos_verificacion (ip text not null, tipo text not null, ts timestamptz not null default now());
create index if not exists intentos_verificacion_ip_ts on public.intentos_verificacion(ip, ts);
alter table public.intentos_verificacion enable row level security;
revoke all on public.intentos_verificacion from anon, authenticated;

create or replace function public._norm_nombre(t text) returns text language sql immutable set search_path = public as $$
  select btrim(regexp_replace(translate(lower(coalesce(t,'')),'áéíóúäëïöüàèìòùñç','aeiouaeiouaeiounc'),'[^a-z ]+|\s+',' ','g'))
$$;

create or replace function public._cedula_ok(p_texto text, p_hash text) returns boolean language sql stable set search_path = public, extensions as $$
  select p_hash is not null and length(regexp_replace(coalesce(p_texto,''),'\D','','g')) between 5 and 12
     and extensions.crypt(regexp_replace(p_texto,'\D','','g'), p_hash) = p_hash
$$;
revoke all on function public._cedula_ok(text,text) from public, anon, authenticated;

create or replace function public._limite(p_ip text, p_tipo text, p_max int, p_min int) returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from public.intentos_verificacion where ts < now() - interval '1 day';
  select count(*) into n from public.intentos_verificacion where ip = p_ip and tipo = p_tipo and ts > now() - make_interval(mins => p_min);
  if n >= p_max then return true; end if;
  insert into public.intentos_verificacion(ip, tipo) values (p_ip, p_tipo);
  return false;
end $$;
revoke all on function public._limite(text,text,int,int) from public, anon, authenticated;

create or replace function public.buscar_certificado(p_consulta text)
returns table(id_certificado text, nombre text, curso text, fecha_texto text, codigo text, estado text, vigente boolean,
              documento text, url_drive text, modo text, original boolean, limite boolean)
language plpgsql volatile security definer set search_path = public as $$
declare q text := upper(regexp_replace(btrim(coalesce(p_consulta,'')),'\s+','','g'));
        ip text; nn text; m text;
begin
  ip := btrim(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for',''),',',1));
  if ip = '' then ip := coalesce(current_setting('request.headers', true)::json->>'cf-connecting-ip','?'); end if;
  if length(btrim(coalesce(p_consulta,''))) < 4 then return; end if;
  if public._limite(ip, 'buscar', 30, 10) then
    return query select null::text,null::text,null::text,null::text,null::text,null::text,null::boolean,null::text,null::text,null::text,null::boolean,true;
    return;
  end if;
  if q ~ '^[A-Z]+-\d{4}-\d{4}$' then m := 'id';
  elsif q ~ '^[A-Z2-7]{5}-[A-Z2-7]{5}$' then m := 'codigo';
  elsif q ~ '^[A-Z0-9]{4}-[A-Z0-9]{4}$' then m := 'clave';
  elsif regexp_replace(q,'[\d.\-]','','g') = '' and length(regexp_replace(q,'\D','','g')) between 5 and 12 then m := 'cedula';
  else m := 'nombre'; nn := public._norm_nombre(p_consulta);
       if coalesce(array_length(regexp_split_to_array(nn,' '),1),0) < 2 then return; end if;
  end if;

  return query
  select r.id_certificado, r.nombre, r.curso, r.fecha, r.codigo,
         case when upper(r.estado) like 'V%LIDO' then 'emitido' else 'revocado' end,
         (upper(r.estado) like 'V%LIDO'),
         case when r.cedula_ultimos3 is not null then 'C.C. terminada en ' || r.cedula_ultimos3 end,
         r.url_drive, m, (m in ('clave','cedula')), false
  from public.registro_certificados r
  left join public.certificado_acceso a on a.id_certificado = r.id_certificado
  where case m
    when 'id' then upper(r.id_certificado) = q
    when 'codigo' then upper(r.codigo) = q
    when 'clave' then upper(a.clave) = q
    when 'cedula' then public._cedula_ok(q, a.cedula_hash)
    else public._norm_nombre(r.nombre) = nn end
  union all
  select c.id_certificado, c.nombre_estudiante, c.nombre_curso, null::text, c.codigo, c.estado,
         (c.estado = 'emitido' and (c.vigente_hasta is null or c.vigente_hasta >= current_date)),
         case when c.cedula is not null then 'C.C. terminada en ' || right(c.cedula,3) end,
         c.url_drive, m, (m in ('clave','cedula')), false
  from public.certificados c
  where c.estado in ('emitido','revocado')
    and not exists (select 1 from public.registro_certificados r2 where r2.id_certificado = c.id_certificado)
    and case m
    when 'id' then upper(c.id_certificado) = q
    when 'codigo' then upper(c.codigo) = q
    when 'clave' then upper(c.clave) = q
    when 'cedula' then regexp_replace(coalesce(c.cedula,''),'\D','','g') = regexp_replace(q,'\D','','g')
    else public._norm_nombre(c.nombre_estudiante) = nn end
  limit 20;
end $$;
revoke all on function public.buscar_certificado(text) from public;
grant execute on function public.buscar_certificado(text) to anon, authenticated;

create or replace function public.abrir_certificado(p_id text, p_prueba text, p_ip text)
returns table(id_certificado text, clave text, pdf_drive_id text, url_drive text, nombre text, limite boolean)
language plpgsql security definer set search_path = public as $$
declare q text := upper(regexp_replace(btrim(coalesce(p_prueba,'')),'\s+','','g'));
begin
  if public._limite(coalesce(nullif(btrim(p_ip),''),'?'), 'abrir', 20, 10) then
    return query select null::text,null::text,null::text,null::text,null::text,true; return;
  end if;
  if q = '' then return; end if;
  return query
  select r.id_certificado, a.clave, a.pdf_drive_id, r.url_drive, r.nombre, false
  from public.registro_certificados r join public.certificado_acceso a on a.id_certificado = r.id_certificado
  where upper(r.id_certificado) = upper(btrim(p_id)) and upper(r.estado) like 'V%LIDO'
    and (upper(a.clave) = q or public._cedula_ok(q, a.cedula_hash))
  union all
  select c.id_certificado, c.clave, null::text, c.url_drive, c.nombre_estudiante, false
  from public.certificados c
  where upper(c.id_certificado) = upper(btrim(p_id)) and c.estado = 'emitido' and c.clave is not null
    and not exists (select 1 from public.registro_certificados r2 where r2.id_certificado = c.id_certificado)
    and (upper(c.clave) = q or (length(regexp_replace(q,'\D','','g'))>=5 and regexp_replace(coalesce(c.cedula,''),'\D','','g') = regexp_replace(q,'\D','','g')))
  limit 1;
end $$;
revoke all on function public.abrir_certificado(text,text,text) from public, anon, authenticated;
grant execute on function public.abrir_certificado(text,text,text) to service_role;

-- Para cada certificado nuevo, el agente de certificados debe insertar su fila:
-- insert into public.certificado_acceso(id_certificado, cedula_hash, clave, pdf_drive_id)
-- values ('ACAD-2026-0011', '<bcrypt $2a$ de los dígitos de la cédula>', '<clave>', '<id del PDF en Drive>');
