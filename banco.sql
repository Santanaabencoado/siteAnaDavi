-- Cole no Supabase: SQL Editor > Run
create table perfis (
  id uuid primary key references auth.users on delete cascade,
  papel text not null check (papel in ('ana','davi'))
);
create table fichas (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('novo','alteracao')),
  status text not null default 'Novo',
  dados jsonb not null,
  criado_em timestamptz not null default now()
);
create function meu_papel() returns text language sql stable security definer set search_path = public
as $$ select papel from perfis where id = auth.uid() $$;

alter table perfis enable row level security;
alter table fichas enable row level security;
grant select on perfis to authenticated;
grant select, insert, update, delete on fichas to authenticated;

create policy p1 on perfis for select to authenticated using (id = auth.uid());
create policy f1 on fichas for select to authenticated using (meu_papel() is not null);
create policy f2 on fichas for insert to authenticated with check (meu_papel() is not null and status = 'Novo');
create policy f3 on fichas for update to authenticated using (meu_papel() = 'davi');

insert into storage.buckets (id, name, public) values ('material', 'material', false);
create policy m1 on storage.objects for select to authenticated using (bucket_id = 'material' and meu_papel() is not null);
create policy m2 on storage.objects for insert to authenticated with check (bucket_id = 'material' and meu_papel() is not null);
create policy m3 on storage.objects for delete to authenticated using (bucket_id = 'material' and meu_papel() = 'davi');