# Dr. Pill Handoff Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make handoff reasons visible in the Dr. Pill inbox list, with urgent visual treatment for possible emergencies.

**Architecture:** Reuse the existing clinic-scoped conversation query and reason labels. Carry the nullable handoff reason through the server-rendered first page and paginated server action into the shared inbox row component.

**Tech Stack:** Next.js App Router, React, TypeScript, Tailwind tokens, Supabase reads through existing server-side queries.

**Spec:** `docs/superpowers/specs/2026-12-04-dr-pill-handoff-polish-design.md`

## Global Constraints

- Keep tenant scope derived from the signed-in clinic membership.
- Do not add patient names, contact details, or message content to audit metadata.
- Do not change AI settings, handoff behavior, or live model configuration.
- Preserve inbox pagination and refresh merging.

## Review Focus

- Initial and paginated inbox rows must use the same reason labels and emergency styling.
- A row with no handoff reason must render without an empty chip.
- Resolved and ordinary conversations must retain their existing status display.
- No additional message or medical details should be exposed in list metadata.
- The shared item type must remain compatible with first-page refresh merging.

### Task 1: Carry handoff reasons into inbox rows

**Files:**
- Modify: `src/features/assistant/actions.ts`
- Modify: `src/app/(app)/dr-pill/page.tsx`
- Modify: `src/features/assistant/components/conversation-list.tsx`

**Interfaces:**
- Consume `ConversationRow.handoff_reason` and `REASON_LABEL` from `src/features/assistant/queries.ts`.
- Add nullable `handoffReason` and `handoffReasonLabel` to the inbox item shape used by both server paths and the list component.

- [x] Populate `handoffReason` for rows returned by `loadMoreConversationsAction`.
- [x] Populate `handoffReason` for the initial server-rendered page rows.
- [x] Render the reason label beside the existing status chip; use danger tone for `emergency` and neutral tone for other reasons.
- [x] Run `pnpm typecheck` and `pnpm lint`.
- [x] Review the diff for privacy and pagination regressions.
- [x] Commit as `feat: surface handoff reasons in inbox`.
