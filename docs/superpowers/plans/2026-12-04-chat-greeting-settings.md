# Public Chat Greeting Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the patient-facing after-hours greeting consistent with clinic booking settings.

**Architecture:** Pass the existing `book_appointments` setting from the public server page to the chat client component and select accurate after-hours copy there.

**Tech Stack:** Next.js App Router, React, TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-04-chat-greeting-settings-design.md`

## Global Constraints

- Preserve the public chat slug privacy behavior.
- Do not claim the clinic staff is available after hours.
- Keep existing callers working with the default booking-enabled behavior.

## Review Focus

- Closed clinic with booking enabled retains the booking guidance.
- Closed clinic with booking disabled does not promise booking.
- Open clinic greeting remains unchanged.

### Task 1: Match greeting copy to clinic settings

**Files:**
- Modify: `src/app/chat/[slug]/page.tsx`
- Modify: `src/features/assistant/components/chat-window.tsx`

- [x] Pass `clinic.settings.book_appointments` from the server page.
- [x] Select accurate after-hours copy from the new optional `canBook` prop.
- [x] Run `pnpm typecheck` and `pnpm lint`, review and commit as `fix: match chat greeting to clinic booking settings`.
