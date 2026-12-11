# AuraRank UI Audit

Audit target: `codex/character-system-expansion` at `f115d7a5355aab98306b44cbf09169652586e4fb`.

Implementation branch: `ui/visual-system-refresh`.

## Product direction

Keep the dark, original Hunter/System RPG identity. Use a restrained crimson primary accent, cyan/amber/emerald only for meaningful secondary states, strong hierarchy, consistent surfaces, and character artwork as a product-level visual asset. Preserve existing navigation, workout behavior, progression rules, authentication flows, Supabase contracts, and story-card export behavior.

## Screen-by-screen audit

| Area | Current implementation | UI finding / direction |
| --- | --- | --- |
| Authentication | Poster-wall backdrop, phone/email OTP and password flows, Google sign-in | Strong concept, but its cobalt/blue palette diverged from the crimson in-app theme. Align the backdrop and form palette with shared tokens. |
| Onboarding | Single-page profile setup, goal/environment/experience chips, starter selection and rank preview | Functional but dense. A future pass should group it into clear steps and keep validation adjacent to fields. |
| Home | Hunter status, account stats, strength calibration, workout CTA and daily quests | Repeated card stack and no prominent character art. Make the matched hero the first visual anchor while keeping account progression and workout actions visible. |
| Workout hub | Active-session recovery banner, blank/custom workout actions, template filters, routine list and recent history | Feature-rich but vertically dense. Keep the primary start actions and active-session recovery visually dominant; separate history from template discovery. |
| Active workout | Dedicated timer/control header, rest timer, exercise blocks, editable set rows and sync recovery | This is the highest-frequency interaction screen. Prioritize large touch targets, readable set rows and persistent timer/status visibility. Avoid changing workout state logic during a visual pass. |
| Custom workout | Routine metadata form, exercise picker, exercise list, save/start actions | Builder can become long. Improve section grouping and selection feedback without changing create/update RPC contracts. |
| Characters | Server-backed roster, equip/train/evolve actions, stage previews and character artwork | Ten catalog entries exist. The local asset registry currently has 22 ready stage assets out of 30 slots: seven characters have all three stages; Mira has only Stage 1; Elara and Talia have no local stage art. Keep placeholders intentional and visibly labelled until approved art exists. |
| Quests | Daily/weekly quest progress and claimable achievements | Data hierarchy is clear, but long lists rely on repeated cards. Add stronger section grouping and compact reward metadata in a later pass. |
| Strength ranking | Biometrics, split schedule, lift PRs, live rank and hero comparison | Powerful but information-dense. Needs a staged form and a clearer persistent result summary; preserve calculations and persistence. |
| Profile | Hunter identity, linked account management, training settings and sign-out | Account and training controls are mixed in one long screen. Group security/account links separately from training preferences. |
| Workout summary/detail | Verified XP result, account/character progression, PRs, workout set detail and XP ledger | Functional and consistent with the component library. Reserve stronger visual emphasis for XP/result and keep detailed ledger secondary. |
| Story sharing | Dedicated 9:16 poster preview, theme selection and native share/export | Distinct output surface by design. Preserve poster composition and capture behavior while maintaining shared brand colors. |
| Navigation | Five JavaScript tabs (Home, Workout, Characters, Quests, Profile) | Existing route model is appropriate. Improve tab spacing, typography and platform-safe sizing without replacing the navigator. |

## Shared component findings

- `ScreenContainer` is the common scroll/safe-area wrapper. Standardize scroll indicator behavior.
- `SystemCard` currently applies bright full borders and glow to accented cards. Prefer quiet surface borders with a restrained accent rail/corner treatment.
- `SystemButton` is the shared action primitive. Keep minimum touch height at or above 48 dp.
- `SystemBadge` and `SystemProgressBar` carry most system metadata; use tabular/monospace numerals for XP, timers and rank labels.
- `SpaceMono` is bundled and loaded by the root layout, but was not being used by shared UI components. Use it selectively for technical metadata, not body copy.
- Authentication had a second, blue-heavy palette rather than the shared app tokens.

## First implementation slice

Implemented on `ui/visual-system-refresh`:

1. Added a local character portrait and hero identity block to the Home dashboard using the existing strength-match result and existing static asset registry.
2. Reduced the visual weight of accented card borders and moved emphasis to a slim accent rail and corner details.
3. Refined the five-tab navigation's label sizing, spacing and elevation while retaining the existing Expo Router JavaScript tabs.
4. Re-aligned the authentication backdrop and form palette with the shared dark/crimson system.
5. Applied the bundled Space Mono font to badge metadata and XP values.
6. Standardized scroll indicator visibility and raised shared button minimum height to 50 dp.

## Validation and remaining work

- Repository source was inspected on the implementation base branch before edits.
- No Expo app runtime, Android emulator, iOS simulator, or local Node/pnpm environment is available through the GitHub-only editing session. Typecheck, lint, Expo Doctor, screenshot review and device safe-area validation remain to be run locally.
- The UI pass has not changed Supabase migrations, RPCs, authentication business logic, workout session state, XP calculations or database permissions.
- The local working tree described in the handoff may contain unpushed changes. GitHub-only edits cannot inspect or preserve files that exist solely in that local checkout; do not overwrite or reset the local working tree when syncing this branch.
- Before merge, verify narrow Android layouts, large font scaling, keyboard-open auth/onboarding/profile forms, reduced-motion settings, and both gesture and three-button Android navigation.
