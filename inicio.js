// AcademIA · página inicial: partículas, áreas, catálogo de cursos (editable en Gestión), ficha con inscripción y pago,
// verificación de certificados contra el registro oficial y animaciones. Respeta "reducir movimiento".
// Supabase se carga aparte: si su servidor no responde, el resto de la página funciona igual.
let _sb;
const sb=()=>(_sb??=import('./supabase-client.js').then(m=>m.supabase));

const WA='573165556054';
const wa=t=>'https://wa.me/'+WA+'?text='+encodeURIComponent(t);
document.getElementById('wa').href=wa('Hola AcademIA, quiero información sobre sus cursos.');
document.getElementById('diag').href=wa('Hola AcademIA, quiero agendar una sesión de diagnóstico de 30 minutos para mi equipo.');
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- datos del catálogo 2026 ---------- */
const L=(n,t,h,c)=>({n,t,h,c});
const AREAS=[
{id:'sal',name:'Salud y emergencias',shape:'salud',color:'#F0574A',t:'#a92b32',ally:true,
 lead:'Aprender para saber actuar. Treinta y tres cursos, programas y diplomados, desde los primeros auxilios hasta la especialización clínica.',
 levels:[
 L('Nivel 1','Básico y humanización','',[['SAL-01','Primeros auxilios básicos'],['SAL-02','Primeros auxilios psicológicos'],['SAL-03','Soporte Vital Básico (SVB/BLS) y uso del DEA'],['SAL-04','Humanización de los servicios de salud'],['SAL-05','Seguridad del paciente'],['SAL-06','Gestión del duelo']]),
 L('Nivel 2','Atención integral y habilitación','',[['SAL-07','Atención integral a víctimas de violencia sexual y de género'],['SAL-08','Atención integral a víctimas de ataques con agentes químicos'],['SAL-09','Atención integral a víctimas del conflicto armado'],['SAL-10','Cuidado integral al adulto mayor'],['SAL-11','Salud mental y manejo de sustancias psicoactivas'],['SAL-12','Manejo del dolor y cuidados paliativos'],['SAL-13','Correcto llenado del certificado de defunción']]),
 L('Nivel 3','Competencias clínicas y emergencias','',[['SAL-14','Primeros auxilios avanzados'],['SAL-15','Triage'],['SAL-16','Manejo de hemorragias obstétricas — Código Rojo'],['SAL-17','Conducción de vehículos de emergencia (COVEM)'],['SAL-18','Administración segura de medicamentos'],['SAL-19','Toma y transporte de muestras de laboratorio'],['SAL-20','Manejo de pruebas en punto de atención (POCT)'],['SAL-21','Citología cervicouterina'],['SAL-22','Curso de sutura'],['SAL-23','Electrocardiografía básica y avanzada']]),
 L('Nivel 4','Especialización','',[['SAL-24','Soporte Vital Cardiovascular Avanzado (SVCA/ACLS)'],['SAL-25','Soporte Vital en Trauma Prehospitalario (SVT)'],['SAL-26','AIEPI — Atención Integrada a las Enfermedades Prevalentes de la Infancia (clínico y comunitario)'],['SAL-27','Programa Ampliado de Inmunizaciones (PAI)'],['SAL-28','Estrategia IAMII — Instituciones Amigas de la Mujer y la Infancia Integral'],['SAL-29','Diplomado en Urgencias y Emergencias'],['SAL-30','Diplomado en UCI Adulto'],['SAL-31','Diplomado en UCI Pediátrico'],['SAL-32','Diplomado en UCI Neonatal'],['SAL-33','Diplomado en Trauma en Medios Prehospitalarios y Hospitalarios (A.P.H.)']])]},
{id:'emp',name:'Empresas e instituciones',shape:'escudo',color:'#F59E3B',t:'#b45309',ally:true,
 lead:'Preparados para responder. Catorce cursos para empresas e instituciones, del autocuidado a la preparación institucional, en jornadas, ciclos o procesos progresivos.',
 levels:[
 L('Nivel 1','Prevención y autocuidado','',[['EMP-01','Prevención de accidentes y cultura de seguridad'],['EMP-02','Identificación de situaciones de riesgo y actuación preventiva'],['EMP-03','Seguridad y autocuidado en el entorno laboral']]),
 L('Nivel 2','Bienestar y atención integral','',[['EMP-04','Salud mental en el entorno laboral'],['EMP-05','Manejo del estrés y situaciones de crisis'],['EMP-06','Comunicación y trabajo en equipo durante emergencias']]),
 L('Nivel 3','Respuesta a emergencias','',[['EMP-07','Atención inicial de emergencias y activación del sistema de respuesta'],['EMP-08','Atención de emergencias médicas en entornos laborales'],['EMP-09','Prevención y control de incendios'],['EMP-10','Manejo de extintores y técnicas básicas de extinción'],['EMP-11','Evacuación, organización y respuesta ante emergencias']]),
 L('Nivel 4','Preparación institucional','',[['EMP-12','Formación y entrenamiento de brigadas de emergencia'],['EMP-13','Simulacros y ejercicios de respuesta'],['EMP-14','Preparación para emergencias y continuidad de la respuesta institucional']])]},
{id:'sol',name:'Energía solar fotovoltaica',shape:'sol',color:'#F5C542',t:'#a16207',
 lead:'Energía solar en práctica. Siete cursos y 300 horas en tres niveles, desde la electricidad básica hasta el diseño de sistemas desde cero.',
 levels:[
 L('Nivel 1','Inicial','60 horas',[['SOL-01','Electricidad, normas eléctricas y equipos de protección personal','30 horas','Prerrequisito de todos los cursos de la ruta solar.'],['SOL-02','Instalación y mantenimiento de sistemas solares fotovoltaicos aislados','30 horas','Básico 1 en instalaciones solares fotovoltaicas.']]),
 L('Nivel 2','Intermedio','120 horas',[['SOL-03','Instalación y mantenimiento de sistemas solares fotovoltaicos híbridos','60 horas','Básico 2 en instalaciones solares fotovoltaicas.'],['SOL-04','Instalación y mantenimiento de sistemas solares fotovoltaicos a red','60 horas','Básico 3 en instalaciones solares fotovoltaicas.']]),
 L('Nivel 3','Avanzado','120 horas',[['SOL-05','Diseño de sistemas solares fotovoltaicos desde cero','40 horas','Avanzado 1. A. Sistemas aislados · B. Sistemas híbridos · C. Sistemas a red.'],['SOL-06','Emplazamiento de soportes para sistemas de energía solar fotovoltaica','40 horas','Avanzado 2. A. Diseño de estructuras de soporte · B. Evaluación de cubiertas para instalar sistemas solares.'],['SOL-07','Diseño e instalación de sistemas de bombeo solar','40 horas','Avanzado 3 en instalaciones solares fotovoltaicas.']])]},
{id:'ac',name:'Ingeniería, energía e IA',shape:'ia',color:'#4CC3D9',t:'#0e7490',virtual:true,
 lead:'Cursos virtuales en el aula de academia-ia.cl: inteligencia artificial, datos, diseño digital, energía y sostenibilidad, con casos de la industria.',
 levels:[
 L('Aula virtual','IA, datos y diseño digital','',[
  ['AC-01','Introducción a la Inteligencia Artificial','Fundamentos de IA · 3 contenidos','Una base para comprender qué es la IA, reconocer sus aplicaciones y evaluar sus posibilidades, sus límites y sus riesgos.','Personas que buscan un primer acercamiento a la inteligencia artificial.',['Fundamentos y evolución de la inteligencia artificial','Aplicaciones y herramientas','Sesgos, errores, privacidad y uso responsable']],
  ['AC-02','Gemelos digitales y Machine Learning para mantenimiento predictivo','IA aplicada a la industria · 5 módulos','Integra telemetría industrial y modelos de aprendizaje automático para detectar fallas y estimar la vida útil remanente de los equipos, con Python o MATLAB.','Requisitos: diseño de experimentos, estadística descriptiva y sistemas mecánicos y de fluidos.',['Adquisición de datos y fundamentos de IIoT','Procesamiento de señales y extracción de características','Clasificación para diagnóstico de fallas','Regresión y estimación de vida útil remanente (RUL)','Integración y despliegue de gemelos digitales']],
  ['AC-03','Desarrollo de productos mediante plataformas digitales con Onshape','Diseño e ingeniería · 5 módulos','Diseño paramétrico 3D en la nube: modela piezas, crea ensamblajes, genera planos de fabricación y colabora en tiempo real.','Diseñadores industriales, ingenieros mecánicos, estudiantes de ingeniería y creadores de prototipos.',['CAD en la nube, interfaz y navegación','Modelado paramétrico: bocetos, extrusión, revolución y barrido','Ensamblajes, grados de libertad y restricciones mecánicas','Versiones, ramificaciones y trabajo colaborativo','Planos, tolerancias y listas de materiales (BOM)']]]),
 L('Aula virtual','Energía y sostenibilidad','',[
  ['AC-04','Control eficiente de sistemas de generación de vapor','Procesos industriales · 5 módulos','Competencias para evaluar y operar sistemas de vapor y diseñar estrategias de control que mejoren la eficiencia energética y la confiabilidad.','Ingenieros de planta, operadores de calderas, técnicos de mantenimiento y supervisores de procesos energéticos.',['Termodinámica, balances de masa y energía y propiedades del vapor','Tipologías de calderas y selección de equipos','Combustión, purgas y recuperación de calor','Control automatizado de nivel, presión y combustión','Mantenimiento, tratamiento de agua, seguridad y normativa']],
  ['AC-05','Optimización energética de sistemas basada en ISO 50001','Gestión energética · 5 módulos','Estructura, implementa y audita un Sistema de Gestión de la Energía para detectar ineficiencias y planificar la mejora continua.','Gestores energéticos, consultores ambientales, directores de operaciones y responsables de sostenibilidad.',['Fundamentos de ISO 50001 y transición energética industrial','Revisión energética, líneas base e indicadores de desempeño','Controles operacionales y diseño eficiente de equipos','Operación, medición y verificación con el protocolo IPMVP','Auditoría interna, no conformidades y mejora continua']],
  ['AC-06','Medición de huella de carbono para organizaciones','Sostenibilidad · 5 módulos','Convierte datos operativos en inventarios de emisiones de gases de efecto invernadero y diseña estrategias de mitigación con GHG Protocol e ISO 14064.','Analistas de sostenibilidad, ingenieros ambientales, consultores y líderes de responsabilidad social empresarial.',['Cambio climático, ciclo del carbono y compromisos globales','GHG Protocol e ISO 14064-1','Emisiones directas e indirectas: alcances 1, 2 y 3','Factores de emisión y herramientas digitales de cálculo','Mitigación, mercados de carbono y reportes ESG']]])]}
];
/* ---------- catálogo editable: Gestión → Catálogo de cursos (tabla catalogo_cursos) ----------
   Cada curso lleva c.info con sus datos por nombre. Si la base responde en menos de 2 s, su catálogo
   reemplaza al incluido aquí; si no, la página usa este como respaldo. */
