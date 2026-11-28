/* =====================================================================
   DylanOS Web Services (DWS) storage
   ---------------------------------------------------------------------
   Los archivos alojados en DWS se identifican por un UUID y se descargan
   desde /api/storage/files/<uuid>/download. Este módulo centraliza la
   construcción de esos enlaces y el registro de archivos migrados desde
   SourceForge, para que el catálogo siga funcionando mientras la fila de
   Supabase termina de migrarse al nuevo proveedor.
   ===================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DylanDws = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEFAULT_BASE = 'https://dws-storage.dylanneymarmontalvo2014.workers.dev';
  var FILE_ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

  /* Archivos que ya viven en DWS. La clave es el UUID del archivo, que
     también aparece en file_path. Mientras la fila de Supabase conserve
     storage_provider=sourceforge, el catálogo usa este registro para
     mostrar el enlace y los metadatos definitivos. */
  var MIGRATED = {
    '98ff7e68-6f6e-4915-9bea-4e59bd109248': {
      name: 'DylanOS Crimson 1.0',
      version: '1.0-pre_beta',
      arch: 'x86_64',
      file_size: 3408273408,
      sha256: 'c795802244cd5f31128d5605dcd1a6eb3c53c9221ad61c0a1850d185a0dfe765',
      published_at: '2026-10-28T11:30:42.864784+00:00'
    }
  };

  function fileId(filePath) {
    var match = String(filePath || '').match(FILE_ID);
    return match ? match[0].toLowerCase() : null;
  }

  function downloadUrl(filePath, base) {
    var id = fileId(filePath);
    if (!id) return null;
    var host = String(base || DEFAULT_BASE).replace(/\/+$/, '');
    if (!/^https:\/\/[^\s/]+/i.test(host)) return null;
    return host + '/api/storage/files/' + id + '/download';
  }

  function migrated(filePath) {
    var id = fileId(filePath);
    return id && Object.prototype.hasOwnProperty.call(MIGRATED, id) ? MIGRATED[id] : null;
  }

  function normalize(release) {
    if (!release) return release;
    var entry = migrated(release.file_path);
    /* Si la fila ya fue migrada a DWS, la base de datos manda. */
    if (!entry || release.storage_provider === 'dws') return release;
    var copy = {};
    for (var key in release) {
      if (Object.prototype.hasOwnProperty.call(release, key)) copy[key] = release[key];
    }
    for (var field in entry) {
      if (Object.prototype.hasOwnProperty.call(entry, field)) copy[field] = entry[field];
    }
    copy.storage_provider = 'dws';
    copy.download_url = downloadUrl(release.file_path);
    return copy;
  }

  return {
    DEFAULT_BASE: DEFAULT_BASE,
    MIGRATED: MIGRATED,
    fileId: fileId,
    downloadUrl: downloadUrl,
    migrated: migrated,
    normalize: normalize
  };
}));
