const test = require('node:test');
const assert = require('node:assert/strict');
const { splitChannel, downloadUrl, normalizeRelease, EMPTY_TITLE, EMPTY_DESCRIPTION } = require('../../lib/releases/catalogue');

test('an empty channel exposes explanatory Spanish copy', () => {
  const result = splitChannel([]);
  assert.equal(result.active, null);
  assert.deepEqual(result.history, []);
  assert.equal(EMPTY_TITLE, 'No hay ISOs disponibles');
  assert.match(EMPTY_DESCRIPTION, /todavía no existe/i);
});

test('active and history are independent and drafts never enter the public model', () => {
  const rows = [
    { id: 'draft', status: 'draft', published_at: '2026-10-25T10:00:00Z' },
    { id: 'old', status: 'retired', published_at: '2026-01-01T10:00:00Z' },
    { id: 'active', status: 'published', published_at: '2026-10-01T10:00:00Z' },
    { id: 'new-history', status: 'retired', published_at: '2026-09-01T10:00:00Z' }
  ];
  const result = splitChannel(rows);
  assert.equal(result.active.id, 'active');
  assert.deepEqual(result.history.map(row => row.id), ['new-history', 'old']);
  assert.equal(JSON.stringify(result).includes('draft'), false);
});

test('SourceForge public download URLs encode safe object-key segments', () => {
  const url = downloadUrl({ storage_provider: 'sourceforge', file_path: 'beta/1.0/id/Dylan OS.iso' }, { sourceforge_project: 'dylanos' });
  assert.equal(url, 'https://sourceforge.net/projects/dylanos/files/beta/1.0/id/Dylan%20OS.iso/download');
  assert.equal(downloadUrl({ storage_provider: 'sourceforge', file_path: 'beta/../private.iso' }, { sourceforge_project: 'dylanos' }), null);
  assert.equal(downloadUrl({ storage_provider: 'sourceforge', file_path: 'beta/Dylán.iso' }, { sourceforge_project: 'dylanos' }), null);
});

test('legacy R2 public download URLs remain readable', () => {
  const url = downloadUrl({ storage_provider: 'r2', file_path: 'beta/1.0/id/Dylan OS.iso' }, { r2_public_base: 'https://iso.dylanos.example/' });
  assert.equal(url, 'https://iso.dylanos.example/beta/1.0/id/Dylan%20OS.iso');
  assert.equal(downloadUrl({ storage_provider: 'r2', file_path: 'beta/1.iso' }, {}), null);
});

test('DWS download URLs use the file UUID and replace SourceForge for migrated rows', () => {
  const filePath = 'beta/1.0-beta/98ff7e68-6f6e-4915-9bea-4e59bd109248/DylanOS-1.0-beta-amd64.iso';
  const expected = 'https://dws-storage.dylanneymarmontalvo2014.workers.dev/api/storage/files/98ff7e68-6f6e-4915-9bea-4e59bd109248/download';

  assert.equal(downloadUrl({ storage_provider: 'sourceforge', file_path: filePath }, { sourceforge_project: 'dylanos' }), expected);
  assert.equal(downloadUrl({ storage_provider: 'dws', file_path: filePath }, {}), expected);
  assert.equal(downloadUrl({ storage_provider: 'dws', file_path: 'beta/1.0/no-id/DylanOS.iso' }, {}), null);
});

test('migrated DWS rows expose the published metadata', () => {
  const row = normalizeRelease({
    id: 'release-id',
    channel: 'pre-beta',
    version: '1.0-beta',
    name: 'DylanOS Crimson 1.0',
    arch: 'x86_64',
    storage_provider: 'sourceforge',
    file_path: 'beta/1.0-beta/98ff7e68-6f6e-4915-9bea-4e59bd109248/DylanOS-1.0-beta-amd64.iso',
    file_size: 1,
    sha256: 'a'.repeat(64),
    published_at: '2026-01-01T00:00:00Z'
  });

  assert.equal(row.storage_provider, 'dws');
  assert.equal(row.version, '1.0-pre_beta');
  assert.equal(row.name, 'DylanOS Crimson 1.0');
  assert.equal(row.arch, 'x86_64');
  assert.equal(row.file_size, 3408273408);
  assert.equal(row.sha256, 'c795802244cd5f31128d5605dcd1a6eb3c53c9221ad61c0a1850d185a0dfe765');
  assert.equal(row.published_at, '2026-10-28T11:30:42.864784+00:00');
  assert.match(row.download_url, /\/api\/storage\/files\/98ff7e68-6f6e-4915-9bea-4e59bd109248\/download$/);
  assert.equal(row.id, 'release-id');
});
