BEGIN;
SELECT plan(2);

SELECT ok(
  position('DELETE FROM public.radar_v22_closed_snapshot WHERE trading_date = p_trading_date' IN pg_get_functiondef(
    'public.replace_radar_v22_candidates_v1(uuid,date,text,timestamptz,jsonb,jsonb,boolean,timestamptz,timestamptz,text,text,integer,text,timestamptz,boolean)'::regprocedure
  )) > 0,
  'replace_radar_v22_candidates_v1 closed_snapshot delete uses explicit trading_date predicate'
);

SELECT ok(
  position('DELETE FROM public.after_hours_mover_results WHERE true' IN pg_get_functiondef(
    'public.replace_after_hours_generation_v1(uuid,jsonb,date,timestamptz,text)'::regprocedure
  )) > 0,
  'replace_after_hours_generation_v1 full replace delete uses WHERE true'
);

SELECT * FROM finish();
ROLLBACK;