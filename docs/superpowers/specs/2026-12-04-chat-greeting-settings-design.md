# Public chat greeting settings design

## Intent

Make the public chat greeting match each clinic's actual Dr. Pill settings. The current after-hours greeting says the assistant can still help with booking even when the clinic has disabled bookings.

## Approaches

1. **Pass the booking setting to the chat component (chosen):** use the clinic setting already loaded by the public server page to choose accurate after-hours copy. No database or model change.
2. **Remove all after-hours booking copy:** avoids a mismatch but hides a supported workflow when booking is enabled.

## Design

Add an optional `canBook` prop to `ChatWindow`, defaulting to the current behavior for existing callers. The public server page passes `clinic.settings.book_appointments`. When the clinic is closed and booking is enabled, retain the booking message; when disabled, explain that the patient can leave a message for the team.

## Constraints

- Keep the public page's existing slug privacy behavior.
- Do not claim staff are available after hours.
- Do not change chat availability or agent permissions.
