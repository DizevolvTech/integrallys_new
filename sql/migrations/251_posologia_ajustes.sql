-- #2236: Ajuste de posologia com troca e inclusão de produto e observações.
-- Cada "Salvar ajuste" vira um registro (quem, quando, observações) com os itens:
--   alterado    -> nova forma de tomar de um produto da lista (o item da prescrição também é atualizado, como antes)
--   incluido    -> produto novo no tratamento, com a forma de uso
--   substituido -> produto da lista trocado por outro, com a forma de uso
-- A venda/prescrição original não muda de produto nem de valor: troca e inclusão ficam no ajuste.

create table if not exists public.posologia_ajustes (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes(id) on delete cascade,
  usuario_id uuid references public.usuarios(id) on delete set null,
  observacoes text,
  created_at timestamptz not null default timezone('utc'::text, now())
);
create index if not exists posologia_ajustes_paciente_idx
  on public.posologia_ajustes (paciente_id, created_at desc);
alter table public.posologia_ajustes enable row level security;

create table if not exists public.posologia_ajuste_itens (
  id uuid primary key default gen_random_uuid(),
  ajuste_id uuid not null references public.posologia_ajustes(id) on delete cascade,
  tipo text not null check (tipo in ('alterado', 'incluido', 'substituido')),
  chave_alvo text,
  prescricao_item_id uuid references public.prescricao_itens(id) on delete set null,
  produto_id uuid references public.produtos_estoque(id) on delete set null,
  produto_nome text not null,
  produto_anterior_nome text,
  posologia_anterior text,
  posologia text not null,
  posicao integer not null default 0
);
create index if not exists posologia_ajuste_itens_ajuste_idx
  on public.posologia_ajuste_itens (ajuste_id, posicao);
alter table public.posologia_ajuste_itens enable row level security;

-- Grava o ajuste inteiro numa transação: cabeçalho, itens e, no "alterado" de item da prescrição,
-- a nova posologia no item e o histórico (prescricao_item_posologia_historico).
create or replace function public.posologia_ajuste_salvar(
  p_paciente_id uuid,
  p_usuario_id uuid,
  p_observacoes text,
  p_itens jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ajuste uuid;
  v_item jsonb;
  v_pos integer := 0;
  v_presc_item uuid;
begin
  insert into posologia_ajustes (paciente_id, usuario_id, observacoes)
  values (p_paciente_id, p_usuario_id, nullif(btrim(coalesce(p_observacoes, '')), ''))
  returning id into v_ajuste;

  for v_item in select * from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) loop
    v_pos := v_pos + 1;
    v_presc_item := nullif(v_item->>'prescricao_item_id', '')::uuid;
    insert into posologia_ajuste_itens (
      ajuste_id, tipo, chave_alvo, prescricao_item_id, produto_id, produto_nome,
      produto_anterior_nome, posologia_anterior, posologia, posicao
    ) values (
      v_ajuste, v_item->>'tipo', v_item->>'chave_alvo', v_presc_item,
      nullif(v_item->>'produto_id', '')::uuid, v_item->>'produto_nome',
      v_item->>'produto_anterior_nome', v_item->>'posologia_anterior', v_item->>'posologia', v_pos
    );

    if v_item->>'tipo' = 'alterado' and v_presc_item is not null then
      update prescricao_itens set posologia = v_item->>'posologia' where id = v_presc_item;
      insert into prescricao_item_posologia_historico (
        prescricao_item_id, prescricao_id, paciente_id, posologia_anterior, posologia_nova, usuario_id
      )
      select i.id, i.prescricao_id, p_paciente_id, v_item->>'posologia_anterior', v_item->>'posologia', p_usuario_id
      from prescricao_itens i where i.id = v_presc_item;
    end if;
  end loop;

  return v_ajuste;
end;
$$;
