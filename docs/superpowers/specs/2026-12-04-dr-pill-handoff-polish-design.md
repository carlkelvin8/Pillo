# Dr. Pill handoff polish design

## Intent

Help clinic staff triage Dr. Pill conversations quickly, especially conversations handed off for a possible emergency. Staff currently see the handoff reason on the selected conversation, while the inbox list shows only the generic status. Showing the reason in the list makes urgent context visible before opening a chat.

## Goals

- Show the existing handoff reason on every inbox row, including rows loaded later.
- Give possible emergency handoffs a clear danger treatment while keeping other reasons visually quiet.
- Keep the inbox tenant-scoped and avoid adding patient message or medical details to list metadata.

## Non-goals

- Do not change the model, emergency classifier, handoff policy, or status transitions in this slice.
- Do not add push/email/SMS delivery or change database schema.
- Do not enable live AI or send clinic data to a model.

## Constraints

- Reuse `ConversationRow.handoff_reason` and `REASON_LABEL`.
- Preserve the existing page refresh and pagination behavior.
- Keep the existing `Needs a human` status chip; the reason chip adds context rather than replacing status.

## Approaches

1. **Reason chip on every inbox row (chosen):** pass the existing reason through the initial and paginated data paths, then show a danger chip for `emergency` and a neutral chip for other handoffs. This is small, consistent, and does not require schema work.
2. **Separate emergency queue:** add a priority filter and a new query path. This gives stronger triage but expands navigation and pagination behavior for one reason type.
3. **Keep reason only in the conversation detail:** no additional work, but staff must open each conversation to discover why it needs attention.

## Design

Add nullable `handoffReason` and `handoffReasonLabel` fields to inbox list items. Populate them from the clinic-scoped conversation query both on the first page and on subsequent pages. Render the mapped reason label next to the status chip; use danger styling for possible emergencies. Preserve sorting and all conversation actions.

## Builder calls

- Keep current ordering by most recent message; priority sorting needs a separate product decision and query design.
- Do not expose handoff summaries or message contents in list metadata; the existing preview remains unchanged.
