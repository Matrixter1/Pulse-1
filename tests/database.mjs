import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const migration=fs.readFileSync(new URL('../supabase/2026-09-25_01_aggregate_api.sql', import.meta.url),'utf8') + '\n' + fs.readFileSync(new URL('../supabase/2026-09-25_02_vote_privacy_cutover.sql', import.meta.url),'utf8');
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.role',true),'') $$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated; GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated;
CREATE TABLE public.users (id uuid PRIMARY KEY,tier text DEFAULT 'registered');
CREATE TABLE public.questions(id uuid PRIMARY KEY,type text,options jsonb,reveal_mode text,reveal_threshold integer,reveal_date timestamptz);
CREATE TABLE public.votes(id uuid DEFAULT gen_random_uuid(),question_id uuid,user_id uuid,spectrum_value int,choice_value text,ranked_values jsonb,is_verified boolean,reason text,created_at timestamptz DEFAULT now(),UNIQUE(question_id,user_id));
GRANT SELECT,INSERT,UPDATE ON public.users TO authenticated;
INSERT INTO public.questions VALUES ('00000000-0000-0000-0000-000000000001','statement','[]','instant',NULL,NULL),
('00000000-0000-0000-0000-000000000002','choice','["A","B"]','instant',NULL,NULL),
('00000000-0000-0000-0000-000000000003','ranked','["A","B","C"]','instant',NULL,NULL),
('00000000-0000-0000-0000-000000000004','choice','["A","B"]','threshold',10,NULL),
('00000000-0000-0000-0000-000000000005','choice','["A","B"]','date',NULL,now()+interval '1 day');
INSERT INTO public.users SELECT ('10000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,'verified' FROM generate_series(1,6)i;
INSERT INTO public.votes(question_id,user_id,spectrum_value,choice_value,ranked_values,is_verified)
SELECT q.id,u.id,CASE WHEN right(u.id::text,1)::int<=4 THEN 90 ELSE 15 END,CASE WHEN right(u.id::text,1)::int<=4 THEN 'A' ELSE 'B' END,'["B","A","C"]',true FROM questions q CROSS JOIN users u;`);
await db.exec(migration);
// Idempotence is required for a SQL Editor retry.
await db.exec(migration);
const results=async n=>(await db.query(`SELECT public.pulse_question_results('00000000-0000-0000-0000-${String(n).padStart(12,'0')}') AS r`)).rows[0].r;
await db.exec('SET ROLE anon');
await assert.rejects(()=>db.query('SELECT * FROM public.votes'),/permission denied/);
let r=await results(1);assert.equal(r.all.Agree,67);assert.equal(r.all.total,6);assert.equal(r.verified,null);
r=await results(2);assert.equal(r.all.options[0].pct,67);assert.equal(r.all.winner,'A');
r=await results(3);assert.equal(r.all.options[0].label,'B');assert.equal(r.all.options[0].score,100);assert.equal(r.all.options[1].score,50);
for(const n of [4,5]){r=await results(n);assert.equal(r.visible,false);assert.equal(r.all,null);assert.equal(r.verified,null)}
await db.exec("RESET ROLE; UPDATE public.users SET identity_verified_at=now() WHERE id<>'10000000-0000-0000-0000-000000000006'; SET ROLE anon");
assert.equal((await results(1)).verified.total,5);
assert.ok(!JSON.stringify(await results(1)).includes('user_id'));
await db.exec("RESET ROLE; SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000006',false)");
assert.equal((await db.query('SELECT * FROM votes')).rows.length,5);
await assert.rejects(()=>db.exec("UPDATE users SET identity_verified_at=now() WHERE id=auth.uid()"),/review service/);
await assert.rejects(()=>db.exec("UPDATE users SET tier='admin' WHERE id=auth.uid()"),/review service/);
await assert.rejects(()=>db.exec("INSERT INTO users(id,tier) VALUES ('20000000-0000-0000-0000-000000000001','verified')"),/review service/);
await db.exec("RESET ROLE; INSERT INTO questions VALUES ('00000000-0000-0000-0000-000000000006','statement','[]','instant',NULL,NULL); SET ROLE authenticated");
await db.exec("INSERT INTO votes(question_id,user_id,spectrum_value,is_verified) VALUES ('00000000-0000-0000-0000-000000000006',auth.uid(),80,true)");
assert.equal((await db.query("SELECT is_verified FROM votes WHERE question_id='00000000-0000-0000-0000-000000000006'")).rows[0].is_verified,false);
await assert.rejects(()=>db.exec("INSERT INTO votes(question_id,user_id,spectrum_value) VALUES ('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000001',80)"),/account casting/);
await assert.rejects(()=>db.exec('DELETE FROM votes'),/permission denied/);
await db.exec("RESET ROLE; CREATE FUNCTION public.test_unsafe_wrapper() RETURNS void LANGUAGE sql SECURITY DEFINER AS 'UPDATE public.users SET identity_verified_at=now() WHERE id=auth.uid()'; SET ROLE authenticated; SELECT set_config('request.jwt.claim.role','authenticated',false)");
await assert.rejects(()=>db.exec('SELECT public.test_unsafe_wrapper()'),/review service/);
console.log('PASS: migration twice, anonymous denial, own-row access, immutable identity, derived verification, all three aggregate formats, minimum comparison group and threshold/date reveal locks.');
await db.close();
