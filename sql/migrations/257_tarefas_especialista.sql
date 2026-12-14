-- 257_tarefas_especialista.sql
-- #3037: o especialista abre Agenda > Tarefas (e recebe tarefas pelo "Chamar especialista"),
-- mas o perfil não tinha o recurso 'tarefas' e a janela mostrava "Acesso negado".
-- Mesmas ações da recepção; a API já limita perfis comuns às tarefas de que são responsáveis
-- (listTarefas e podeAlterarTarefa em src/app/api/tarefas/route.ts). Idempotente.
begin;

insert into public.perfil_permissoes (perfil, recurso_id, acao)
select 'especialista'::public.user_role, r.id, g.acao
from public.recursos r
cross join (values ('read'), ('create'), ('update'), ('delete')) as g(acao)
where r.codigo = 'tarefas'
  and not exists (
    select 1 from public.perfil_permissoes pp
    where pp.perfil = 'especialista'::public.user_role
      and pp.recurso_id = r.id
      and pp.acao = g.acao
      and pp.unidade_id is null
  );

commit;
