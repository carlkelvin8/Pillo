import { z } from "zod";

export const TONES = ["warm", "professional", "playful"] as const;
export type Tone = (typeof TONES)[number];
export const TONE_LABELS: Record<Tone, string> = {
  warm: "Warm",
  professional: "Professional",
  playful: "Playful",
};

const clinicFaqSchema = z.object({
  question: z.string().trim().min(4).max(180),
  answer: z.string().trim().min(2).max(500),
});

/** Dr. Pill switches, stored in clinics.assistant_settings. Missing keys fall back to defaults. */
export const assistantSettingsSchema = z.object({
  answer_questions: z.boolean().default(true),
  book_appointments: z.boolean().default(true),
  send_reminders: z.boolean().default(true),
  share_payment_links: z.boolean().default(true),
  tone: z.enum(TONES).default("warm"),
  faqs: z.array(clinicFaqSchema).max(20).default([]),
});
export type AssistantSettings = z.infer<typeof assistantSettingsSchema>;

/** Converts the shared settings form's repeated fields into the validated settings input shape. */
export function readAssistantSettingsForm(formData: FormData) {
  const questions = formData.getAll("faqQuestion");
  const answers = formData.getAll("faqAnswer");
  const faqs = Array.from({ length: Math.max(questions.length, answers.length) }, (_, index) => {
    const question = questions[index];
    const answer = answers[index];
    return {
      question: typeof question === "string" ? question : "",
      answer: typeof answer === "string" ? answer : "",
    };
  }).filter((faq) => faq.question.trim() || faq.answer.trim());

  const tone = formData.get("tone");
  return {
    answer_questions: formData.get("answer_questions") === "on",
    book_appointments: formData.get("book_appointments") === "on",
    send_reminders: formData.get("send_reminders") === "on",
    share_payment_links: formData.get("share_payment_links") === "on",
    tone: typeof tone === "string" ? tone : "",
    faqs,
  };
}

export const ASSISTANT_TOGGLES = [
  {
    key: "answer_questions",
    title: "Answer patient questions",
    hint: "Hours, services and directions",
  },
  { key: "book_appointments", title: "Book appointments", hint: "From your open slots" },
  { key: "send_reminders", title: "Send reminders", hint: "24 hours before each visit" },
  { key: "share_payment_links", title: "Share payment links", hint: "You approve each one" },
] as const satisfies readonly { key: keyof AssistantSettings; title: string; hint: string }[];
