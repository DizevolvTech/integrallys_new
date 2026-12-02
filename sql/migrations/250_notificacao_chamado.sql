-- #2194: "Chamar especialista" (Agenda da recepção) vira notificação no sininho do especialista escolhido.
-- Novo tipo 'chamado' e detalhes do chamado (paciente, horário, procedimento, mensagem, quem chamou) em `dados`.
alter type public.notificacao_kind add value if not exists 'chamado';

alter table public.notificacoes add column if not exists dados jsonb;
