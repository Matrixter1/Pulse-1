-- Stage 2: close raw vote access and prevent self-verification.
-- FIRST apply 2026-09-25_01_aggregate_api.sql and deploy updated clients.
-- Coordinate older native builds: their legacy result queries are incompatible.
BEGIN;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
-- Replace legacy permissive policies, including any renamed variants.
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='votes' LOOP
    EXECUTE format('DROP POLICY %I ON public.votes', p.policyname);
  END LOOP;
END $$;
REVOKE ALL ON public.votes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.votes TO authenticated;
GRANT ALL ON public.votes TO service_role;
CREATE POLICY pulse_read_own_vote ON public.votes FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = user_id);
CREATE POLICY pulse_insert_own_vote ON public.votes FOR INSERT TO authenticated
WITH CHECK ((SELECT auth.uid()) = user_id);

NOTIFY pgrst, 'reload schema';
COMMIT;
