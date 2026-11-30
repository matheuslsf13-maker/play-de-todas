-- 45: vaga de mensalista (dono, 30/11/2026)
-- A mensalista sai da lista (ou do play) e a organizadora diz que "alguém vai jogar no lugar dela":
-- abre uma vaga de mensalista naquele play. As vagas do play são preenchidas pelas não mensalistas
-- que pagaram o play, na ordem em que o pagamento foi confirmado (1ª vaga = 1ª confirmada...), e
-- metade do valor cheio do play vai para a caixinha de eventos. Tudo calculado no app; aqui só fica
-- a vaga e a hora em que cada pagamento foi confirmado.
--   vagas_de_mensalista.id: 'vaga:<AAAA-MM-DD>:<player_id da mensalista>'
--   checkin_pagamentos.confirmado_em: quando o "pagamento confirmado" foi marcado (nulo = não confirmado)
-- Sem chave estrangeira de propósito (apagar ou juntar cadastro não trava a fila de envio).
-- Só quem administra lê e grava (como o financeiro, script 44). Só o Play de Todas. Pode rodar de novo.

create table if not exists public.vagas_de_mensalista (
  id          text primary key,
  date        date not null,
  player_id   text not null,
  created_at  timestamptz not null default now()
);
create index if not exists vagas_de_mensalista_date on public.vagas_de_mensalista (date);

alter table public.vagas_de_mensalista enable row level security;
drop policy if exists "so quem administra" on public.vagas_de_mensalista;
create policy "so quem administra" on public.vagas_de_mensalista for all to authenticated
  using ((select quadrafacil.administra_schema('public')))
  with check ((select quadrafacil.administra_schema('public')));
revoke all on public.vagas_de_mensalista from public, anon, authenticated;
grant select, insert, update, delete on public.vagas_de_mensalista to authenticated;

alter table public.checkin_pagamentos add column if not exists confirmado_em timestamptz;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'vagas_de_mensalista') then
    alter publication supabase_realtime add table public.vagas_de_mensalista;
  end if;
end $$;

notify pgrst, 'reload schema';

select 'vagas_de_mensalista' as tabela, count(*) as linhas from public.vagas_de_mensalista;
