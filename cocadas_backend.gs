/**
 * =========================================================================
 *  COCADAS V 1.0 — Backend Google Apps Script (.gs)
 *  Conexión con Google Sheets + Google Drive (Fotos y KMZ de Cortes)
 * =========================================================================
 *  INSTRUCCIONES DE DESPLIEGUE:
 *  1. Abre tu libro de Google Sheets (Spreadsheet ID: 15cMAga_XXtZ23bJ4MUAx2rlIIHB6qJQAOTUF8RZeW4o).
 *  2. Ve a: Extensiones -> Apps Script.
 *  3. Pega TODO este archivo en Code.gs.
 *  4. (Opcional) Configura DRIVE_PARENT_FOLDER_ID con el ID de tu carpeta de Drive.
 *     Si lo dejas vacío, se creará automáticamente una carpeta "Cocadas_V1_Cortes".
 *  5. Haz clic en Implementar -> Nueva implementación -> Tipo: "Aplicación web".
 *     - Ejecutar como: "Yo" (tu cuenta)
 *     - Quién tiene acceso: "Cualquier usuario"
 *  6. Copia la URL /exec generada y pégala en la app Cocadas V 1.0 -> Admin -> Google Sheets.
 */

const CONFIG = {
  // Déjalo vacío para que inicializarTodo() cree un Google Sheets NUEVO automáticamente en la carpeta
  SPREADSHEET_ID: '',
  // ID de tu carpeta en Google Drive (ya configurado)
  DRIVE_PARENT_FOLDER_ID: '1OT-xi0VkrW0IQF6VecCuQkKhJ8wGO2zM',
  DRIVE_DEFAULT_FOLDER_NAME: 'Cocadas_V1_Cortes',
  NEW_SPREADSHEET_NAME: 'Cocadas_V1_BaseDatos',
  SHEETS: {
    RECORDS: 'Hoja 1',
    USERS: 'USUARIOS',
    USERS_HISTORY: 'HISTORICO_USUARIOS',
    CORTES: 'CORTES',
    CAMINOS: 'CAMINOS',
    VEHICLES: 'EQUIPOS',
    CALENDAR: 'CALENDARIO_SEMANAS',
  },
};

/**
 * Ejecuta ESTA función UNA SOLA VEZ desde el editor de Apps Script
 * para crear automáticamente la carpeta en Drive (si no pusiste ID),
 * crear el Google Sheets nuevo dentro de esa carpeta y crear todas las hojas.
 */
function inicializarTodo() {
  const props = PropertiesService.getScriptProperties();
  const folder = getOrCreateParentFolder_();
  props.setProperty('FOLDER_ID', folder.getId());

  let ssId = (CONFIG.SPREADSHEET_ID || '').trim();
  let ss = null;
  if (ssId) {
    try { ss = SpreadsheetApp.openById(ssId); } catch (e) { ss = null; }
  }
  if (!ss) {
    // Crea un Google Sheets NUEVO para la gestión directamente dentro de la carpeta indicada
    const year = new Date().getFullYear();
    const sheetName = `${CONFIG.NEW_SPREADSHEET_NAME}_${year}`;
    ss = SpreadsheetApp.create(sheetName);
    const file = DriveApp.getFileById(ss.getId());
    file.moveTo(folder);
    props.setProperty('SHEET_ID', ss.getId());
  } else {
    props.setProperty('SHEET_ID', ss.getId());
  }

  ensureAllSheets_(ss);
  Logger.log('✅ Carpeta Drive: ' + folder.getName() + ' -> ' + folder.getUrl());
  Logger.log('✅ Google Sheets NUEVO: ' + ss.getName() + ' -> ' + ss.getUrl());
  Logger.log('✅ Nuevo Spreadsheet ID: ' + ss.getId());
  return { folderUrl: folder.getUrl(), sheetUrl: ss.getUrl(), spreadsheetId: ss.getId() };
}

const RECORD_HEADERS = [
  'HISTORY_ID', 'REGISTRO_ID', 'CAPTURADO_UTC', 'FECHA', 'HORA',
  'EQUIPO', 'HOROMETRO', 'PRESION_1', 'REM_EXT_1', 'REM_INT_1',
  'PRESION_2', 'REM_EXT_2', 'REM_INT_2', 'PRESION_3', 'REM_EXT_3', 'REM_INT_3',
  'PRESION_4', 'REM_EXT_4', 'REM_INT_4', 'PRESION_5', 'REM_EXT_5', 'REM_INT_5',
  'PRESION_6', 'REM_EXT_6', 'REM_INT_6', 'OBSERVACIONES', 'SEMANA', 'AUX',
  'ID_REGISTRADOR', 'TURNO', 'ULTIMA_MODIFICACION',
];

