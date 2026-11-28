BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT no_plan();

SELECT ok(
  NOT has_table_privilege('anon', 'public.catalyst_events', 'TRUNCATE'),
  'anon cannot TRUNCATE catalyst_events'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.screener_results', 'TRUNCATE'),
  'authenticated cannot TRUNCATE screener_results'
);

SELECT ok(
  has_table_privilege('anon', 'public.stocks', 'SELECT'),
  'anon SELECT on stocks preserved (intentional shared read)'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.market_movers', 'SELECT'),
  'authenticated SELECT on market_movers preserved'
);

SELECT * FROM finish();
ROLLBACK;