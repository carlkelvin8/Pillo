-- Existing overlapping appointments must be resolved before applying this constraint.
alter table public.appointments
  add constraint appointments_no_patient_overlap exclude using gist (
    patient_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status in ('scheduled', 'confirmed', 'completed'));
