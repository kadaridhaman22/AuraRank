# Dhaman - AuraRank Project Handoff

Prepared 6 December 2026. This file is a portable context brief for a new ChatGPT account or another AI assistant. Upload this document there and ask the assistant to use it as project context.

## Person and account context

- The GitHub account associated with this project remote is **kadaridhaman22**: [github.com/kadaridhaman22](https://github.com/kadaridhaman22).
- The Git remote is [github.com/kadaridhaman22/AuraRank](https://github.com/kadaridhaman22/AuraRank).
- A test fixture uses the in-app username `dhaman22`; treat that as an app handle, not verified legal name or personal biography.
- The user says they are Dhaman. No resume, education, work history, contact details, or personal bio was found in the project workspace. Do not invent these details. Ask Dhaman to provide a resume or the missing information if needed.
- This handoff transfers project context only. Chat history, account data, credentials, and memories do not automatically move to a new ChatGPT account. The user should upload this file in the new account.

## Project at a glance

**AuraRank** (repository/app slug: `aurarank`) is a manhwa-inspired fitness RPG. The current plan is Android Alpha first, using React Native and Expo, with iOS compatibility in mind. Players log workouts, complete quests, earn account and character XP, evolve characters, and track strength rank.

The visual direction is a dark, high-contrast "System / Hunter" RPG interface in an original setting. Character artwork is bundled locally for fast/offline loading; remote expansion assets are a later possibility.

## Repository and current Git state

- Repository: `https://github.com/kadaridhaman22/AuraRank`
- Current local branch: `codex/character-system-expansion`
- Latest commit observed: `accd18c` - `feat: complete AuraRank foundation and workout engine (Milestone 0-1)`
- At inspection, `origin/main`, local `main`, and the current branch all pointed to that commit.
- There are substantial uncommitted local changes in the working tree (34 tracked files modified, plus new files/assets). These include auth and profile updates, expanded characters, workout timing and persistence, custom workout support, strength ranking, sharing/story cards, database migrations, and tests. They are present in this checkout but are not included in the commit above. Check `git status` before switching branches, resetting, or assuming GitHub contains them.

## Technology and layout

- **Mobile app:** Expo SDK 58, React Native 0.88, TypeScript, Expo Router.
- **Shared core:** `packages/core/` contains Zod schemas, workout/session logic, progression previews, character catalog, ranking, sharing, and auth coordination.
- **Backend:** Supabase Auth and PostgreSQL, with SQL migrations, row-level security, seed data, and RPC functions in `supabase/`.
- **Workspace:** pnpm monorepo; Node.js 20 or newer.
- Important docs: `README.md`, `docs/architecture.md`, and `docs/backend-api-contract.md`.

Top-level areas:

- `apps/mobile/` - Expo application and screens.
- `packages/core/` - platform-independent domain logic and schemas.
- `supabase/migrations/` - database schema, security policies, and atomic server functions.
- `supabase/tests/` - SQL security/progression tests.
- `docs/` - architecture and API contract.

## Product and engineering principles

1. Workout logging should work offline; an unreliable gym connection should not block recording sets or using rest timers.
2. PostgreSQL is authoritative for XP, levels, quest progress, achievements, workout completion, and character evolution. Client-side progression calculations are previews only.
3. Progression data is not directly written by the mobile client. Validated, atomic Supabase RPCs enforce the changes, with idempotency keys for operations such as workout completion.
4. Workout support includes beginner gym/home plans, custom templates, blank logging, bodyweight sets, and timed sets.
5. The database/API contract is in `docs/backend-api-contract.md`; read it before changing RPC calls or progression writes.

## Current work in progress (from the local checkout)

The uncommitted delta appears to expand or finish several project areas:

- Account sign-in/up and account recovery/linking flows.
- Character catalog/artwork and character evolution UI.
- Workout session ownership, pause/resume timing, and persistence.
- Custom workout template flows and API support.
- Strength ranking screen and ranking persistence.
- Shareable workout/story cards.
- Profile, onboarding, home, and quest screen refinements.
- Supabase migrations/seeds/security test updates and new core tests.

This is a file/status-based summary, not a claim that these changes have been reviewed, tested, committed, or deployed. Review the source and run the repository's checks before release.

## Local setup (from the repository root)

1. Install Node.js 20+ and pnpm.
2. Run `pnpm install`.
3. Copy `apps/mobile/.env.example` to the appropriate local environment file and set the Supabase project URL and public anon key. Never put service-role keys or passwords in the mobile app or this handoff.
4. Configure Supabase Auth providers/redirect URLs as required by the selected sign-in methods.
5. Apply migrations in order and seed a development database where appropriate.
6. Run the mobile app with `pnpm mobile` (or `pnpm android` for the Android target).
7. Available root scripts include `pnpm typecheck` and `pnpm test`.

The actual Supabase project credentials and deployment state are intentionally not included here.

## Useful guidance for the next AI assistant

- Begin by inspecting `git status`, the current branch, and recent commits. Preserve uncommitted work.
- Read `docs/architecture.md`, `docs/backend-api-contract.md`, and `apps/mobile/AGENTS.md` before making code changes.
- Follow the Expo/version-specific project guidance in `apps/mobile/AGENTS.md`; consult the matching Expo documentation when modifying Expo APIs.
- Keep server-authoritative progression and RLS boundaries intact. Do not add direct client writes to progression tables.
- Ask Dhaman before destructive Git operations or replacing local work.
- Do not assume the uncommitted work is already pushed to GitHub.
- Dhaman's resume and personal background are not in this handoff; ask for the resume file if the task needs it.

## Starter prompt to paste in the new account

I am Dhaman. Please read the attached AuraRank handoff and use it as context for helping me with my project. Preserve existing work and check the repository's current Git status before editing. The local checkout may contain uncommitted changes that are not on GitHub. Follow the architecture and Supabase security rules in the handoff and repository docs. My resume/personal background was not included, so ask me for it if you need those details. First, summarize what you understand and tell me what information or files you need next.
