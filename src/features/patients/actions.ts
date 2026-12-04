"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logAudit } from "@/features/audit/log";
import { can } from "@/features/auth/permissions";
import { getWorkspace } from "@/features/auth/workspace";
import {
  patientFormSchema,
  prescriptionFormSchema,
  visitFormSchema,
} from "@/features/patients/schemas";
import { sanitizeSearch } from "@/features/patients/age";
import { echo, formString, validationFailed, type ActionState } from "@/lib/action-state";
import { createClient } from "@/lib/supabase/server";
import { parsePatientCsv, patientDedupKey } from "@/features/patients/import-csv";

const DENIED: ActionState = { message: "You do not have permission to do that." };
const PATIENT_KEYS = ["fullName", "birthdate", "sex", "phone", "email"] as const;
const DEDUP_PAGE_SIZE = 1000;
const DEDUP_MAX_PAGES = 50;
const DEDUP_FAILED = "We could not check for duplicates. Nothing was imported.";

export async function importPatientsCsvAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ws = await getWorkspace();
  if (!ws?.membership || !["owner", "receptionist"].includes(ws.membership.role)) return DENIED;
  const csv = formString(formData, "csv");
  let parsed;
  try { parsed = parsePatientCsv(csv); }
  catch (error) { return { message: error instanceof Error ? error.message : "Invalid CSV." }; }
  if (!parsed.rows.length) return { message: `No valid rows to import (${parsed.errors.length} have errors).` };
  const supabase = await createClient();
  const clinicId = ws.membership.clinic.id;
  // Skip repeats: the same name and phone twice in the file, or a patient the clinic already has.
  // Read the clinic's whole directory in pages (names are matched case-insensitively, so `.in()` cannot do it).
  const seen = new Set<string>();
  for (let page = 0; ; page++) {
    if (page >= DEDUP_MAX_PAGES) return { message: DEDUP_FAILED };
    const from = page * DEDUP_PAGE_SIZE;
    const { data: existing, error: existingError } = await supabase
      .from("patients")
      .select("full_name, phone")
      .eq("clinic_id", clinicId)
      .order("id")
      .range(from, from + DEDUP_PAGE_SIZE - 1);
    if (existingError || !existing) return { message: DEDUP_FAILED };
    for (const p of existing as { full_name: string; phone: string | null }[]) seen.add(patientDedupKey(p.full_name, p.phone));
    if (existing.length < DEDUP_PAGE_SIZE) break;
  }
  const fresh = parsed.rows.filter((row) => {
    const k = patientDedupKey(row.full_name, row.phone);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const duplicates = parsed.rows.length - fresh.length;
  if (!fresh.length) return { message: `Nothing to import: all ${duplicates} valid rows are already in your patient list.` };
  const { data, error } = await supabase.from("patients").insert(fresh.map((row) => ({ clinic_id: clinicId, ...row }))).select("id");
  if (error || !data) return { message: "We could not import the patients. No rows were confirmed." };
  await logAudit(supabase, clinicId, "patient.imported", "patient_import", null, { imported: data.length, rejected: parsed.errors.length, duplicates, total: parsed.total });
  revalidatePath("/patients");
  return { ok: true, message: `Imported ${data.length} patients; ${parsed.errors.length} rows with errors and ${duplicates} duplicates skipped.` };
}

function patientInput(formData: FormData) {
  return patientFormSchema.safeParse({
    fullName: formString(formData, "fullName"),
    birthdate: formString(formData, "birthdate"),
    sex: formString(formData, "sex"),
    phone: formString(formData, "phone"),
    email: formString(formData, "email"),
    consent: formData.get("consent") === "on",
  });
}

export async function createPatientAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const ws = await getWorkspace();
  if (!ws?.membership || !can(ws.membership.role, "appointments.book")) return DENIED;
  const parsed = patientInput(formData);
  if (!parsed.success) return validationFailed(parsed.error, formData, PATIENT_KEYS);

  const supabase = await createClient();
  const clinicId = ws.membership.clinic.id;
  const { data, error } = await supabase
    .from("patients")
    .insert({
      clinic_id: clinicId,
      full_name: parsed.data.fullName,
      birthdate: parsed.data.birthdate ?? null,
      sex: parsed.data.sex ?? null,
      phone: parsed.data.phone ?? null,
      email: parsed.data.email ?? null,
      consent_at: parsed.data.consent ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error || !data) {
    return {
      message: "We could not save the patient. Please try again.",
      values: echo(formData, PATIENT_KEYS),
    };
  }
  const id = String((data as { id: unknown }).id);
  await logAudit(supabase, clinicId, "patient.created", "patient", id);
  revalidatePath("/patients");
  redirect(`/patients/${id}`);
}

export async function updatePatientAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const ws = await getWorkspace();
  if (!ws?.membership || !can(ws.membership.role, "appointments.book")) return DENIED;
  const id = formString(formData, "patientId");
  if (!z.uuid().safeParse(id).success) return { message: "Invalid patient." };
  const parsed = patientInput(formData);
  if (!parsed.success) return validationFailed(parsed.error, formData, PATIENT_KEYS);

  const supabase = await createClient();
  const clinicId = ws.membership.clinic.id;
  // consent is only ever recorded or kept, never silently withdrawn here.
  const patch: Record<string, string | null> = {
    full_name: parsed.data.fullName,
    birthdate: parsed.data.birthdate ?? null,
    sex: parsed.data.sex ?? null,
    phone: parsed.data.phone ?? null,
    email: parsed.data.email ?? null,
  };
  if (parsed.data.consent) {
    const { data: existing } = await supabase
      .from("patients")
      .select("consent_at")
      .eq("id", id)
      .eq("clinic_id", clinicId)
      .maybeSingle();
    if (!(existing as { consent_at: string | null } | null)?.consent_at)
      patch.consent_at = new Date().toISOString();
  }
  const { data, error } = await supabase
    .from("patients")
    .update(patch)
    .eq("id", id)
    .eq("clinic_id", clinicId)
    .select("id");
  if (error || !data?.length)
    return { message: "We could not save your changes.", values: echo(formData, PATIENT_KEYS) };

  await logAudit(supabase, clinicId, "patient.updated", "patient", id);
  revalidatePath(`/patients/${id}`);
  revalidatePath("/patients");
  return { ok: true, message: "Saved." };
}

