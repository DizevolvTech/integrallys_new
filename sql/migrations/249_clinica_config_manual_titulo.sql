-- #2121: título editável do bloco "Manual de serviços e termos" (Config. da Clínica > Identidade), por unidade.
-- Vazio (null) = título padrão "Manual de serviços e termos".
alter table public.clinica_config add column if not exists manual_servicos_titulo text;