AREAS.forEach(a=>a.levels.forEach(l=>l.c.forEach(c=>{c.info=a.id==='sol'?{duracion:c[2],nota:c[3]}:a.id==='ac'?{formato:c[2],descripcion:c[3],para:c[4],contenidos:c[5]}:{}})));
try{const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),2000);
 const r=await fetch('https://svdxmpfbiyqjfyrfyrhx.supabase.co/rest/v1/catalogo_cursos?select=*&activo=eq.true&order=orden.asc,codigo.asc',
  {headers:{apikey:'sb_publishable_FvOzAiAmH7gT8fENj8OEeA_u7m1WDFj'},signal:ctl.signal});clearTimeout(tm);
 const filas=r.ok?await r.json():[];
 if(Array.isArray(filas)&&filas.length)AREAS.forEach(a=>{const grupos=new Map();
  filas.filter(f=>f.area===a.id).forEach(f=>{const k=f.nivel+'|'+f.ruta;if(!grupos.has(k))grupos.set(k,L(f.nivel,f.ruta,f.horas_nivel||'',[]));
   const c=[f.codigo,f.nombre];c.info={formato:f.formato,duracion:f.duracion,descripcion:f.descripcion,para:f.para,nota:f.nota,contenidos:f.contenidos||[]};
   const g=grupos.get(k);g.c.push(c);if(f.horas_nivel)g.h=f.horas_nivel});
  a.levels=[...grupos.values()]})}catch{}
const ALL=[];AREAS.forEach(a=>a.levels.forEach(l=>l.c.forEach(c=>ALL.push({a,l,c}))));
AREAS.forEach(a=>a.count=a.levels.reduce((s,l)=>s+l.c.length,0));
// el texto de cada área dice cuántos cursos tiene: se ajusta al catálogo vigente
const UNI=['','uno','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce','trece','catorce','quince','dieciséis','diecisiete','dieciocho','diecinueve','veinte','veintiuno','veintidós','veintitrés','veinticuatro','veinticinco','veintiséis','veintisiete','veintiocho','veintinueve'],
 DEC={3:'treinta',4:'cuarenta',5:'cincuenta',6:'sesenta',7:'setenta',8:'ochenta',9:'noventa'};