const USER_HEADERS = [
  'ID_USUARIO', 'USUARIO', 'PASSWORD_SALT', 'PASSWORD_HASH',
  'ES_ADMIN', 'CREADO_UTC', 'ACTUALIZADO_UTC', 'ELIMINADO',
];

const CORTE_HEADERS = [
  'ID_CORTE', 'FECHA', 'HORA', 'ZONA_HORARIA', 'EQUIPO', 'POSICION',
  'PROFUNDIDAD_MM', 'LONGITUD_CM', 'LAT', 'LNG', 'OBSERVACIONES',
  'USUARIO', 'DRIVE_FOLDER_URL', 'FOTOS_URLS', 'KMZ_URL', 'ULTIMA_MODIFICACION',
];

const CAMINO_HEADERS = [
  'ID_FOTO', 'TITULO', 'CARPETA', 'FECHA_UTC', 'LAT', 'LNG',
  'PRECISION_M', 'USUARIO', 'DRIVE_FILE_URL', 'DRIVE_FOLDER_URL', 'ULTIMA_MODIFICACION',
];

/* ================= ENTRY POINTS ================= */

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || 'ping';
    const ss = getSpreadsheet_();
    ensureAllSheets_(ss);

    if (action === 'ping') {
      const folder = getOrCreateParentFolder_();
      return jsonResponse_({
        ok: true,
        app: 'Cocadas V 1.0',
        sheetName: ss.getName(),
        sheetUrl: ss.getUrl(),
        sheets: ss.getSheets().map(s => s.getName()),
        driveFolderName: folder.getName(),
        driveFolderUrl: folder.getUrl(),
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'getUsers') {
      return jsonResponse_({ ok: true, values: getUsersRows_(ss) });
    }

    if (action === 'getRecords') {
      return jsonResponse_({ ok: true, values: getSheetDataRows_(ss, CONFIG.SHEETS.RECORDS) });
    }

    if (action === 'getCortes') {
      return jsonResponse_({ ok: true, values: getSheetDataRows_(ss, CONFIG.SHEETS.CORTES) });
    }

    if (action === 'getCaminos') {
      return jsonResponse_({ ok: true, values: getSheetDataRows_(ss, CONFIG.SHEETS.CAMINOS) });
    }

    if (action === 'getCalendar') {
      return jsonResponse_({ ok: true, values: getSheetDataRows_(ss, CONFIG.SHEETS.CALENDAR) });
    }

    if (action === 'getVehicles') {
      return jsonResponse_({ ok: true, values: getSheetDataRows_(ss, CONFIG.SHEETS.VEHICLES) });
    }

    return jsonResponse_({ ok: false, error: 'Acción GET no soportada: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    const action = payload.action || '';
    const ss = getSpreadsheet_();
    ensureAllSheets_(ss);

    if (action === 'syncRecords') {
      const result = syncRecords_(ss, payload.records || [], payload.deletions || []);
      return jsonResponse_({ ok: true, ...result });
    }

    if (action === 'saveUser') {
      const result = saveUser_(ss, payload.user);
      return jsonResponse_({ ok: true, ...result });
    }

    if (action === 'deleteUser') {
      const result = deleteUser_(ss, payload.userId, payload.username);
      return jsonResponse_({ ok: true, ...result });
    }

    if (action === 'syncUsers') {
      const result = syncUsersBatch_(ss, payload.users || []);
      return jsonResponse_({ ok: true, ...result });
    }

    if (action === 'saveCorte') {
      const result = saveCorteToCloud_(ss, payload.corte, payload.photos || [], payload.kmzBase64 || '');
      return jsonResponse_({ ok: true, ...result });
    }

    if (action === 'saveCamino') {
      const result = saveCaminoToCloud_(ss, payload.photo);
      return jsonResponse_({ ok: true, ...result });
    }

    if (action === 'saveCaminoKmz') {
      const result = saveCaminoKmzToCloud_(ss, payload.folderName, payload.kmzBase64, payload.photoCount, payload.user);
      return jsonResponse_({ ok: true, ...result });
    }

    if (action === 'saveCalendar') {
      const result = saveCalendar_(ss, payload.weeks || []);
      return jsonResponse_({ ok: true, ...result });
    }

    if (action === 'saveVehicles') {
      const result = saveVehicles_(ss, payload.vehicles || []);
      return jsonResponse_({ ok: true, ...result });
    }

    if (action === 'logEvent') {
      logUserHistory_(ss, payload.event || 'EVENTO', payload.username || '', payload.detail || '');
      return jsonResponse_({ ok: true });
    }

    return jsonResponse_({ ok: false, error: 'Acción POST no soportada: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/* ================= SPREADSHEET HELPERS ================= */

function getSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const id = (CONFIG.SPREADSHEET_ID || '').trim() || props.getProperty('SHEET_ID') || '';
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) { /* fallback */ }
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  return SpreadsheetApp.openById(inicializarTodo().spreadsheetId);
}

function ensureSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
  }
  if (sh.getLastRow() === 0 && headers && headers.length) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#0F2F44')
      .setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  }
  return sh;
}

function ensureAllSheets_(ss) {
  ensureSheet_(ss, CONFIG.SHEETS.RECORDS, RECORD_HEADERS);
  ensureSheet_(ss, CONFIG.SHEETS.USERS, USER_HEADERS);
  ensureSheet_(ss, CONFIG.SHEETS.USERS_HISTORY, ['FECHA_UTC', 'ACCION', 'USUARIO', 'DETALLE']);
  ensureSheet_(ss, CONFIG.SHEETS.CORTES, CORTE_HEADERS);
  ensureSheet_(ss, CONFIG.SHEETS.CAMINOS, CAMINO_HEADERS);
  ensureSheet_(ss, CONFIG.SHEETS.VEHICLES, ['CODIGO', 'CLASIFICACION', 'ACTUALIZADO_UTC']);
  ensureSheet_(ss, CONFIG.SHEETS.CALENDAR, ['GESTION', 'SEMANA', 'FECHA_INICIO', 'FECHA_FIN']);
  ensureDefaultAdmin_(ss);
}

function sha256Hex_(text) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return digest.map(b => ('0' + (b & 0xFF).toString(16)).slice(-2)).join('');
}

