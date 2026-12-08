-- 256_documento_observacao.sql
-- #2623: observacao do especialista sobre um documento emitido (plano alimentar, encaminhamento, protocolos),
-- escrita na reconsulta pelo Historico de Consultas Anteriores. Declaracao de comparecimento nao recebe observacao.
alter table public.documentos_gerados
  add column if not exists observacao text,
  add column if not exists observacao_em timestamptz,
  add column if not exists observacao_por uuid references public.usuarios(id) on delete set null;
