# Chat send recovery design

## Intent

Keep a patient's draft available when the public chat cannot confirm that a message was sent. The current client clears the composer immediately, but leaves an optimistic bubble on failed HTTP responses and network errors.

## Approaches

1. **Restore draft and remove the optimistic bubble on failure (chosen):** preserve the message text, remove its temporary sent-looking bubble, and show an error that reflects uncertainty. This prevents lost drafts and avoids presenting an unconfirmed message as delivered.
2. **Keep the optimistic bubble and clear the composer:** current behavior; risks confusing patients and losing the ability to edit or retry.
3. **Add server-side message idempotency:** strongest protection against duplicates after an ambiguous network failure, but requires database and API protocol changes; handle as a separate reliability project.

## Design

Track the temporary message id created for each send. On failure, remove that bubble and restore the text to the composer. Disable editing while a send is pending so recovery cannot overwrite newer text. Use separate copy for expired sessions and uncertain network/server outcomes. On success, continue to rely on the persisted message sync.

## Constraints

- Do not change the public chat API or database schema in this slice.
- Preserve 401 session reset behavior.
- Do not claim a failed or uncertain message was delivered.
