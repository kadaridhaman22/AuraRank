# AuraRank — Architecture & Product Decisions

## 1. Locked Product Decisions
- **App & Repo Name:** `AuraRank` (`aurarank`)
- **Platform Strategy:** Android Alpha first via **React Native + Expo (Expo Router)**, built iOS-ready from Day 1 (no separate Next.js web app in MVP).
- **Art Direction:** Manhwa-inspired dark high-contrast ("System / Hunter") RPG UI inside an original universe.
- **Character Pipeline:** 3 original starter characters × 3 evolution stages = 9 transparent WebPs bundled locally (`apps/mobile/assets/characters/`) for offline speed and 0 MB Supabase egress. Remote `remote_asset_url` is reserved for V1.5+ expansion packs.
- **Workout Modes:** Pre-built beginner Gym & Home plans + custom templates + blank workout logging, all stored in PostgreSQL (`workout_templates`) and supporting bodyweight (`weight_kg = 0`) and time-based (`duration_seconds`) sets.

## 2. Core System Boundaries
1. **Offline-First Gym Logging:** Active workout sessions live on-device (MMKV / SQLite). Network drops in basement gyms must never block logging sets or rest timers.
2. **Server-Authoritative Progression:** `packages/core` holds shared Zod schemas and *read-only* XP curve previews for UI display. All real XP, level-ups, quest progress, and character evolutions execute inside atomic `SECURITY DEFINER` PostgreSQL RPCs (`supabase/migrations/`).
3. **Zero Direct Client Writes to Progression:** `profiles` progression fields, `workouts`, `workout_sets`, `user_characters`, `xp_transactions`, and `user_quests` are read-only via RLS for `authenticated` users; mutations occur only through validated RPCs with `idempotency_key` enforcement.

## 3. Team Roles
- **Founder:** Product decisions, gym dogfooding on Android, Git ownership, `packages/core` unit tests & SQL review.
- **ChatGPT (Lead Builder):** `apps/mobile` Expo UI screens, logger/timer UX, Zustand/MMKV client state, `packages/core` schemas.
- **Gemini (Architect & Reviewer):** PostgreSQL schema, RLS, `complete_workout` RPC & anti-cheat logic, PR code reviews, security/SQL testing.
