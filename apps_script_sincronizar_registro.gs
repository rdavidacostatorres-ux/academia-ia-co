/**
 * AcademIA · Sincroniza el "Registro de certificados AcademIA (PRIVADO)" con el verificador público
 * de la página web, cada 5 minutos. Solo envía datos públicos: la cédula viaja reducida a sus
 * últimos 3 dígitos y la clave de verificación NUNCA sale de esta hoja.
 *
 * Es un script independiente (no va pegado a la hoja), porque el agente de certificados reemplaza
 * la hoja del registro cada vez que añade filas: el script la busca por nombre en cada ejecución.
 *
 * Instalación (una sola vez, con la cuenta contacto@academia-ia.cl):
 *   1. Entra a script.google.com > Nuevo proyecto. Ponle de nombre "Sincronizar registro AcademIA".
 *   2. Borra el contenido de Código.gs, pega este archivo completo y guarda.
 *   3. Configuración del proyecto (ícono de engranaje) > Propiedades del script > Agregar propiedad:
 *        SYNC_TOKEN = la misma clave que pusiste en Supabase como REGISTRO_SYNC_TOKEN
 *   4. Selecciona la función "instalar" y pulsa Ejecutar. Autoriza los permisos que pide Google.
 *   Listo: se sincroniza al instante y luego cada 5 minutos.
 */
const URL_SINCRONIZAR = 'https://svdxmpfbiyqjfyrfyrhx.supabase.co/functions/v1/sincronizar-registro';
const CARPETA_CERTIFICADOS = '1nv9kaevhLRMsRYxBXaNaXm4I6ogifEEv';   // "Certificados AcademIA"

function hojaDelRegistro() {
  const archivos = DriveApp.getFolderById(CARPETA_CERTIFICADOS).getFilesByType(MimeType.GOOGLE_SHEETS);
  let elegido = null;
  while (archivos.hasNext()) {
    const a = archivos.next();
    if (a.isTrashed() || a.getName().indexOf('Registro de certificados AcademIA') === -1) continue;
    if (!elegido || a.getLastUpdated() > elegido.getLastUpdated()) elegido = a;
  }
  if (!elegido) throw new Error('No encontré la hoja "Registro de certificados AcademIA" en la carpeta de certificados.');
  return SpreadsheetApp.openById(elegido.getId()).getSheets()[0];
}

function instalar() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'sincronizar')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sincronizar').timeBased().everyMinutes(5).create();
  sincronizar();
}

function sincronizar() {
  const token = PropertiesService.getScriptProperties().getProperty('SYNC_TOKEN');
  if (!token) throw new Error('Falta la propiedad SYNC_TOKEN (Configuración del proyecto > Propiedades del script).');

  const hoja = hojaDelRegistro();
  const valores = hoja.getDataRange().getDisplayValues();
  if (valores.length < 2) return;
  const cab = valores[0].map(c => String(c).trim());
  const col = nombre => cab.indexOf(nombre);
  const c = {
    id: col('ID'), nombre: col('Nombre completo'), cedula: col('Cédula'), curso: col('Curso'),
    fecha: col('Fecha'), codigo: col('Código de integridad'), estado: col('Estado'), url: col('URL verificación')
  };
  if (Object.values(c).some(i => i < 0)) throw new Error('La hoja no tiene las columnas esperadas del registro.');

  const filas = valores.slice(1)
    .filter(f => f[c.id])
    .map(f => ({
      id: f[c.id], nombre: f[c.nombre], ced3: String(f[c.cedula]).replace(/\D/g, '').slice(-3),
      curso: f[c.curso], fecha: f[c.fecha], codigo: f[c.codigo], estado: f[c.estado], url: f[c.url]
    }));

  // Evita envíos innecesarios: solo sincroniza si algo cambió desde la última vez
  const huella = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(filas)));
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('ULTIMA_HUELLA') === huella) return;

  const r = UrlFetchApp.fetch(URL_SINCRONIZAR, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-sync-token': token }, payload: JSON.stringify({ filas })
  });
  if (r.getResponseCode() !== 200) throw new Error('Error al sincronizar: ' + r.getResponseCode() + ' ' + r.getContentText());
  props.setProperty('ULTIMA_HUELLA', huella);
}