function ensureDefaultAdmin_(ss) {
  const sh = ss.getSheetByName(CONFIG.SHEETS.USERS);
  if (!sh) return;
  const rows = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues() : [];
  const exists = rows.some(r => String(r[1]).toUpperCase() === 'ADMSTT');
  if (exists) return;
  const salt = 'cocadas_admstt_v1';
  const hash = 'SHA256:' + sha256Hex_(salt + ':' + '123456');
  const now = new Date().toISOString();
  sh.appendRow([
    'ADMSTT-DEFAULT',
    'ADMSTT',
    salt,
    hash,
    'TRUE',
    now,
    now,
    'FALSE',
  ]);
  logUserHistory_(ss, 'CREAR_ADMIN_DEFAULT', 'ADMSTT', 'Usuario administrador creado por defecto en Google Sheets');
}

function getSheetDataRows_(ss, sheetName) {
  const sh = ss.getSheetByName(sheetName);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getDisplayValues();
}

/* ================= RECORDS (Hoja 1 — Base limpia por equipo) ================= */

function syncRecords_(ss, records, deletions) {
  const sh = ensureSheet_(ss, CONFIG.SHEETS.RECORDS, RECORD_HEADERS);
  const lastRow = sh.getLastRow();
  let existing = lastRow >= 2 ? sh.getRange(2, 1, lastRow - 1, RECORD_HEADERS.length).getValues() : [];

  // Process deletions (by vehicleCode + weekNumber)
  let deletedCount = 0;
  if (deletions && deletions.length) {
    const delKeys = new Set(deletions.map(d => `${String(d.vehicleCode).toUpperCase()}|${Number(d.weekNumber)}`));
    const before = existing.length;
    existing = existing.filter(row => !delKeys.has(`${String(row[5]).toUpperCase()}|${Number(row[26])}`));
    deletedCount = before - existing.length;
  }

  // Upsert records by EQUIPO (col 5) + SEMANA (col 26) for a clean database per equipment/week
  const indexByKey = new Map();
  existing.forEach((row, i) => {
    const key = `${String(row[5]).toUpperCase()}|${Number(row[26])}`;
    indexByKey.set(key, i);
  });

  let upsertedCount = 0;
  records.forEach(rec => {
    const row = Array.isArray(rec) ? rec.slice(0, RECORD_HEADERS.length) : [];
    while (row.length < RECORD_HEADERS.length) row.push('');
    const key = `${String(row[5]).toUpperCase()}|${Number(row[26])}`;
    if (indexByKey.has(key)) {
      existing[indexByKey.get(key)] = row;
    } else {
      indexByKey.set(key, existing.length);
      existing.push(row);
    }
    upsertedCount++;
  });

  // Sort cleanly by SEMANA then EQUIPO
  existing.sort((a, b) => {
    const sw = (Number(a[26]) || 0) - (Number(b[26]) || 0);
    if (sw !== 0) return sw;
    return String(a[5]).localeCompare(String(b[5]));
  });

  // Rewrite clean table
  if (lastRow >= 2) {
    sh.getRange(2, 1, lastRow - 1, RECORD_HEADERS.length).clearContent();
  }
  if (existing.length > 0) {
    sh.getRange(2, 1, existing.length, RECORD_HEADERS.length).setValues(existing);
  }

  if (upsertedCount > 0 || deletedCount > 0) {
    logUserHistory_(ss, 'SYNC_REGISTROS', '', `Actualizados: ${upsertedCount}, Eliminados: ${deletedCount}`);
  }
  return { upsertedCount, deletedCount, totalRows: existing.length };
}