const VITAL_KEYS = ["bp_systolic", "bp_diastolic", "heart_rate", "weight_kg", "temp_c"] as const;

export async function addVisitAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ws = await getWorkspace();
  if (!ws?.membership || !can(ws.membership.role, "patients.records")) return DENIED;
  const parsed = visitFormSchema.safeParse({
    patientId: formString(formData, "patientId"),
    title: formString(formData, "title"),
    notes: formString(formData, "notes"),
    vitals: Object.fromEntries(VITAL_KEYS.map((k) => [k, formString(formData, k)])),
  });
  if (!parsed.success) {
    // Errors for nested vitals come back with a path like ["vitals", "heart_rate"]: key them by the last segment.
    const errors: Record<string, string[] | undefined> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[issue.path.length - 1] ?? "form");
      errors[key] = [...(errors[key] ?? []), issue.message];
    }
    return {
      message: "Please check the highlighted fields.",
      fieldErrors: errors,
      values: echo(formData, ["title", "notes", ...VITAL_KEYS]),
    };
  }

  const supabase = await createClient();
  const clinicId = ws.membership.clinic.id;
  const vitals = Object.fromEntries(
    Object.entries(parsed.data.vitals).filter(([, v]) => v !== undefined),
  );
  const [doctor] = ((
    await supabase
      .from("doctors")
      .select("id")
      .eq("clinic_id", clinicId)
      .eq("membership_id", ws.membership.id)
  ).data ?? []) as { id: string }[];
  const { data, error } = await supabase
    .from("visits")
    .insert({
      clinic_id: clinicId,
      patient_id: parsed.data.patientId,
      doctor_id: doctor?.id ?? null,
      title: parsed.data.title ?? null,
      notes: parsed.data.notes ?? null,
      vitals,
    })
    .select("id");
  if (error || !data?.length)
    return {
      message: "We could not save the visit.",
      values: echo(formData, ["title", "notes", ...VITAL_KEYS]),
    };

  await logAudit(
    supabase,
    clinicId,
    "visit.created",
    "visit",
    String((data[0] as { id: unknown }).id),
  );
  revalidatePath(`/patients/${parsed.data.patientId}`);
  return { ok: true, message: "Visit saved." };
}

export async function addPrescriptionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const ws = await getWorkspace();
  if (!ws?.membership || !can(ws.membership.role, "patients.records")) return DENIED;
  const parsed = prescriptionFormSchema.safeParse({
    patientId: formString(formData, "patientId"),
    medication: formString(formData, "medication"),
    dosage: formString(formData, "dosage"),
  });
  if (!parsed.success) return validationFailed(parsed.error, formData, ["medication", "dosage"]);

  const supabase = await createClient();
  const clinicId = ws.membership.clinic.id;
  const { data, error } = await supabase
    .from("prescriptions")
    .insert({
      clinic_id: clinicId,
      patient_id: parsed.data.patientId,
      medication: parsed.data.medication,
      dosage: parsed.data.dosage ?? null,
    })
    .select("id");
  if (error || !data?.length)
    return {
      message: "We could not save the medication.",
      values: echo(formData, ["medication", "dosage"]),
    };

  await logAudit(
    supabase,
    clinicId,
    "prescription.created",
    "prescription",
    String((data[0] as { id: unknown }).id),
  );
  revalidatePath(`/patients/${parsed.data.patientId}`);
  return { ok: true, message: "Medication added." };
}

export async function stopPrescriptionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const ws = await getWorkspace();
  if (!ws?.membership || !can(ws.membership.role, "patients.records")) return DENIED;
  const id = formString(formData, "prescriptionId");
  const patientId = formString(formData, "patientId");
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(patientId).success) return { message: "Invalid medication." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("prescriptions")
    .update({ active: false })
    .eq("id", id)
    .eq("patient_id", patientId)
    .eq("clinic_id", ws.membership.clinic.id)
    .select("id");
  if (error || !data?.length) return { message: "We could not update that medication." };
  revalidatePath(`/patients/${patientId}`);
  return { ok: true };
}

/** For the New appointment and waitlist patient pickers. */
export async function searchPatientsAction(
  query: string,
): Promise<{ id: string; name: string; number: number }[]> {
  const ws = await getWorkspace();
  if (!ws?.membership || !can(ws.membership.role, "patients.directory")) return [];
  const q = sanitizeSearch(query);
  if (q.length < 2) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("patients")
    .select("id, full_name, patient_number")
    .eq("clinic_id", ws.membership.clinic.id)
    .or(`full_name.ilike.%${q}%,phone.ilike.%${q}%`)
    .order("full_name", { ascending: true })
    .limit(8);
  return ((data ?? []) as { id: string; full_name: string; patient_number: number }[]).map((r) => ({
    id: r.id,
    name: r.full_name,
    number: r.patient_number,
  }));
}
