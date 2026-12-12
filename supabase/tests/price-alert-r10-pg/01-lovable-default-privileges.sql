-- Reproduce production/Lovable default EXECUTE on newly created public functions.
-- Matches preflight finding: anon and authenticated receive direct EXECUTE grants.

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;