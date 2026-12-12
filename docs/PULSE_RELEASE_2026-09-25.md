# Pulse participation release — 25 September 2026

## Status
Stage 1 was applied by the project owner in Supabase SQL Editor and reported successful. Public API checks then confirmed pulse_vote_counts and pulse_question_results respond for statement, choice and ranked questions (45 active questions). Stage 2 remains unapplied. The website release remains local. No real accounts or votes were created during tests.

## Changes
Question-led homepage, direct answer entry, working search and filters, pagination, mobile navigation, tab-local answer drafts, accessible ranking and authentication, clearer aggregate results, sample sizes, reveal locks, retry states, sharing and next-question actions. Mock identity verification is replaced with an honest unavailable notice.

## Required rollout order
1. Open the correct Pulse project in Supabase SQL Editor. Back up schema/policy definitions and review the SQL against the live schema. Tests use a representative schema, not a production clone.
2. Apply supabase/2026-09-25_01_aggregate_api.sql as database administrator. It installs aggregate RPCs, explicit grants and identity integrity guards. It preserves legacy raw-vote access temporarily and does not certify historical beta identities.
3. Check pulse_question_results for a known question and pulse_vote_counts through the public client. Check date/threshold locks and normal member voting/profile creation with a designated test account.
4. Publish the web release through the existing Netlify pipeline, preserving configured Supabase environment variables. Verify the public domain, email confirmation, sign-in, voting and results. Supabase Auth redirect allowlists must permit intended question-return URLs; these settings have not been inspected.
5. Update supported native clients to use aggregate RPCs. The current native app calculates results from raw votes. Confirm compatible versions are deployed or explicitly retire/block incompatible builds before the next step.
6. Apply supabase/2026-09-25_02_vote_privacy_cutover.sql. It replaces existing vote policies with own-row SELECT/INSERT, revokes guest access and removes client UPDATE/DELETE. Review integrations and policies first.
7. Verify anonymous raw reads fail, members see only their own rows, aggregates work and client-supplied verification values cannot qualify votes as reviewed.

Stage 1 alone does not close raw-vote exposure. Stage 2 is required. Avoid reversing the privacy restriction to support outdated clients.

## October 30 Supabase change
The migrations contain explicit grants. The announced default-grant change leaves existing grants intact and does not fix existing exposure. Do not apply broad example grants to votes; its access is intentionally limited.

## Validation
- npm test: portable PostgreSQL tests covering repeat migrations, permissions, identity guards, all aggregate formats and reveal locks.
- npm run test:browser with Vite running: deterministic intercepted fixtures for mobile layouts, drafts, filters, pagination, ranking, keyboard focus and results/error states. No production writes.
- npm run build: passes; main bundle remains above Vite's 500 kB warning threshold. Admin spreadsheet code is separately loaded.
- git diff --check: whitespace validation.

## Remaining limitations
No database-admin connection is configured. Live schema, production auth redirects, native compatibility and SQL rollout remain unverified. Share metadata is generic. Drafts remain in the same browser tab and do not synchronize across devices.