/* ================= USERS (USUARIOS + HISTORICO_USUARIOS) ================= */

function getUsersRows_(ss) {
  return getSheetDataRows_(ss, CONFIG.SHEETS.USERS);
}

function logUserHistory_(ss, action, username, detail) {
  const hist = ensureSheet_(ss, CONFIG.SHEETS.USERS_HISTORY, ['FECHA_UTC', 'ACCION', 'USUARIO', 'DETALLE']);
  hist.appendRow([new Date().toISOString(), action, username || '', detail || '']);
}

function saveUser_(ss, user) {
  if (!user || !user.username) throw new Error('Datos de usuario inválidos.');
  const sh = ensureSheet_(ss, CONFIG.SHEETS.USERS, USER_HEADERS);
  const rows = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, USER_HEADERS.length).getValues() : [];

  const rowData = [
    user.id || Utilities.getUuid(),
    String(user.username).toUpperCase().trim(),
    user.passwordSalt || '',
    user.passwordHash || '',
    user.isAdmin ? 'TRUE' : 'FALSE',
    user.createdUtc || new Date().toISOString(),
    new Date().toISOString(),
    user.deleted ? 'TRUE' : 'FALSE',
  ];

  let foundRow = -1;
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === String(rowData[0]) || String(rows[i][1]).toUpperCase() === rowData[1]) {
      foundRow = i + 2;
      break;
    }
  }

  if (foundRow > 0) {
    const old = rows[foundRow - 2];
    const changed =
      String(old[1] || '').toUpperCase().trim() !== rowData[1] ||
      String(old[2] || '') !== rowData[2] ||
      String(old[3] || '') !== rowData[3] ||
      String(old[4] || '').toUpperCase() !== rowData[4] ||
      String(old[7] || '').toUpperCase() !== rowData[7];
    if (changed) {
      sh.getRange(foundRow, 1, 1, USER_HEADERS.length).setValues([rowData]);
      const action = (String(old[7] || '').toUpperCase() !== 'TRUE' && rowData[7] === 'TRUE') ? 'ELIMINAR' : 'ACTUALIZAR';
      logUserHistory_(ss, action, rowData[1], `Admin=${rowData[4]}`);
    }
  } else {
    sh.appendRow(rowData);
    logUserHistory_(ss, 'CREAR', rowData[1], `Admin=${rowData[4]}`);
  }
  return { user: rowData };
}

function deleteUser_(ss, userId, username) {
  const sh = ensureSheet_(ss, CONFIG.SHEETS.USERS, USER_HEADERS);
  const rows = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, USER_HEADERS.length).getValues() : [];
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === String(userId) || String(rows[i][1]).toUpperCase() === String(username || '').toUpperCase()) {
      sh.getRange(i + 2, 7).setValue(new Date().toISOString());
      sh.getRange(i + 2, 8).setValue('TRUE');
      logUserHistory_(ss, 'ELIMINAR', rows[i][1], 'Marcado como eliminado');
      return { deleted: true };
    }
  }
  return { deleted: false };
}

