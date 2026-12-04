import { unstable_cache } from "next/cache";
import { z } from "zod";
import { minutesOfDay, todayIn, toMinutes, weekdayOf } from "@/lib/datetime";
import { createServiceClient } from "@/lib/supabase/service";
import { chatSlugSchema } from "./chat-service";

import { PUBLIC_CHAT_CACHE_TAG } from "./public-chat-cache-tag";

const missingClinic = new Error("Public chat profile not found");
const clinicSchema = z.object({
  id: z.string(),
  name: z.string(),
  timezone: z.string(),
  assistant_settings: z.object({ book_appointments: z.boolean().default(true) }),
});
const hoursSchema = z.array(
  z.object({ weekday: z.number(), opens_at: z.string(), closes_at: z.string() }),
);

const readProfile = unstable_cache(
  async (slug: string) => {
    const svc = createServiceClient();
    const { data, error } = await svc
      .from("clinics")
      .select("id, name, timezone, assistant_settings")
      .eq("chat_slug", slug)
      .maybeSingle();
    if (error) throw new Error("Could not read public chat profile");
    // Failed lookups are not persisted in the cache.
    if (!data) throw missingClinic;
    const clinic = clinicSchema.parse(data);
    const hours = await svc
      .from("clinic_hours")
      .select("weekday, opens_at, closes_at")
      .eq("clinic_id", clinic.id);
    if (hours.error) throw new Error("Could not read public chat hours");
    return {
      name: clinic.name,
      timezone: clinic.timezone,
      canBook: clinic.assistant_settings.book_appointments,
      hours: hoursSchema.parse(hours.data),
    };
  },
  ["public-chat-profile-v1"],
  { tags: [PUBLIC_CHAT_CACHE_TAG], revalidate: 60 },
);

export async function getPublicChatProfile(slug: string, now = new Date()) {
  if (!chatSlugSchema.safeParse(slug).success) return null;
  const profile = await readProfile(slug).catch((error: unknown) => {
    if (error === missingClinic) return null;
    throw error;
  });
  if (!profile) return null;

  const weekday = weekdayOf(todayIn(profile.timezone, now));
  const minute = minutesOfDay(now.toISOString(), profile.timezone);
  return {
    name: profile.name,
    canBook: profile.canBook,
    open: profile.hours.some(
      (row) =>
        row.weekday === weekday &&
        minute >= toMinutes(row.opens_at) &&
        minute < toMinutes(row.closes_at),
    ),
  };
}
