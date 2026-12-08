-- 255_retorno_agendado_em.sql
-- #2563: o retorno marcado na Agenda ocupa um horario ja gerado da grade, entao agendamentos.created_at e a
-- data em que a grade foi gerada (semanas antes). A view retornos_em_aberto (210) so aceitava agendamento de
-- retorno criado depois do retorno pendente e mostrava "Retorno pendente" para retorno ja marcado.
-- Agora conta o momento em que o horario recebeu o paciente (agendado_em).

alter table public.agendamentos add column if not exists agendado_em timestamptz;

create or replace function public.agendamento_marca_agendado_em() returns trigger
language plpgsql as $$
begin
  if new.paciente_id is null then
    new.agendado_em := null;
  elsif tg_op = 'INSERT' or old.paciente_id is distinct from new.paciente_id then
    new.agendado_em := now();
  end if;
  return new;
end;
$$;

drop trigger if exists agendamentos_agendado_em on public.agendamentos;
create trigger agendamentos_agendado_em
  before insert or update of paciente_id on public.agendamentos
  for each row execute function public.agendamento_marca_agendado_em();

-- Linhas antigas: ainda sem mudanca de status desde a marcacao (Agendado/Confirmado), a ultima alteracao e a
-- marcacao; as demais ficam com a criacao (comportamento anterior).
update public.agendamentos
   set agendado_em = case when status::text in ('Agendado', 'Confirmado') then greatest(created_at, updated_at) else created_at end
 where paciente_id is not null and agendado_em is null;

create or replace view public.retornos_em_aberto as
select r.id, r.paciente_id, r.profissional_id, r.unidade_id, r.agendamento_id,
       r.procedimento_id, r.prescricao_id, r.origem, r.prazo_tipo, r.prazo_dias,
       r.data_base, r.data_prevista, r.created_at,
       case
         when r.data_prevista is null then 'sem_prazo'
         when r.data_prevista < c.hoje then 'vencido'
         when r.data_prevista - c.hoje <= 10 then 'limite'
         else 'no_prazo'
       end as situacao,
       coalesce(r.especialista_retorno_id, r.profissional_id) as retorno_profissional_id,
       coalesce(r.procedimento_retorno_id, r.procedimento_id) as retorno_procedimento_id
from public.retornos_pendentes r
cross join lateral (select (timezone('America/Sao_Paulo', now()))::date as hoje) c
where r.status = 'pendente'
  and not exists (
    select 1
    from public.agendamentos a
    where a.paciente_id = r.paciente_id
      and lower(btrim(coalesce(a.tipo, ''))) = 'retorno'
      and a.status::text <> 'Cancelado'
      and a.data_agendamento >= r.data_base
      and coalesce(a.agendado_em, a.created_at) >= r.created_at
  );

-- Retorno pendente ja coberto por um agendamento de retorno ainda nao realizado: o selo vira "Retorno agendado"
-- com a data marcada (o primeiro, se houver mais de um).
create or replace view public.retornos_agendados as
select r.id, r.paciente_id, r.prescricao_id, r.unidade_id, r.created_at,
       a.id as agendamento_id, a.data_agendamento, a.horario_inicio, a.profissional_id as agendamento_profissional_id
from public.retornos_pendentes r
cross join lateral (
  select a.id, a.data_agendamento, a.horario_inicio, a.profissional_id
    from public.agendamentos a
   where a.paciente_id = r.paciente_id
     and lower(btrim(coalesce(a.tipo, ''))) = 'retorno'
     and a.status::text not in ('Cancelado', 'Concluído', 'Check-out')
     and a.data_agendamento >= r.data_base
     and coalesce(a.agendado_em, a.created_at) >= r.created_at
   order by a.data_agendamento, a.horario_inicio
   limit 1
) a
where r.status = 'pendente';

create or replace function public.rel_retornos_resumo(p jsonb)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  v_unid uuid := nullif(p->>'unidade_id', '')::uuid;
  v_prof uuid := nullif(p->>'profissional_id', '')::uuid;
  v_proc uuid := nullif(p->>'procedimento_id', '')::uuid;
  v_de date := nullif(p->>'de', '')::date;
  v_ate date := nullif(p->>'ate', '')::date;
  v_q text := nullif(trim(p->>'q'), '');
  v_res jsonb;
begin
  with base as (
    select r.id,
           (select max(case when a.status::text in ('Concluído', 'Check-out') then 2 else 1 end)
              from public.agendamentos a
             where a.paciente_id = r.paciente_id
               and lower(btrim(coalesce(a.tipo, ''))) = 'retorno'
               and a.status::text <> 'Cancelado'
               and a.data_agendamento >= r.data_base
               and coalesce(a.agendado_em, a.created_at) >= r.created_at) as marca
      from public.retornos_pendentes r
      left join public.pacientes pa on pa.id = r.paciente_id
     where r.status = 'pendente'
       and (v_unid is null or r.unidade_id = v_unid)
       and (v_prof is null or coalesce(r.especialista_retorno_id, r.profissional_id) = v_prof)
       and (v_proc is null or coalesce(r.procedimento_retorno_id, r.procedimento_id) = v_proc)
       and (v_de is null or r.data_base >= v_de)
       and (v_ate is null or r.data_base <= v_ate)
       and (v_q is null or pa.nome ilike '%' || v_q || '%')
  )
  select jsonb_build_object(
           'pendentes', count(*) filter (where marca is null),
           'agendados', count(*) filter (where marca = 1),
           'concluidos', count(*) filter (where marca = 2))
    into v_res
    from base;
  return v_res;
end;
$$;

do $$
begin
  revoke all on function public.rel_retornos_resumo(jsonb) from public, anon, authenticated;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.rel_retornos_resumo(jsonb) to service_role;
  end if;
end $$;

notify pgrst, 'reload schema';
