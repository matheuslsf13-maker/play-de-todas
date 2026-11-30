-- 44: só quem administra o clube escreve (e vê o financeiro). Dono, 26/11/2026.
--
-- Antes, toda política de escrita era "to authenticated using (true)": qualquer conta
-- logada podia tudo. O QuadraFácil usa o mesmo Supabase (as mesmas contas) e tem
-- cadastro aberto, então qualquer conta criada em quadrafacil.net mexia no Play de Todas,
-- inclusive no financeiro.
--
-- Agora: o master (quadrafacil.super_admins) administra todos os clubes; a admin de um
-- clube (quadrafacil.socios.admin) só o dela. Visitante e atleta continuam lendo o que
-- já era público (players, sessions, matches, listas...).
--
-- ⚠️ Rodar de novo depois de toda migração que cria tabela ou política nova "to
-- authenticated" (o laço abaixo é idempotente). Ou já escrever a política nova com
-- (select quadrafacil.administra_schema('public')).
--
-- As admins de cada clube são gravadas pelo master (não ficam neste arquivo: e-mail é
-- dado pessoal).

-- Registro dos clubes do QuadraFácil: cada clube mora num schema do banco.
create table if not exists quadrafacil.clubes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nome text not null,
  schema text not null unique,
  criado_em timestamptz not null default now()
);

-- Quem é de cada clube. admin = administra o clube (pode também jogar nele).
create table if not exists quadrafacil.socios (
  clube_id uuid not null references quadrafacil.clubes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  admin boolean not null default false,
  criado_em timestamptz not null default now(),
  primary key (clube_id, user_id)
);

alter table quadrafacil.clubes enable row level security;
alter table quadrafacil.socios enable row level security;

drop policy if exists "clubes: leitura publica" on quadrafacil.clubes;
create policy "clubes: leitura publica" on quadrafacil.clubes for select using (true);
drop policy if exists "clubes: master grava" on quadrafacil.clubes;
create policy "clubes: master grava" on quadrafacil.clubes for all to authenticated
  using ((select quadrafacil.eh_super_admin())) with check ((select quadrafacil.eh_super_admin()));

drop policy if exists "socios: o proprio ou master" on quadrafacil.socios;
create policy "socios: o proprio ou master" on quadrafacil.socios for select to authenticated
  using (user_id = (select auth.uid()) or (select quadrafacil.eh_super_admin()));
drop policy if exists "socios: master grava" on quadrafacil.socios;
create policy "socios: master grava" on quadrafacil.socios for all to authenticated
  using ((select quadrafacil.eh_super_admin())) with check ((select quadrafacil.eh_super_admin()));

grant select on quadrafacil.clubes to anon, authenticated;
grant insert, update, delete on quadrafacil.clubes to authenticated;
grant select, insert, update, delete on quadrafacil.socios to authenticated;

-- Quem administra o clube que mora neste schema: o master ou uma admin do clube.
create or replace function quadrafacil.administra_schema(p_schema text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    exists (select 1 from quadrafacil.super_admins s where s.user_id = auth.uid())
    or exists (
      select 1 from quadrafacil.socios so
      join quadrafacil.clubes c on c.id = so.clube_id
      where c.schema = p_schema and so.user_id = auth.uid() and so.admin
    )
  )
$$;
revoke all on function quadrafacil.administra_schema(text) from public;
grant execute on function quadrafacil.administra_schema(text) to anon, authenticated;

insert into quadrafacil.clubes (slug, nome, schema)
values ('playdetodas', 'Play de Todas', 'public')
on conflict (slug) do nothing;

-- Toda política só "to authenticated" (escrita e leitura do financeiro) passa a exigir
-- quem administra. As de leitura pública (roles public/anon) ficam como estão.
-- pp_* não é do Play de Todas (nenhum código deste repo usa): só o master.
do $$
declare
  p record;
  regra text;
begin
  for p in
    select schemaname, tablename, policyname, cmd
    from pg_policies
    where schemaname in ('public', 'masculino', 'misto')
      and roles = '{authenticated}'::name[]
  loop
    regra := case
      when p.tablename like 'pp\_%' then '(select quadrafacil.eh_super_admin())'
      else format('(select quadrafacil.administra_schema(%L))', p.schemaname)
    end;
    if p.cmd in ('SELECT', 'DELETE') then
      execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, regra);
    elsif p.cmd = 'INSERT' then
      execute format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, regra);
    else
      execute format('alter policy %I on %I.%I using (%s) with check (%s)', p.policyname, p.schemaname, p.tablename, regra, regra);
    end if;
  end loop;
end $$;

-- Fotos das atletas (bucket photos): só quem administra envia, troca ou apaga.
alter policy "fotos envio autenticado" on storage.objects
  with check (bucket_id = 'photos' and (select quadrafacil.administra_schema('public')));
alter policy "fotos update autenticado" on storage.objects
  using (bucket_id = 'photos' and (select quadrafacil.administra_schema('public')))
  with check (bucket_id = 'photos' and (select quadrafacil.administra_schema('public')));
alter policy "fotos delete autenticado" on storage.objects
  using (bucket_id = 'photos' and (select quadrafacil.administra_schema('public')));
