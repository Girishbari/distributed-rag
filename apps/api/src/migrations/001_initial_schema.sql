create extension if not exists vector;

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table sessions (
  token text primary key,
  user_id uuid not null references users (id) on delete cascade,
  expires_at timestamptz not null
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users (id) on delete cascade,
  name text not null,
  status text not null default 'active' check (status in ('active', 'deleting')),
  active_version_id uuid,
  created_at timestamptz not null default now()
);

create table document_logs (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents (id) on delete cascade,
  owner_id uuid not null references users (id) on delete cascade,
  version_number int not null,
  file_key text not null,
  page_count int,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  error_message text,
  created_at timestamptz not null default now(),
  unique (document_id, version_number)
);

comment on table document_logs is
  'One row per uploaded version of a document. Holds that version''s processing status and owns its chunks.';

alter table documents
  add foreign key (active_version_id) references document_logs (id) on delete set null;

create table chunks (
  id bigint generated always as identity primary key,
  document_log_id uuid not null references document_logs (id) on delete cascade,
  owner_id uuid not null references users (id) on delete cascade,
  page_number int not null,
  heading_path text not null default '',
  content text not null,
  embedding vector(1024) not null,
  search_text tsvector generated always as (to_tsvector('english', heading_path || ' ' || content)) stored
);

create index chunks_owner_id_idx on chunks (owner_id);
create index chunks_search_text_idx on chunks using gin (search_text);

create table messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users (id) on delete cascade,
  question text not null,
  status text not null default 'pending'
    check (status in ('pending', 'answered', 'not_found', 'failed', 'redacted')),
  answer text,
  citations jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create index messages_owner_id_created_at_idx on messages (owner_id, created_at desc);
