-- Minimal disposable schema for R08 payment RPC integration tests (not production).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
  END IF;
END;
$roles$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON SCHEMA public TO postgres;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (
  id uuid PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email text,
  plan text DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'unlimited', 'admin')),
  stripe_customer_id text,
  stripe_subscription_id text,
  subscription_status text DEFAULT 'inactive'
    CHECK (subscription_status IN ('active', 'inactive', 'canceled', 'past_due', 'trialing')),
  current_period_end timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  stripe_customer_id text UNIQUE,
  stripe_subscription_id text UNIQUE,
  plan text CHECK (plan IN ('free', 'pro_monthly', 'pro_annual')) DEFAULT 'free',
  status text CHECK (status IN ('active', 'inactive', 'canceled', 'past_due', 'trialing'))
    DEFAULT 'inactive',
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON public.profiles TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON public.subscriptions TO service_role;

INSERT INTO auth.users (id) VALUES
  ('a0000000-0000-4000-8000-000000000001'::uuid),
  ('a0000000-0000-4000-8000-000000000002'::uuid),
  ('a0000000-0000-4000-8000-000000000003'::uuid),
  ('a0000000-0000-4000-8000-000000000004'::uuid),
  ('a0000000-0000-4000-8000-000000000005'::uuid),
  ('a0000000-0000-4000-8000-000000000006'::uuid)
ON CONFLICT DO NOTHING;

INSERT INTO public.profiles (id, email, plan, stripe_customer_id, stripe_subscription_id, subscription_status)
VALUES
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'paid@test', 'pro', 'cus_paid', 'sub_paid', 'active'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'manual@test', 'pro', NULL, NULL, 'active'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'admin@test', 'admin', NULL, NULL, 'inactive'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'free@test', 'free', 'cus_free', NULL, 'inactive'),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'reconcile@test', 'free', 'cus_reconcile', NULL, 'inactive'),
  ('a0000000-0000-4000-8000-000000000006'::uuid, 'rollback@test', 'free', 'cus_rollback', NULL, 'inactive')
ON CONFLICT DO NOTHING;

INSERT INTO public.subscriptions (user_id, stripe_customer_id, stripe_subscription_id, plan, status)
VALUES
  (
    'a0000000-0000-4000-8000-000000000001'::uuid,
    'cus_paid',
    'sub_paid',
    'pro_monthly',
    'active'
  )
ON CONFLICT DO NOTHING;