const enLetras=n=>n<30?UNI[n]:n<100?DEC[Math.floor(n/10)]+(n%10?' y '+UNI[n%10]:''):String(n);
const PAL='(?:'+[...UNI.slice(1),...Object.values(DEC)].sort((x,y)=>y.length-x.length).join('|')+')(?: y (?:uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve))?';
AREAS.forEach(a=>{a.lead=a.lead.replace(new RegExp('\\b'+PAL+'( cursos)','i'),(m,r)=>{const t=enLetras(a.count).replace(/veintiuno$/,'veintiún').replace(/ y uno$/,' y un').replace(/^uno$/,'un')+(a.count===1?' curso':r);return /^[A-ZÁÉÍÓÚ]/.test(m)?t[0].toUpperCase()+t.slice(1):t})});
const TOTAL=ALL.length;
{const b=document.querySelector('#stats b');if(b&&+b.dataset.n!==TOTAL){b.dataset.n=TOTAL;b.textContent=TOTAL}}

/* ---------- campo de partículas ---------- */
const SH={
 ia(g,w,h,s){g.lineWidth=s*.035;g.beginPath();g.arc(w/2,h/2,s*.4,0,7);g.stroke();
  for(let k=0;k<10;k++){const a=k/10*Math.PI*2+.3,r1=s*.4,r2=s*.48;g.beginPath();g.moveTo(w/2+Math.cos(a)*r1,h/2+Math.sin(a)*r1);g.lineTo(w/2+Math.cos(a)*r2,h/2+Math.sin(a)*r2);g.lineWidth=s*.014;g.stroke();g.beginPath();g.arc(w/2+Math.cos(a)*(r2+s*.025),h/2+Math.sin(a)*(r2+s*.025),s*.022,0,7);g.fill()}
  g.font=`800 ${s*.38}px Manrope,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('IA',w/2,h/2+s*.02)},
 salud(g,w,h,s){const c=s*.09,x=w/2,y=h/2-s*.16;g.fillRect(x-c*.5,y-c*1.6,c,c*3.2);g.fillRect(x-c*1.6,y-c*.5,c*3.2,c);
  g.lineWidth=s*.03;g.lineJoin='round';g.beginPath();const P=[[-.5,.22],[-.2,.22],[-.12,.12],[-.05,.22],[.02,.22],[.08,-.02],[.15,.42],[.22,.22],[.5,.22]];P.forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](w/2+a*s,h/2+b*s));g.stroke()},
 escudo(g,w,h,s){const x=w/2,y=h/2-s*.42;g.beginPath();g.moveTo(x,y);g.lineTo(x+s*.34,y+s*.12);g.bezierCurveTo(x+s*.34,y+s*.55,x+s*.2,y+s*.72,x,y+s*.84);g.bezierCurveTo(x-s*.2,y+s*.72,x-s*.34,y+s*.55,x-s*.34,y+s*.12);g.closePath();g.fill();
  g.globalCompositeOperation='destination-out';g.lineWidth=s*.06;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(x-s*.13,y+s*.4);g.lineTo(x-s*.02,y+s*.52);g.lineTo(x+s*.16,y+s*.3);g.stroke();g.globalCompositeOperation='source-over'},
 sol(g,w,h,s){const x=w/2,y=h/2-s*.18;g.beginPath();g.arc(x,y,s*.15,0,7);g.fill();g.lineWidth=s*.03;g.lineCap='round';
  for(let k=0;k<12;k++){const a=k/12*Math.PI*2;g.beginPath();g.moveTo(x+Math.cos(a)*s*.21,y+Math.sin(a)*s*.21);g.lineTo(x+Math.cos(a)*s*.3,y+Math.sin(a)*s*.3);g.stroke()}
  const py=h/2+s*.2;g.lineWidth=s*.018;for(let r=0;r<3;r++)for(let c=0;c<5;c++){const sk=(2-r)*s*.04;g.strokeRect(w/2-s*.42+c*s*.168+sk,py+r*s*.085,s*.15,s*.07)}},
 engranaje(g,w,h,s){const x=w/2,y=h/2,R=s*.32,T=12;g.beginPath();for(let k=0;k<T*2;k++){const a=k/(T*2)*Math.PI*2,r=k%2?R:R*1.22;g.lineTo(x+Math.cos(a-.08)*r,y+Math.sin(a-.08)*r);g.lineTo(x+Math.cos(a+.08)*r,y+Math.sin(a+.08)*r)}g.closePath();g.fill();
  g.globalCompositeOperation='destination-out';g.beginPath();g.arc(x,y,s*.16,0,7);g.fill();g.globalCompositeOperation='source-over';g.beginPath();g.arc(x,y,s*.06,0,7);g.fill()}
};
class Field{
 constructor(cv,o){this.cv=cv;this.g=cv.getContext('2d');this.n=o.n;this.place=o.place;this.p=[];this.m={x:-1e4,y:-1e4};this.shape=o.shape;this.accent=o.accent||'#a92b32';this.dot=o.dot||'rgba(236,239,243,.85)';this.lineCol=o.line||'rgba(240,87,74,.16)';this.vis=true;this.t=0;
  for(let i=0;i<this.n;i++)this.p.push({x:Math.random()*innerWidth,y:Math.random()*600,vx:0,vy:0,tx:0,ty:0,r:Math.random()<.18,z:.7+Math.random()*.9});
  this.resize();new ResizeObserver(()=>this.resize()).observe(cv);
  cv.addEventListener('pointermove',e=>{const b=cv.getBoundingClientRect();this.m.x=e.clientX-b.left;this.m.y=e.clientY-b.top});
  cv.addEventListener('pointerleave',()=>{this.m.x=this.m.y=-1e4});
  new IntersectionObserver(es=>{this.vis=es[0].isIntersecting}).observe(cv);
  const loop=()=>{if(this.vis)this.frame();requestAnimationFrame(loop)};if(!RM)requestAnimationFrame(loop)}
 resize(){const d=Math.min(devicePixelRatio||1,2),w=this.cv.clientWidth,h=this.cv.clientHeight;if(!w||!h)return;this.w=w;this.h=h;this.cv.width=w*d;this.cv.height=h*d;this.g.setTransform(d,0,0,d,0,0);this.set(this.shape,true)}
 set(name,force){if(name===this.shape&&!force)return;this.shape=name;if(!this.w)return;
  const pl=this.place(this.w,this.h),S=Math.round(pl.s*1.1),o=document.createElement('canvas');o.width=o.height=S;const g=o.getContext('2d');g.fillStyle=g.strokeStyle='#fff';SH[name](g,S,S,pl.s);
  const d=g.getImageData(0,0,S,S).data,pts=[],st=Math.max(2,Math.round(pl.s/150));
  for(let y=0;y<S;y+=st)for(let x=0;x<S;x+=st)if(d[(y*S+x)*4+3]>120)pts.push([x,y]);
  for(let i=pts.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[pts[i],pts[j]]=[pts[j],pts[i]]}
  this.p.forEach((q,i)=>{const t=pts[i%pts.length]||[S/2,S/2];q.tx=pl.x-S/2+t[0]+(i>=pts.length?(Math.random()-.5)*4:0);q.ty=pl.y-S/2+t[1];if(RM){q.x=q.tx;q.y=q.ty;q.vx=q.vy=0}});if(RM)this.frame()}
 frame(){const g=this.g,m=this.m,p=this.p;this.t+=.016;g.clearRect(0,0,this.w,this.h);
  for(let i=0;i<p.length;i++){const q=p[i];let ax=(q.tx-q.x)*.04,ay=(q.ty-q.y)*.04;const dx=q.x-m.x,dy=q.y-m.y,dd=dx*dx+dy*dy;
   if(dd<12000){const f=(1-dd/12000)*2.6/Math.sqrt(dd+1);ax+=dx*f*3;ay+=dy*f*3}
   q.vx=(q.vx+ax)*.84;q.vy=(q.vy+ay)*.84;q.x+=q.vx+Math.sin(this.t*1.3+i)*.12;q.y+=q.vy+Math.cos(this.t*1.1+i*.7)*.12}
  g.beginPath();g.strokeStyle=this.lineCol;g.lineWidth=.6;
  for(let i=0;i<p.length;i+=3){const a=p[i],b=p[(i+11)%p.length],dx=a.x-b.x,dy=a.y-b.y;if(dx*dx+dy*dy<900){g.moveTo(a.x,a.y);g.lineTo(b.x,b.y)}}g.stroke();
  g.fillStyle=this.dot;for(const q of p)if(!q.r)g.fillRect(q.x,q.y,1.5*q.z,1.5*q.z);
  g.fillStyle=this.accent;for(const q of p)if(q.r)g.fillRect(q.x-.4,q.y-.4,2.2*q.z,2.2*q.z)}
}
const hero=new Field(document.getElementById('hc'),{n:innerWidth<700?900:1500,shape:'ia',dot:'rgba(37,38,44,.72)',line:'rgba(169,43,50,.16)',accent:'#a92b32',place:(w,h)=>w<760?{x:w/2,y:Math.min(w*.38,200)+34,s:Math.min(w*.56,300)}:{x:w*.73,y:h*.5,s:Math.min(h*.62,w*.36,520)}});
const stage=new Field(document.getElementById('ac'),{n:innerWidth<700?800:1300,shape:'salud',place:(w,h)=>({x:w/2,y:h/2,s:Math.min(w,h)*.74})});

/* chips de la portada */
const HS=[{s:'ia',l:'Inteligencia artificial',c:'#0e7490'},{s:'salud',l:'Salud y emergencias',c:'#a92b32'},{s:'escudo',l:'Empresas e instituciones',c:'#c2410c'},{s:'sol',l:'Energía solar',c:'#ca8a04'},{s:'engranaje',l:'Ingeniería y energía',c:'#4e505a'}];
const hc=document.getElementById('hchips'),hlab=document.getElementById('hlab');let hi=0,htimer;
hc.innerHTML=HS.map((x,i)=>`<button class="chip" style="--c:${x.c}" aria-pressed="${i===0}" data-i="${i}"><i></i>${x.l}</button>`).join('');
const hset=i=>{hi=i;hero.set(HS[i].s);hero.accent=HS[i].c==='#4e505a'?'#a92b32':HS[i].c;hc.querySelectorAll('.chip').forEach((b,k)=>b.setAttribute('aria-pressed',k===i));hlab.textContent=HS[i].l};
hc.addEventListener('click',e=>{const b=e.target.closest('.chip');if(b){clearInterval(htimer);hset(+b.dataset.i)}});
hc.addEventListener('pointerover',e=>{const b=e.target.closest('.chip');if(b){clearInterval(htimer);hset(+b.dataset.i)}});
if(!RM)htimer=setInterval(()=>hset((hi+1)%HS.length),3800);
document.fonts&&document.fonts.ready.then(()=>{hero.set(hero.shape,true);stage.set(stage.shape,true)});

/* paneles de áreas */
const pn=document.getElementById('panels');
pn.innerHTML=AREAS.map((a,k)=>`<article class="panel rv" data-k="${k}" style="--c:${a.color};--t:${a.t}">
 <div class="num">0${k+1} · ${a.count} cursos${a.virtual?' · aula virtual':''}</div>
 <h3>${a.name}</h3><p>${a.lead}</p>
 <ul class="lv">${a.levels.map(l=>`<li><b>${l.n}</b><span>${l.t}</span><span>${l.h||l.c.length+' cursos'}</span></li>`).join('')}</ul>
 ${a.ally?'<p class="ally">En alianza con <strong>Viformar</strong>, institución de formación continua en salud y entornos organizacionales.</p>':''}
 <div><a class="btn gho" href="#catalogo" data-go="${a.id}">Ver la ruta completa <svg class="i" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div></article>`).join('');
const stg=document.getElementById('stage'),stag=document.getElementById('stag');
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){const a=AREAS[+e.target.dataset.k];stage.set(a.shape);stage.accent=a.color;stg.style.setProperty('--c',a.color);stag.textContent=a.name}}),{rootMargin:'-45% 0px -45% 0px'});
pn.querySelectorAll('.panel').forEach(x=>io.observe(x));
pn.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)setTab(b.dataset.go)});

/* catálogo */
const tabs=document.getElementById('tabs'),route=document.getElementById('route'),q=document.getElementById('q'),cnt=document.getElementById('count');let cur='all';
tabs.innerHTML=[{id:'all',name:'Todas',count:ALL.length},...AREAS].map(a=>`<button class="tab" role="tab" aria-selected="${a.id==='all'}" data-id="${a.id}">${a.name} <small>${a.count}</small></button>`).join('');
tabs.addEventListener('click',e=>{const b=e.target.closest('.tab');if(b)setTab(b.dataset.id)});
q.addEventListener('input',draw);
function setTab(id){cur=id;tabs.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-selected',b.dataset.id===id));draw()}
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
function draw(){const t=norm(q.value.trim());const hit=c=>{if(!t)return true;const i=c.info||{};return norm([c[0],c[1],i.formato,i.duracion,i.descripcion,i.para,i.nota].filter(Boolean).join(' ')).includes(t)};let cols=[];
 if(cur==='all'){cols=['Nivel 1','Nivel 2','Nivel 3','Nivel 4'].map((n,i)=>({h:n,s:['Básico e inicial','Práctica','Avanzado','Especialización'][i],c:[]}));
  AREAS.forEach(a=>a.levels.forEach((l,i)=>{const m=/nivel\s*(\d)/i.exec(l.n);const k=m?Math.min(Math.max(+m[1]-1,0),3):(a.id==='ac'?(i?2:0):Math.min(i,3));cols[k].c.push(...l.c.filter(hit))}));}
 else{const a=AREAS.find(x=>x.id===cur);cols=a.levels.map(l=>({h:l.n,s:l.t,x:l.h,c:l.c.filter(hit)}))}
 const n=cols.reduce((s,c)=>s+c.c.length,0);cnt.textContent=n+(n===1?' curso':' cursos');
 route.style.setProperty('--cols',cols.length);
 route.innerHTML=n?cols.map(c=>`<div class="col"><header><b>${c.h}</b><span>${c.x||c.c.length+' cursos'}</span></header><h4>${c.s}</h4>${c.c.map((x,i)=>`<button class="course in" style="animation-delay:${Math.min(i,10)*35}ms" data-code="${x[0]}"><code>${x[0]}</code><span>${esc(x[1])}</span></button>`).join('')||'<p class="mute" style="font-size:14px">Sin coincidencias en este nivel.</p>'}</div>`).join(''):`<div class="empty">No encontramos cursos con “${esc(q.value)}”. Prueba con otra palabra o escríbenos por WhatsApp.</div>`}
draw();

/* ---------- ficha del curso, inscripción y pago (conectados a la plataforma) ---------- */
const OFERTA_AC={'AC-01':'intro-ia','AC-02':'gemelos','AC-03':'onshape','AC-04':'vapor','AC-05':'iso50001','AC-06':'huella-carbono'};
const pesos=n=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(n);
let ofertas=new Map();
sb().then(s=>s.from('oferta_cursos').select('slug, nombre, precio_cop, codigo, activo')).then(({data})=>{ofertas=new Map((data||[]).filter(o=>o.activo!==false&&Number(o.precio_cop)>0).map(o=>[o.slug,o]));carroLimpiar();pintarCarro()}).catch(()=>{});
let ivaPct=19;sb().then(s=>s.rpc('iva_actual')).then(({data})=>{if((typeof data==='number'||(typeof data==='string'&&data!==''))&&!isNaN(+data)){ivaPct=+data;pintarCarro()}}).catch(()=>{});
const conIva=n=>n+Math.round(n*ivaPct/100);
const ofertaDe=code=>{for(const o of ofertas.values())if(o.codigo===code)return o;return ofertas.get(OFERTA_AC[code])||null};

/* ---------- carrito ---------- */
const CARRO='academia:carrito';
let carro=[];try{carro=JSON.parse(localStorage.getItem(CARRO)||'[]').filter(x=>typeof x==='string').slice(0,10)}catch{carro=[]}
const guardarCarro=()=>{try{localStorage.setItem(CARRO,JSON.stringify(carro))}catch{}};
const carroBtn=document.getElementById('carroBtn'),carroDlg=document.getElementById('carro'),carroLista=document.getElementById('carroLista');
function carroLimpiar(){const antes=carro.length;carro=carro.filter(s=>ofertas.has(s));if(carro.length!==antes)guardarCarro()}
const carroTotal=()=>carro.reduce((t,s)=>t+(ofertas.get(s)?.precio_cop||0),0);
function pintarCarro(){const n=carro.length;carroBtn.hidden=false;const cn=document.getElementById('carroN');cn.textContent=n;cn.hidden=!n;
 carroBtn.setAttribute('aria-label',n?`Carrito: ${n} ${n===1?'curso':'cursos'}`:'Carrito vacío');
 carroLista.innerHTML=carro.map(s=>{const o=ofertas.get(s);return o?`<li><div><b>${esc(o.nombre)}</b><span>${pesos(o.precio_cop)}</span></div><button type="button" data-quitar="${esc(s)}" aria-label="Quitar ${esc(o.nombre)} del carrito">Quitar</button></li>`:''}).join('');
 document.getElementById('carroVacio').hidden=!!n;document.getElementById('carroTotal').hidden=!n;document.getElementById('carroPagar').hidden=!n;
 const sub=carroTotal();document.getElementById('carroSuma').textContent=pesos(conIva(sub));
 document.getElementById('carroIva').textContent=n?`Subtotal ${pesos(sub)} + IVA ${ivaPct.toLocaleString('es-CO')} % ${pesos(conIva(sub)-sub)}`:''}
function agregar(slug){if(!carro.includes(slug)){carro.push(slug);guardarCarro()}pintarCarro()}
function quitar(slugs){carro=carro.filter(s=>!slugs.includes(s));guardarCarro();pintarCarro()}
carroLista.addEventListener('click',e=>{const b=e.target.closest('[data-quitar]');if(b)quitar([b.dataset.quitar])});
carroBtn.addEventListener('click',()=>{pintarCarro();carroDlg.showModal()});
carroDlg.addEventListener('click',e=>{if(e.target===carroDlg||e.target.closest('[data-cerrar-carro]'))carroDlg.close()});
document.getElementById('carroPagar').addEventListener('click',()=>{carroDlg.close();abrirPago()});
document.addEventListener('carrito:quitar',e=>{quitar(e.detail||[]);const d=document.getElementById('pagoDialog'),st=document.getElementById('pagoStatus');
 if(d?.open){const m=st.textContent;if(carro.length){abrirPago();st.textContent=m}else{document.getElementById('pagoForm').hidden=true;document.getElementById('pagoLista').hidden=true;document.getElementById('pagoPrecio').textContent='';document.getElementById('pagoTitulo').textContent='No hay cursos por pagar';st.innerHTML=`<span role="alert">${esc(m)}</span>`+(/matriculad/i.test(m)?' <a class="btn pri" href="class.html">Entrar al aula virtual</a>':'')}}});
document.addEventListener('carrito:vaciar',()=>{carro=[];pintarCarro()});
addEventListener('storage',e=>{if(e.key===CARRO){try{carro=JSON.parse(e.newValue||'[]')}catch{carro=[]}pintarCarro()}});

const sheet=document.getElementById('sheet'),shc=document.getElementById('shc');
route.addEventListener('click',e=>{const b=e.target.closest('.course');if(b)openC(b.dataset.code)});
function openC(code){const it=ALL.find(x=>x.c[0]===code);if(!it)return;const {a,l,c}=it;const i=c.info||{};const of=ofertaDe(c[0]);
 shc.innerHTML=`<div class="code">${esc(c[0])} · ${esc(a.name)}</div><h3 id="sh-t">${esc(c[1])}</h3>
 ${i.descripcion?`<p>${esc(i.descripcion)}</p>`:''}
 <dl><dt>Área</dt><dd>${esc(a.name)}</dd><dt>Ruta</dt><dd>${esc(l.n)}${l.t?' · '+esc(l.t):''}</dd>${i.duracion?`<dt>Duración</dt><dd>${esc(i.duracion)}</dd>`:''}${i.formato?`<dt>Formato</dt><dd>${esc(i.formato)}${a.virtual?' · aula virtual':''}</dd>`:''}${i.para?`<dt>Para</dt><dd>${esc(i.para)}</dd>`:''}${i.nota?`<dt>Nota</dt><dd>${esc(i.nota)}</dd>`:''}${a.ally?'<dt>Aliado</dt><dd>Viformar</dd>':''}${of?`<dt>Valor</dt><dd class="price">${pesos(of.precio_cop)} <small>+ IVA</small></dd>`:''}</dl>
 ${i.contenidos?.length?`<b>Contenidos</b><ol>${i.contenidos.map(m=>`<li>${esc(m)}</li>`).join('')}</ol>`:''}
 <div class="acts">
  ${of?(carro.includes(of.slug)?`<button class="btn pri" type="button" data-ver-carro>Ya está en tu carrito · Ver carrito</button>`:`<button class="btn pri" type="button" data-agregar>Agregar al carrito</button>`)+`<button class="btn gho" type="button" data-pagar>Pagar solo este curso</button>`:`<button class="btn pri" type="button" data-pedir>Solicitar inscripción</button>`}
  <a class="btn gho" href="${wa('Hola AcademIA, quiero cotizar el curso '+c[0]+' '+c[1]+' para mi empresa.')}" target="_blank" rel="noopener">Cotizar para mi empresa por WhatsApp</a>
 </div>`;
 shc.querySelector('[data-agregar]')?.addEventListener('click',()=>{agregar(of.slug);sheet.close();carroDlg.showModal()});
 shc.querySelector('[data-ver-carro]')?.addEventListener('click',()=>{sheet.close();pintarCarro();carroDlg.showModal()});
 shc.querySelector('[data-pagar]')?.addEventListener('click',()=>{sheet.close();abrirPago([of.slug])});
 shc.querySelector('[data-pedir]')?.addEventListener('click',()=>{sheet.close();pedirInfo(c)});
 sheet.showModal();sheet.querySelector('.x').focus()}
sheet.addEventListener('click',e=>{if(e.target===sheet||e.target.closest('[data-close]'))sheet.close()});

function abrirPago(lista){const d=document.getElementById('pagoDialog'),f=document.getElementById('pagoForm');if(!d||!f)return;
 const items=(lista||carro).filter(x=>ofertas.has(x));if(!items.length)return;const sub=items.reduce((t,x)=>t+ofertas.get(x).precio_cop,0),total=conIva(sub);
 const datos={};['nombres','apellidos','cedula','email','telefono'].forEach(k=>datos[k]=f.elements[k].value);
 f.reset();Object.entries(datos).forEach(([k,v])=>f.elements[k].value=v);f.hidden=false;
 f.dataset.items=JSON.stringify(items);f.elements.slug.value=items[0];
 document.getElementById('pagoCurso').textContent=items.length===1?ofertas.get(items[0]).nombre:`${items.length} cursos`;
 document.getElementById('pagoPrecio').textContent=pesos(total);
 const ul=document.getElementById('pagoLista');ul.hidden=false;ul.innerHTML=items.map(x=>`<li><span>${esc(ofertas.get(x).nombre)}</span><b>${pesos(ofertas.get(x).precio_cop)}</b></li>`).join('')+`<li class="pay-iva"><span>IVA ${ivaPct.toLocaleString('es-CO')} %</span><b>${pesos(total-sub)}</b></li><li class="pay-tot"><span>Total a pagar</span><b>${pesos(total)}</b></li>`;
 document.getElementById('pagoTitulo').textContent='Datos para tu matrícula';document.getElementById('pagoBoton').textContent='Ir a pagar '+pesos(total);
 document.getElementById('pagoStatus').textContent='';if(!d.open){d.showModal();f.elements[datos.nombres?'acepta':'nombres'].focus()}}

/* formulario de contacto: el curso de interés lista todo el catálogo */
const sel=document.getElementById('contactCourse');
AREAS.forEach(a=>{const g=document.createElement('optgroup');g.label=a.name;a.levels.forEach(l=>l.c.forEach(c=>{const o=document.createElement('option');o.value=c[0]+' · '+c[1];o.textContent=c[0]+' · '+c[1];g.appendChild(o)}));sel.appendChild(g)});
function pedirInfo(c){sel.value=c[0]+' · '+c[1];const i=document.getElementById('contactInterest');if(!i.value)i.value='Valor e inscripción';
 document.getElementById('contacto').scrollIntoView({behavior:RM?'auto':'smooth'});setTimeout(()=>document.getElementById('contactName').focus({preventScroll:true}),RM?0:700)}
const cf=document.getElementById('contactForm');
cf.addEventListener('submit',()=>{const b=cf.querySelector('button[type=submit]');b.disabled=true;b.textContent='Enviando…';document.getElementById('formStatus').textContent='Estamos enviando tu mensaje.'});

/* ---------- verificador conectado al registro oficial ---------- */
const cert=document.getElementById('cert'),qr=document.getElementById('qr'),vr=document.getElementById('vr'),vi=document.getElementById('vi'),note=document.getElementById('certnote');
let seed=7;const rnd=()=>(seed=(seed*9301+49297)%233280)/233280;
qr.innerHTML=Array.from({length:81},(_,i)=>{const x=i%9,y=i/9|0,fin=(x<3&&y<3)||(x>5&&y<3)||(x<3&&y>5);const on=fin?!(x%8===1&&y%8===1)&&!((x===1||x===7)&&(y===1||y===7)):rnd()>.5;return`<i class="${on?'f':''}" style="transition-delay:${(x+y)*30}ms"></i>`}).join('');
const NOTA=note.textContent;
const fechaLarga=iso=>{try{return new Date(iso).toLocaleDateString('es-CO',{timeZone:'America/Bogota',day:'numeric',month:'long',year:'numeric'})}catch{return''}};
let typing;
function mostrar(d,ok){clearInterval(typing);cert.classList.remove('done','idle');
 document.getElementById('cn').textContent=' ';document.getElementById('cc').textContent=d.doc||'—';document.getElementById('cp').textContent=d.curso||'—';document.getElementById('cf').textContent=d.fecha||'';
 const cn=document.getElementById('cn');let i=0;
 if(RM){cn.textContent=d.nombre;ok();return}
 typing=setInterval(()=>{cn.textContent=d.nombre.slice(0,++i);if(i>=d.nombre.length){clearInterval(typing);ok()}},34)}
function apagar(){clearInterval(typing);cert.classList.remove('done');cert.classList.add('idle');note.textContent=NOTA}
const vlista=document.getElementById('vlista');
let consultaActual='';
const MOTIVO={clave:'con el código de verificación',cedula:'con la cédula del titular',codigo:'con el código de integridad',id:'con el ID del certificado',nombre:'con el nombre completo'};
async function verificar(v){const t=String(v||'').trim().replace(/\s+/g,' ');
 vlista.hidden=true;vlista.innerHTML='';
 if(t.length<4){apagar();vr.className='vres bad';vr.textContent='Escribe el código de verificación que aparece junto al QR, la cédula del titular o su nombre completo.';return}
 vr.className='vres';vr.textContent='Consultando el registro oficial…';consultaActual=t;
 let data,error;try{({data,error}=await (await sb()).rpc('buscar_certificado',{p_consulta:t}))}catch(e){error=e}
 if(error){apagar();vr.className='vres bad';vr.textContent='No pudimos consultar el registro en este momento. Intenta de nuevo en unos minutos o escríbenos por WhatsApp.';return}
 if(data?.[0]?.limite){apagar();vr.className='vres bad';vr.textContent='Hiciste muchas consultas seguidas. Espera unos minutos y vuelve a intentarlo.';return}
 const res=(data||[]).filter(c=>c.id_certificado);
 if(!res.length){apagar();vr.className='vres bad';
  vr.innerHTML=/^[\d.\s-]+$/.test(t)?`No hay certificados emitidos para la cédula <b>${esc(t)}</b>. Revisa los dígitos; si el documento dice que es de AcademIA y no aparece aquí, no lo des por válido y escríbenos.`
   :/\d/.test(t)?`No hay un certificado con <b>${esc(t.toUpperCase())}</b>. Revisa que lo hayas escrito igual que en el documento. Si el papel dice que es de AcademIA y no aparece aquí, no lo des por válido y escríbenos.`
   :`No encontramos certificados a nombre de <b>${esc(t)}</b>. Escribe el nombre completo tal como aparece en el certificado (nombres y apellidos), o usa la cédula o el código de verificación.`;return}
 if(res.length>1){apagar();vr.className="vres ok";vr.textContent=`Encontramos ${res.length} certificados. Elige uno para verlo.`;
  vlista.innerHTML=res.map((c,i)=>`<button type="button" class="vitem" data-i="${i}"><b>${esc(c.id_certificado)}</b><span>${esc(c.curso||'')}</span><small>${esc(c.fecha_texto||'')}${c.estado==='revocado'?' · revocado':''}</small></button>`).join('');
  vlista.hidden=false;vlista.querySelectorAll('.vitem').forEach(b=>b.addEventListener('click',()=>{vlista.querySelectorAll('.vitem').forEach(x=>x.removeAttribute('aria-current'));b.setAttribute('aria-current','true');ficha(res[+b.dataset.i],false)}));return}
 ficha(res[0],true)}
function ficha(c,solo){
 if(c.estado==='revocado'){apagar();vr.className='vres bad';vr.textContent=`El certificado ${c.id_certificado} fue REVOCADO por AcademIA y no tiene validez.`;return}
 note.textContent='Datos tomados del registro oficial. Compáralos con el documento: deben coincidir exactamente.';
 mostrar({nombre:c.nombre||'',doc:c.documento||'—',curso:c.curso||'—',fecha:c.fecha_texto?'Expedido el '+c.fecha_texto+'.':''},()=>{
  cert.classList.add('done');vr.className='vres ok';
  const abrir=c.original
   ?`<button type="button" class="btn pri vabrir" data-id="${esc(c.id_certificado)}">Ver el certificado original</button>`
   :`<form class="vllave" data-id="${esc(c.id_certificado)}"><label for="vk">Para abrir el original, escribe el código de verificación impreso junto al QR o la cédula del titular.</label>
      <div><input id="vk" autocomplete="off" spellcheck="false" maxlength="20" placeholder="Código de verificación o cédula"><button class="btn pri" type="submit">Abrir original</button></div><p class="verr" role="alert"></p></form>`;
  vr.innerHTML=`Certificado auténtico: ${esc(c.id_certificado)}${c.vigente===false?'':' · vigente'}.
   <dl class="vdata"><dt>Titular</dt><dd>${esc(c.nombre||'')}</dd><dt>Programa</dt><dd>${esc(c.curso||'')}</dd><dt>Código</dt><dd>${esc(c.codigo||'')}</dd><dt>Encontrado</dt><dd>${MOTIVO[c.modo]||''}</dd></dl>${abrir}
   ${c.url_drive?`<a class="vcarp" href="${esc(c.url_drive)}" target="_blank" rel="noopener">Ver la carpeta oficial de verificación</a>`:''}`;
  const btn=vr.querySelector('.vabrir');if(btn)btn.addEventListener('click',()=>abrirOriginal(c.id_certificado,consultaActual,c));
  const f=vr.querySelector('.vllave');if(f)f.addEventListener('submit',e=>{e.preventDefault();const k=f.querySelector('input').value.trim();
   if(!k){f.querySelector('.verr').textContent='Escribe el código de verificación o la cédula.';f.querySelector('input').focus();return}
   abrirOriginal(c.id_certificado,k,c,f.querySelector('.verr'))})})}

/* Visor del certificado original (PDF cifrado; se abre en el navegador con su clave) */
const visor=document.getElementById('visor'),visorB=document.getElementById('visorB'),visorP=document.getElementById('visorP'),visorS=document.getElementById('visorS'),visorDesc=document.getElementById('visorDesc'),visorCarp=document.getElementById('visorCarp');
let pdfLib,urlPdf;
const cargarPdfJs=()=>pdfLib??=import('./vendor/pdfjs/pdf.min.mjs').then(m=>{m.GlobalWorkerOptions.workerSrc=new URL('vendor/pdfjs/pdf.worker.min.mjs',import.meta.url).href;return m});
document.getElementById('visorX').addEventListener('click',()=>visor.close());
visor.addEventListener('click',e=>{if(e.target===visor)visor.close()});
visor.addEventListener('close',()=>{visorB.innerHTML='';if(urlPdf){URL.revokeObjectURL(urlPdf);urlPdf=null}});
async function abrirOriginal(id,prueba,c,errEl){
 const aviso=t=>{if(errEl){errEl.textContent=t}else{visorB.innerHTML=`<p class="visor-msg">${esc(t)}</p>`}};
 if(errEl)errEl.textContent='Abriendo el original…';
 cargarPdfJs().catch(()=>{});
 let r;try{const {supabaseUrl}=await import('./supabase-client.js');
  r=await fetch(supabaseUrl+'/functions/v1/certificado-original',{method:'POST',headers:{'Content-Type':'application/json',apikey:'sb_publishable_FvOzAiAmH7gT8fENj8OEeA_u7m1WDFj'},body:JSON.stringify({id,prueba})})}
 catch{aviso('No pudimos traer el original en este momento. Intenta de nuevo o usa la carpeta oficial.');return}
 if(r.status===403){aviso('Ese código o cédula no corresponde a este certificado. Revisa lo que escribiste.');return}
 if(r.status===429){aviso('Hiciste muchos intentos seguidos. Espera unos minutos y vuelve a intentarlo.');return}
 const tipo=r.headers.get('content-type')||'';
 if(!r.ok||!tipo.includes('pdf')){let j={};try{j=await r.json()}catch{}
  if(j.carpeta){if(errEl)errEl.textContent='';abrirVisor(c,null,j.clave,j.carpeta);return}
  aviso('No pudimos traer el original en este momento. Intenta de nuevo o usa la carpeta oficial.');return}
 if(errEl)errEl.textContent='';
 abrirVisor(c,new Uint8Array(await r.arrayBuffer()),r.headers.get('x-clave')||'',r.headers.get('x-carpeta')||c.url_drive)}
async function abrirVisor(c,bytes,clave,carpeta){
 visorS.textContent=`${c.id_certificado} · ${c.nombre||''}`;
 visorCarp.hidden=!carpeta;if(carpeta)visorCarp.href=carpeta;
 visorDesc.hidden=!bytes;
 if(bytes){urlPdf=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));visorDesc.href=urlPdf;visorDesc.download=c.id_certificado+'.pdf'}
 visorP.innerHTML=clave?`El archivo descargado es el PDF oficial protegido. Para abrirlo en tu equipo usa el código de verificación <b>${esc(clave)}</b>.`:'';
 visorB.innerHTML='<p class="visor-msg">Abriendo el documento…</p>';
 if(!visor.open)visor.showModal();
 if(!bytes){visorB.innerHTML='<p class="visor-msg">Este certificado se consulta en su carpeta oficial.</p>';return}
 try{const pdfjs=await cargarPdfJs();
  const doc=await pdfjs.getDocument({data:bytes.slice(),password:clave}).promise;
  visorB.innerHTML='';
  for(let n=1;n<=doc.numPages;n++){const pg=await doc.getPage(n);
   const ancho=Math.min(visorB.clientWidth-24,1100),base=pg.getViewport({scale:1}),esc2=ancho/base.width,dpr=Math.min(devicePixelRatio||1,2);
   const vp=pg.getViewport({scale:esc2*dpr}),cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;cv.style.width=Math.round(vp.width/dpr)+'px';
   cv.setAttribute('role','img');cv.setAttribute('aria-label',`Página ${n} del certificado ${c.id_certificado} de ${c.nombre||''}`);
   visorB.appendChild(cv);await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise}}
 catch(e){visorB.innerHTML='<p class="visor-msg">No pudimos mostrar el documento aquí. Usa “Descargar PDF” y ábrelo con el código de verificación indicado abajo.</p>'}}
function ejemplo(){vi.value='';vlista.hidden=true;vr.className='vres';vr.textContent='Ejemplo con datos ficticios: así se ve un certificado auténtico al verificarlo.';note.textContent='Certificado de ejemplo con datos ficticios.';
 mostrar({nombre:'María Fernanda Ejemplo Muestra',doc:'1.234.567.890',curso:'Agentes de IA para Finanzas y TI',fecha:'Expedido en Barranquilla, Colombia, el 25 de noviembre de 2026.'},()=>cert.classList.add('done'))}
document.getElementById('vf').addEventListener('submit',e=>{e.preventDefault();verificar(vi.value)});
document.getElementById('vdemo').addEventListener('click',ejemplo);
cert.addEventListener('pointermove',e=>{if(RM||cert.classList.contains('idle'))return;const b=cert.getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5;cert.style.transform=`rotateY(${x*10}deg) rotateX(${-y*10}deg)`});
cert.addEventListener('pointerleave',()=>cert.style.transform='');
const desdeUrl=new URLSearchParams(location.search).get('verificar');
if(desdeUrl){vi.value=desdeUrl;document.getElementById('verificar').scrollIntoView();verificar(desdeUrl)}

/* ---------- navegación ---------- */
const nav=document.getElementById('nav');const onS=()=>nav.classList.toggle('on',scrollY>30);addEventListener('scroll',onS,{passive:true});onS();
const mb=document.getElementById('menuBtn'),menu=document.getElementById('menu');
const menuOn=v=>{menu.classList.toggle('open',v);mb.setAttribute('aria-expanded',String(v));mb.setAttribute('aria-label',v?'Cerrar menú':'Abrir menú');nav.classList.toggle('on',v||scrollY>30)};
mb.addEventListener('click',()=>menuOn(!menu.classList.contains('open')));
menu.addEventListener('click',e=>{if(e.target.closest('a'))menuOn(false)});
addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('open')){menuOn(false);mb.focus()}});
addEventListener('resize',()=>{if(innerWidth>900)menuOn(false)});
document.getElementById('anio').textContent=new Date().getFullYear();

/* ---------- animaciones con GSAP (si carga) ---------- */
if(window.gsap&&window.ScrollTrigger&&!RM){
 document.documentElement.classList.add('js');gsap.registerPlugin(ScrollTrigger);
 const h1=document.getElementById('ht');h1.setAttribute('aria-label',h1.textContent);h1.innerHTML=h1.textContent.split(' ').map(w=>`<span class="w" aria-hidden="true"><span>${w}</span></span>`).join(' ');
 gsap.from('#ht .w>span',{yPercent:110,duration:1.1,ease:'expo.out',stagger:.07,delay:.15});
 gsap.from('.hero .lead,.hero .cta,.hero .chips,.hero .kicker',{opacity:0,y:24,duration:1,ease:'power3.out',stagger:.1,delay:.5});
 ScrollTrigger.batch('.rv',{start:'top 88%',onEnter:b=>gsap.to(b,{opacity:1,y:0,duration:.9,ease:'power3.out',stagger:.08,overwrite:true})});
 document.querySelectorAll('#stats b').forEach(b=>{const n=+b.dataset.n,o={v:0};ScrollTrigger.create({trigger:b,start:'top 92%',once:true,onEnter:()=>gsap.to(o,{v:n,duration:1.6,ease:'power2.out',onUpdate:()=>b.textContent=Math.round(o.v)})})});
 const st=[...document.querySelectorAll('.step')];
 gsap.to('#trk',{scaleX:1,ease:'none',scrollTrigger:{trigger:'#steps',start:'top 75%',end:'bottom 55%',scrub:.6,onUpdate:s=>st.forEach((x,i)=>x.classList.toggle('lit',s.progress>=i/3.2))}});
 gsap.from('.step',{opacity:0,y:30,stagger:.12,duration:.8,ease:'power3.out',scrollTrigger:{trigger:'#steps',start:'top 80%'}});
}else{document.getElementById('trk').style.transform='none';document.querySelectorAll('.step').forEach(x=>x.classList.add('lit'))}
