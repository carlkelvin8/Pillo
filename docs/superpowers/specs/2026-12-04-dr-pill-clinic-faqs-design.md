# Dr. Pill clinic FAQs design

## Intent

Let clinic staff provide confirmed operational answers so Dr. Pill can answer common clinic-specific questions without guessing. This covers information such as accepted payment methods, preparation logistics, cancellation policy, and insurance acceptance when the clinic has confirmed it.

## Goals

- Let staff add, edit, and remove up to 20 question-and-answer pairs in Dr. Pill settings.
- Include those answers in the existing clinic info tool response.
- Keep answers bounded to clinic-provided facts and preserve the existing medical handoff rule.
- Avoid database schema changes by storing the FAQ list in the existing `assistant_settings` JSON value.

## Non-goals

- Do not add patient-specific clinical advice, diagnosis, medication, or treatment guidance.
- Do not enable live AI or alter provider configuration.
- Do not add a public FAQ page or external knowledge-base service.

## Constraints

- Each question is 4–180 characters; each answer is 2–500 characters; maximum 20 pairs.
- Empty list is the default for existing clinics.
- Only clinic staff with the existing settings capability can edit FAQ content.
- The agent must continue to hand off medical questions even if staff add an inappropriate medical FAQ.

## Approaches

1. **Store a bounded FAQ array in `assistant_settings` (chosen):** no migration, existing settings authorization and write path, and the clinic facts are already supplied through `get_clinic_info`.
2. **New FAQ table and editor:** supports larger content, search, and provenance but adds schema, RLS, migration, and query work that is unnecessary for a small FAQ list.
3. **Hard-code broad generic clinic answers:** quick, but risks inventing policies and cannot reflect individual clinics.

## Design

Extend the Zod settings schema with a defaulted FAQ array. Add repeatable question and answer fields to the existing settings form and parse them through the same authorized update action. Include the validated FAQ list in `get_clinic_info`, and tell the model to use it only as bounded operational information. Keep the existing medical-safety rule authoritative.

## Builder calls

- FAQ edits are saved together with the current Dr. Pill settings form.
- Do not add a separate source or editor workflow until clinics need FAQ history or substantially more content.
