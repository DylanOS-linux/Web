-- ---------------------------------------------------------------------------
-- DylanOS Web Services (DWS) como proveedor de almacenamiento.
-- Los archivos se identifican por UUID y se descargan desde
-- https://<host-dws>/api/storage/files/<uuid>/download.
-- ---------------------------------------------------------------------------

alter table public.releases
  drop constraint if exists releases_storage_provider_check;

alter table public.releases
  add constraint releases_storage_provider_check
  check (storage_provider in ('supabase','r2','sourceforge','dws'));

comment on column public.releases.storage_provider is
  'Proveedor del archivo: supabase, r2, sourceforge o dws (DylanOS Web Services).';

-- Migra la ISO publicada de pre-beta desde SourceForge a DWS. Se identifica
-- por SHA-256 para no depender del id ni de la ruta actual. La ruta conserva
-- el UUID que DWS usa como identificador del archivo.
update public.releases
   set storage_provider = 'dws',
       name             = 'DylanOS Crimson 1.0',
       version          = '1.0-pre_beta',
       arch             = 'x86_64',
       file_path        = 'pre-beta/1.0-pre_beta/98ff7e68-6f6e-4915-9bea-4e59bd109248/DylanOS-Crimson-1.0-pre_beta-amd64.iso',
       file_size        = 3408273408,
       sha256           = 'c795802244cd5f31128d5605dcd1a6eb3c53c9221ad61c0a1850d185a0dfe765',
       published_at     = '2026-10-28T11:30:42.864784+00:00',
       updated_at       = now()
 where sha256 = 'c795802244cd5f31128d5605dcd1a6eb3c53c9221ad61c0a1850d185a0dfe765';
