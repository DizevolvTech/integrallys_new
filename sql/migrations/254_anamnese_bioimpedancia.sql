-- #2555: números da balança de bioimpedância digitados no atendimento ficam em campos_extras.bioimpedancia.
-- Este gatilho copia os que já têm coluna própria na anamnese (imc, gordura, massa muscular, gordura visceral,
-- massa óssea, água corporal), para a tela de Anamnese e os relatórios lerem do mesmo lugar.
-- Número válido para as colunas numeric(5,2)/(6,2); texto ou valor fora da faixa fica só no jsonb.
create or replace function anamnese_bio_num(v text) returns numeric
language plpgsql immutable as $$
begin
  if v is null or v !~ '^\s*\d+([.,]\d+)?\s*$' then return null; end if;
  return case when replace(btrim(v), ',', '.')::numeric < 999 then round(replace(btrim(v), ',', '.')::numeric, 2) end;
end;
$$;

create or replace function anamnese_bioimpedancia_colunas() returns trigger
language plpgsql as $$
declare
  b jsonb := coalesce(new.campos_extras -> 'bioimpedancia', '{}'::jsonb);
begin
  if b = '{}'::jsonb then
    return new;
  end if;
  new.imc := coalesce(anamnese_bio_num(b ->> 'imc'), new.imc);
  new.gordura := coalesce(anamnese_bio_num(b ->> 'gordura'), new.gordura);
  new.massa_muscular := coalesce(anamnese_bio_num(b ->> 'massa_muscular'), new.massa_muscular);
  new.gordura_visceral := coalesce(anamnese_bio_num(b ->> 'gordura_visceral'), new.gordura_visceral);
  new.massa_ossea := coalesce(anamnese_bio_num(b ->> 'massa_ossea'), new.massa_ossea);
  new.agua_corporal := coalesce(anamnese_bio_num(b ->> 'agua_corporal'), new.agua_corporal);
  return new;
end;
$$;

drop trigger if exists anamneses_bioimpedancia_colunas on anamneses;
create trigger anamneses_bioimpedancia_colunas
  before insert or update of campos_extras on anamneses
  for each row execute function anamnese_bioimpedancia_colunas();
