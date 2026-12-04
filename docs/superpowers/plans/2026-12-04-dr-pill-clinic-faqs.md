# Dr. Pill Clinic FAQs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let clinics configure short, confirmed FAQs that Dr. Pill can use through its existing clinic-info tool.

**Architecture:** Store FAQs in the existing `assistant_settings` JSON field, validate them in the shared settings schema, edit them in the existing authorized settings form, and return them with clinic information. No database migration is needed.

**Tech Stack:** Next.js App Router, React, TypeScript, Zod, Supabase JSON settings.

**Spec:** `docs/superpowers/specs/2026-12-04-dr-pill-clinic-faqs-design.md`

## Global Constraints

- Preserve existing clinic-level authorization and tenant scope.
- Do not send real patient data to the model or enable live model calls.
- Never allow FAQ content to override the medical handoff rule.
- Existing clinics without FAQ data must parse with an empty list.

## Review Focus

- Existing stored settings without `faqs` must continue to parse.
- Empty FAQ rows must not be saved as answers.
- A partially completed pair must return a validation error.
- Attempts to submit more than 20 FAQ pairs must fail validation.
- FAQ content must only enter the model through the existing clinic info tool when question answering is enabled.

### Task 1: Persist bounded FAQ entries in Dr. Pill settings

**Files:**
- Modify: `src/features/assistant/settings.ts`
- Modify: `src/features/assistant/actions.ts`
- Modify: `src/features/assistant/assistant-settings-form.tsx`
- Modify: `src/features/clinic/actions.ts`

**Interfaces:**
- Extend `AssistantSettings` with `faqs: { question: string; answer: string }[]`.
- The settings form submits repeated `faqQuestion` and `faqAnswer` fields; both the settings action and the onboarding action validate and save them with other settings.

- [x] Add the FAQ schema limits and empty-list default.
- [x] Add an accessible repeatable FAQ editor with add/remove controls and a clinic-info-only note.
- [x] Parse repeated fields, validate paired entries, and save via the existing authorized clinic update.

### Task 2: Supply FAQs to the agent within existing policy

**Files:**
- Modify: `src/features/assistant/agent/tools.ts`
- Modify: `src/features/assistant/agent/prompt.ts`

**Interfaces:**
- Read validated FAQ entries from `store.clinic.settings.faqs` in `get_clinic_info`.
- Keep the current `request_human` path and medical rule unchanged.

- [x] Describe the FAQ data in the clinic-info tool and include it in its result.
- [x] Add prompt guidance that limits answers to supplied operational facts and preserves medical handoff.

### Task 3: Verify and commit

- [x] Run `pnpm typecheck` and `pnpm lint`.
- [x] Review the diff for authorization, data size, and medical-policy regressions.
- [x] Commit as `feat: add clinic FAQs for Dr. Pill`.
