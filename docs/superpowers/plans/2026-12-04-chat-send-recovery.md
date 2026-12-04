# Chat Send Recovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve patient message drafts when the chat cannot confirm a send.

**Architecture:** Keep the existing optimistic message while sending, but remove it and restore the draft on non-success. Disable text editing during the pending request and explain ambiguous outcomes accurately.

**Tech Stack:** Next.js client component, React state, TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-04-chat-send-recovery-design.md`

## Global Constraints

- Preserve public chat authentication and expired-session behavior.
- Never present an unconfirmed send as delivered.
- No API or database changes in this slice.

## Review Focus

- Non-2xx responses restore the draft and remove its temporary bubble.
- Network errors restore the draft and explain that delivery is uncertain.
- A 401 still clears the expired conversation credentials.
- Successful sends keep the current sync behavior.

### Task 1: Recover the draft after a failed send

**Files:**
- Modify: `src/features/assistant/components/chat-window.tsx`

- [x] Track the optimistic id and remove it on failure.
- [x] Restore the draft and disable edits while a send is in flight.
- [x] Use accurate error copy, run `pnpm typecheck` and `pnpm lint`, then commit as `fix: preserve chat drafts after send errors`.