function syncUsersBatch_(ss, users) {
  users.forEach(u => saveUser_(ss, u));
  return { synced: users.length, values: getUsersRows_(ss) };
}

/* ================= DRIVE + CORTES ================= */

function getOrCreateParentFolder_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = (CONFIG.DRIVE_PARENT_FOLDER_ID || '').trim() || props.getProperty('FOLDER_ID') || '';
  if (savedId) {
    try { return DriveApp.getFolderById(savedId); } catch (e) { /* fallback */ }
  }
  const iter = DriveApp.getFoldersByName(CONFIG.DRIVE_DEFAULT_FOLDER_NAME);
  if (iter.hasNext()) {
    const f = iter.next();
    props.setProperty('FOLDER_ID', f.getId());
    return f;
  }
  const created = DriveApp.createFolder(CONFIG.DRIVE_DEFAULT_FOLDER_NAME);
  props.setProperty('FOLDER_ID', created.getId());
  return created;
}

function dataUrlToBlob_(dataUrl, fileName, fallbackMime) {
  const parts = String(dataUrl).split(',');
  const header = parts[0] || '';
  const b64 = parts[1] || parts[0];
  const match = header.match(/data:([^;]+);base64/);
  const mime = match ? match[1] : (fallbackMime || 'application/octet-stream');
  const bytes = Utilities.base64Decode(b64);
  return Utilities.newBlob(bytes, mime, fileName);
}

function saveCorteToCloud_(ss, corte, photos, kmzBase64) {
  if (!corte || !corte.id) throw new Error('Datos de corte inválidos.');
  const parent = getOrCreateParentFolder_();
  const safeName = `Corte_${corte.vehicleCode || 'EQ'}_Pos${corte.position || 'X'}_${corte.date || ''}_${corte.id.slice(0, 6)}`;
  const folder = getOrCreateSubfolder_(parent, 'Cortes');
  try {
    folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) { /* Algunas cuentas de Workspace restringen compartir público */ }

  // Subir ÚNICAMENTE el archivo .kmz (ya incluye todas las fotos adentro)
  let kmzUrl = '';
  if (kmzBase64) {
    const kmzBlob = dataUrlToBlob_(kmzBase64, `${safeName}.kmz`, 'application/vnd.google-earth.kmz');
    const kmzFile = folder.createFile(kmzBlob);
    kmzUrl = kmzFile.getUrl();
  }

  const sh = ensureSheet_(ss, CONFIG.SHEETS.CORTES, CORTE_HEADERS);
  const row = [
    corte.id,
    corte.date || '',
    corte.time || '',
    corte.timezone || '',
    corte.vehicleCode || '',
    corte.position || '',
    corte.depth ?? '',
    corte.length ?? '',
    corte.lat ?? '',
    corte.lng ?? '',
    corte.observations || '',
    corte.user || '',
    folder.getUrl(),
    'Empaquetado en KMZ',
    kmzUrl,
    new Date().toISOString(),
  ];

  // Upsert by ID_CORTE
  const rows = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues() : [];
  let foundRow = -1;
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === String(corte.id)) { foundRow = i + 2; break; }
  }
  if (foundRow > 0) sh.getRange(foundRow, 1, 1, CORTE_HEADERS.length).setValues([row]);
  else sh.appendRow(row);

  logUserHistory_(ss, 'REGISTRO_CORTE_KMZ', corte.user || '', `Equipo ${corte.vehicleCode} Pos ${corte.position} | ${safeName}.kmz`);
  return {
    folderUrl: folder.getUrl(),
    photoUrls: [],
    kmzUrl,
  };
}

function getOrCreateSubfolder_(parent, name) {
  const iter = parent.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parent.createFolder(name);
}

