create function public.accept_slot_offer(p_token_hash text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  o public.slot_offers%rowtype;
  appointment uuid;
begin
  select * into o from public.slot_offers where token_hash = p_token_hash;
  if not found then return 'closed'; end if;

  -- Serialize offers for the same slot before locking any of their rows.
  perform pg_advisory_xact_lock(hashtextextended(o.doctor_id::text, 0));
  select * into o from public.slot_offers where token_hash = p_token_hash for update;
  if not found or o.status <> 'sent' or o.expires_at is null
     or o.expires_at <= clock_timestamp() or o.starts_at <= clock_timestamp() then
    return 'closed';
  end if;

  if o.waitlist_entry_id is not null then
    update public.waitlist_entries set status = 'booked'
      where id = o.waitlist_entry_id and clinic_id = o.clinic_id
        and patient_id = o.patient_id and status = 'waiting' and outreach_ok;
    if not found then return 'closed'; end if;
  end if;

  insert into public.appointments
    (clinic_id, branch_id, patient_id, doctor_id, starts_at, ends_at, reason, status, source, send_reminder)
    values (o.clinic_id, o.branch_id, o.patient_id, o.doctor_id, o.starts_at, o.ends_at,
            'Offered slot (Chair-Filler)', 'scheduled', 'ai', false)
    returning id into appointment;

  update public.slot_offers set status = 'accepted', filled_appointment_id = appointment
    where id = o.id;
  update public.slot_offers set status = 'expired'
    where clinic_id = o.clinic_id and doctor_id = o.doctor_id and starts_at = o.starts_at
      and status in ('proposed', 'sent');

  insert into public.audit_log (clinic_id, actor_type, action, entity, entity_id, meta)
    values (o.clinic_id, 'ai', 'appointment.created', 'appointment', appointment, '{"via":"chair_filler"}');
  insert into public.agent_actions (clinic_id, kind, status, autonomy, payload, outcome)
    values (o.clinic_id, 'chair_filler', 'executed', 'approve',
            jsonb_build_object('offer_id', o.id, 'appointment_id', appointment), 'Filled an open slot');
  return 'accepted';
exception when exclusion_violation then
  return 'taken';
end;
$$;

revoke execute on function public.accept_slot_offer(text) from public, anon, authenticated;
grant execute on function public.accept_slot_offer(text) to service_role;

grant select, update on public.slot_offers, public.waitlist_entries to service_role;
grant insert on public.agent_actions to service_role;
