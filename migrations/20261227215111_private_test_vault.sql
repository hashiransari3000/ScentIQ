-- The owner ID comes from Amplify Auth. One fragrance per account per row.
create table public.vault (
  owner_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  bottle integer not null check (bottle between 1 and 142878),
  owned boolean not null default false,
  vote smallint not null default 0 check (vote between -1 and 1),
  wish boolean not null default false,
  primary key (owner_id, bottle),
  check (owned or wish or vote <> 0)
);
alter table public.vault enable row level security;
create policy vault_owner on public.vault for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
grant select, insert, update, delete on public.vault to authenticated;