function saveCaminoToCloud_(ss, photo) {
  if (!photo || !photo.id || !photo.dataUrl) throw new Error('Datos de foto de camino inválidos.');
  const parent = getOrCreateParentFolder_();
  const caminosRoot = getOrCreateSubfolder_(parent, 'Caminos');
  const folderName = (photo.folder || 'General').replace(/[\\/:*?"<>|]/g, '_');
  const subFolder = getOrCreateSubfolder_(caminosRoot, folderName);
  try {
    subFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) { /* noop */ }

  const safeTitle = (photo.title || `camino_${photo.id.slice(0, 6)}`).replace(/[\\/:*?"<>|]/g, '_');
  const blob = dataUrlToBlob_(photo.dataUrl, `${safeTitle}.jpg`, 'image/jpeg');
  const file = subFolder.createFile(blob);

  const sh = ensureSheet_(ss, CONFIG.SHEETS.CAMINOS, CAMINO_HEADERS);
  const row = [
    photo.id,
    photo.title || '',
    photo.folder || 'General',
    photo.capturedUtc || new Date().toISOString(),
    photo.lat ?? '',
    photo.lng ?? '',
    photo.accuracy ?? '',
    photo.user || '',
    file.getUrl(),
    subFolder.getUrl(),
    new Date().toISOString(),
  ];

  const rows = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues() : [];
  let foundRow = -1;
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === String(photo.id)) { foundRow = i + 2; break; }
  }
  if (foundRow > 0) sh.getRange(foundRow, 1, 1, CAMINO_HEADERS.length).setValues([row]);
  else sh.appendRow(row);

  logUserHistory_(ss, 'FOTO_CAMINO', photo.user || '', `Carpeta: ${photo.folder || 'General'} | ${photo.title || ''}`);
  return { fileUrl: file.getUrl(), folderUrl: subFolder.getUrl() };
}

function saveCaminoKmzToCloud_(ss, folderName, kmzBase64, photoCount, user) {
  if (!kmzBase64) throw new Error('Archivo KMZ vacío.');
  const parent = getOrCreateParentFolder_();
  const caminosRoot = getOrCreateSubfolder_(parent, 'Caminos');
  const safeFolder = String(folderName || 'General').replace(/[\\/:*?"<>|]/g, '_');
  try {
    caminosRoot.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) { /* noop */ }
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'GMT-4', 'yyyyMMdd_HHmmss');
  const kmzName = `Caminos_${safeFolder}_${stamp}.kmz`;
  const kmzBlob = dataUrlToBlob_(kmzBase64, kmzName, 'application/vnd.google-earth.kmz');
  const file = caminosRoot.createFile(kmzBlob);

  // Registrar en hoja CAMINOS (solo el paquete .kmz, sin imágenes sueltas)
  const sh = ensureSheet_(ss, CONFIG.SHEETS.CAMINOS, CAMINO_HEADERS);
  sh.appendRow([
    Utilities.getUuid(),
    kmzName,
    safeFolder,
    new Date().toISOString(),
    '', '', '',
    user || '',
    file.getUrl(),
    caminosRoot.getUrl(),
    new Date().toISOString(),
  ]);

  logUserHistory_(ss, 'KMZ_CAMINOS_DRIVE', user || '', `Carpeta: ${safeFolder} | Fotos: ${photoCount || 0} | ${kmzName}`);
  return { kmzUrl: file.getUrl(), folderUrl: caminosRoot.getUrl(), fileName: kmzName };
}

/* ================= CALENDAR ================= */

function saveCalendar_(ss, weeks) {
  const sh = ensureSheet_(ss, CONFIG.SHEETS.CALENDAR, ['GESTION', 'SEMANA', 'FECHA_INICIO', 'FECHA_FIN']);
  const lastRow = sh.getLastRow();
  if (lastRow >= 2) sh.getRange(2, 1, lastRow - 1, 4).clearContent();
  const rows = weeks.map(w => [w.gestion || '', w.weekNumber, w.start, w.end]);
  if (rows.length > 0) sh.getRange(2, 1, rows.length, 4).setValues(rows);
  return { saved: rows.length };
}

function saveVehicles_(ss, vehicles) {
  const sh = ensureSheet_(ss, CONFIG.SHEETS.VEHICLES, ['CODIGO', 'CLASIFICACION', 'ACTUALIZADO_UTC']);
  const lastRow = sh.getLastRow();
  if (lastRow >= 2) sh.getRange(2, 1, lastRow - 1, 3).clearContent();
  const now = new Date().toISOString();
  const rows = (vehicles || [])
    .filter(v => v && v.code)
    .map(v => [String(v.code).trim().toUpperCase(), String(v.classification || 'Presion ITRACK - 6 Posiciones'), now]);
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  if (rows.length > 0) sh.getRange(2, 1, rows.length, 3).setValues(rows);
  return { saved: rows.length, values: rows };
}

/* ================= RESPONSE ================= */

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
