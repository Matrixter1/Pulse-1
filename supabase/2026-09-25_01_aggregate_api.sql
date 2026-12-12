-- Pulse privacy release. Apply in Supabase SQL Editor as postgres.
-- Stage 1: aggregate API plus identity integrity guards.
-- Existing browsing/voting remains available; mock self-verification is disabled.
-- This stage DOES NOT close legacy public vote access.
-- Older native builds that calculate results from raw votes must be updated.
-- No votes, questions, users, or existing verification labels are deleted.
BEGIN;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS identity_verified_at timestamptz;
COMMENT ON COLUMN public.users.identity_verified_at IS 'Set only by a trusted identity-review backend; historical beta tiers are not identity checks.';

-- Prevent browser clients from granting themselves a privileged tier or review stamp.
CREATE OR REPLACE FUNCTION public.pulse_guard_identity() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('anon','authenticated') OR coalesce(auth.role(),'') IN ('anon','authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.tier NOT IN ('registered','guest') OR NEW.identity_verified_at IS NOT NULL THEN
        RAISE EXCEPTION 'Identity status is managed by the review service' USING ERRCODE='42501';
      END IF;
    ELSIF NEW.tier IS DISTINCT FROM OLD.tier OR NEW.identity_verified_at IS DISTINCT FROM OLD.identity_verified_at THEN
      RAISE EXCEPTION 'Identity status is managed by the review service' USING ERRCODE='42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS pulse_guard_identity ON public.users;
CREATE TRIGGER pulse_guard_identity BEFORE INSERT OR UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.pulse_guard_identity();
REVOKE ALL ON FUNCTION public.pulse_guard_identity() FROM PUBLIC, anon, authenticated;

-- Verification is derived on the server; the client cannot forge is_verified.
CREATE OR REPLACE FUNCTION public.pulse_stamp_vote() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NEW.user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Sign in with the account casting this vote' USING ERRCODE='42501';
  END IF;
  NEW.is_verified := EXISTS (SELECT 1 FROM public.users u WHERE u.id=NEW.user_id
    AND u.tier='verified' AND u.identity_verified_at IS NOT NULL);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS pulse_stamp_vote ON public.votes;
CREATE TRIGGER pulse_stamp_vote BEFORE INSERT ON public.votes
FOR EACH ROW EXECUTE FUNCTION public.pulse_stamp_vote();
REVOKE ALL ON FUNCTION public.pulse_stamp_vote() FROM PUBLIC, anon, authenticated;

-- Aggregate only. No identifiers, free-text reasons, or individual timestamps leave this function.
CREATE OR REPLACE FUNCTION public.pulse_question_results(question_id_input uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  q public.questions%ROWTYPE;
  n bigint; nv bigint; revealed boolean; group_verified boolean; denominator bigint;
  summary jsonb; all_summary jsonb; verified_summary jsonb := NULL;
  opts jsonb; option_rows jsonb; opt text; idx int; option_count int;
  count_value bigint; avg_value numeric; count_disagree bigint; count_neutral bigint; count_agree bigint;
BEGIN
  SELECT * INTO q FROM public.questions WHERE id=question_id_input;
  IF NOT FOUND THEN RAISE EXCEPTION 'Question not found' USING ERRCODE='P0002'; END IF;
  SELECT count(*), count(*) FILTER (WHERE v.is_verified AND u.identity_verified_at IS NOT NULL)
  INTO n,nv FROM public.votes v LEFT JOIN public.users u ON u.id=v.user_id WHERE v.question_id=q.id;
  revealed := CASE coalesce(q.reveal_mode,'instant')
    WHEN 'instant' THEN true
    WHEN 'threshold' THEN n >= coalesce(q.reveal_threshold,10)
    WHEN 'date' THEN q.reveal_date IS NOT NULL AND now() >= q.reveal_date
    ELSE false END;
  IF NOT revealed THEN RETURN jsonb_build_object('visible',false,'total',n,'all',NULL,'verified',NULL); END IF;
  opts := coalesce(to_jsonb(q.options),'[]'::jsonb);
  IF jsonb_typeof(opts)='string' THEN opts := (opts #>> '{}')::jsonb; END IF;
  option_count := jsonb_array_length(opts);
  FOREACH group_verified IN ARRAY ARRAY[false,true] LOOP
    denominator := CASE WHEN group_verified THEN nv ELSE n END;
    IF group_verified AND nv < 5 THEN CONTINUE; END IF;
    IF coalesce(q.type,'statement')='statement' THEN
      SELECT count(*) FILTER (WHERE spectrum_value<=33),
        count(*) FILTER (WHERE spectrum_value>33 AND spectrum_value<=66),
        count(*) FILTER (WHERE spectrum_value>66)
      INTO count_disagree,count_neutral,count_agree
      FROM public.votes v LEFT JOIN public.users u ON u.id=v.user_id
      WHERE v.question_id=q.id AND (NOT group_verified OR (v.is_verified AND u.identity_verified_at IS NOT NULL));
      summary := jsonb_build_object('total',denominator,
        'Disagree',coalesce(round(100.0*count_disagree/nullif(denominator,0)),0),
        'Neutral',coalesce(round(100.0*count_neutral/nullif(denominator,0)),0),
        'Agree',coalesce(round(100.0*count_agree/nullif(denominator,0)),0));
    ELSE
      option_rows := '[]'::jsonb;
      FOR opt,idx IN SELECT value, ordinality::int FROM jsonb_array_elements_text(opts) WITH ORDINALITY LOOP
        IF q.type='choice' THEN
          SELECT count(*) INTO count_value FROM public.votes v LEFT JOIN public.users u ON u.id=v.user_id
          WHERE v.question_id=q.id AND v.choice_value=opt
            AND (NOT group_verified OR (v.is_verified AND u.identity_verified_at IS NOT NULL));
          option_rows := option_rows || jsonb_build_array(jsonb_build_object('label',opt,'count',count_value,
            'pct',coalesce(round(100.0*count_value/nullif(denominator,0)),0)));
        ELSE
          SELECT avg(r.ordinality) INTO avg_value FROM public.votes v LEFT JOIN public.users u ON u.id=v.user_id
          CROSS JOIN LATERAL jsonb_array_elements_text(to_jsonb(v.ranked_values)) WITH ORDINALITY r
          WHERE v.question_id=q.id AND r.value=opt
            AND (NOT group_verified OR (v.is_verified AND u.identity_verified_at IS NOT NULL));
          option_rows := option_rows || jsonb_build_array(jsonb_build_object('label',opt,'avgRank',coalesce(avg_value,idx),
            'score',CASE WHEN avg_value IS NULL THEN 0 WHEN option_count<=1 THEN 100
              ELSE round(100.0*(option_count-avg_value)/(option_count-1)) END));
        END IF;
      END LOOP;
      IF q.type='ranked' THEN
        SELECT coalesce(jsonb_agg(value ORDER BY (value->>'avgRank')::numeric),'[]'::jsonb) INTO option_rows FROM jsonb_array_elements(option_rows);
      END IF;
      summary := jsonb_build_object('total',denominator,'options',option_rows);
      IF q.type='choice' AND denominator>0 THEN
        SELECT value->>'label' INTO opt FROM jsonb_array_elements(option_rows) ORDER BY (value->>'count')::int DESC LIMIT 1;
        summary := summary || jsonb_build_object('winner',opt);
      END IF;
    END IF;
    IF group_verified THEN verified_summary:=summary; ELSE all_summary:=summary; END IF;
  END LOOP;
  RETURN jsonb_build_object('visible',true,'total',n,'all',all_summary,'verified',verified_summary);
END $$;
REVOKE ALL ON FUNCTION public.pulse_question_results(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pulse_question_results(uuid) TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.questions TO anon, authenticated;
CREATE OR REPLACE FUNCTION public.pulse_vote_counts() RETURNS TABLE(question_id uuid,total bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT v.question_id,count(*) FROM public.votes v GROUP BY v.question_id
$$;
REVOKE ALL ON FUNCTION public.pulse_vote_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pulse_vote_counts() TO anon, authenticated, service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
