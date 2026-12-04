"use client";

import { useActionState, useState } from "react";
import { FormMessage } from "@/components/ui/form-message";
import { Switch } from "@/components/ui/switch";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";
import { ASSISTANT_TOGGLES, TONES, TONE_LABELS, type AssistantSettings } from "./settings";

type Props = {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  initial: AssistantSettings;
  submitLabel: string;
  /** Rendered before the submit button, e.g. a Back link. */
  secondary?: React.ReactNode;
};

/** What Dr. Pill helps with, its tone, and clinic FAQs. Used in onboarding and settings. */
export function AssistantSettingsForm({ action, initial, submitLabel, secondary }: Props) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, {});
  const [faqs, setFaqs] = useState(initial.faqs);
  return (
    <form action={formAction} className="flex flex-col gap-7">
      <FormMessage state={state} />
      <section aria-label="What Dr. Pill helps with" className="flex flex-col gap-3">
        {ASSISTANT_TOGGLES.map(({ key, title, hint }) => {
          const id = `toggle-${key}`;
          return (
            <div
              key={key}
              className="rounded-card border-line bg-surface flex items-center justify-between gap-4 border p-5"
            >
              <label
                htmlFor={id}
                className="flex min-h-11 flex-1 cursor-pointer flex-col justify-center"
              >
                <span className="font-semibold">{title}</span>
                <span className="text-muted text-sm">{hint}</span>
              </label>
              <Switch id={id} name={key} defaultChecked={initial[key]} />
            </div>
          );
        })}
      </section>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-sm font-semibold">Tone</legend>
        <div className="flex flex-wrap gap-2">
          {TONES.map((tone) => (
            <label key={tone} className="relative">
              <input
                type="radio"
                name="tone"
                value={tone}
                defaultChecked={initial.tone === tone}
                className="peer absolute inset-0 size-full cursor-pointer opacity-0"
              />
              <span
                className={cn(
                  "border-line-strong bg-surface inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-medium",
                  "peer-checked:border-ink peer-checked:bg-ink peer-checked:text-surface",
                  "peer-focus-visible:outline-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
                )}
              >
                {TONE_LABELS[tone]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <section aria-labelledby="clinic-faqs-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="clinic-faqs-title" className="font-semibold">
              Clinic FAQs
            </h3>
            <p className="text-muted text-sm">
              Confirmed clinic information only. Do not add patient details or medical advice.
            </p>
          </div>
          <button
            type="button"
            disabled={faqs.length >= 20}
            onClick={() => setFaqs((current) => [...current, { question: "", answer: "" }])}
            className="rounded-control border-line-strong bg-surface hover:bg-subtle inline-flex min-h-11 items-center border px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add FAQ
          </button>
        </div>
        {faqs.length === 0 ? <p className="text-muted text-sm">No FAQs added yet.</p> : null}
        {faqs.map((faq, index) => {
          const questionId = `clinic-faq-question-${index}`;
          const answerId = `clinic-faq-answer-${index}`;
          return (
            <fieldset
              key={index}
              className="rounded-card border-line bg-surface flex flex-col gap-3 border p-4"
            >
              <legend className="px-1 text-sm font-semibold">FAQ {index + 1}</legend>
              <label htmlFor={questionId} className="flex flex-col gap-1.5 text-sm font-medium">
                Question
                <input
                  id={questionId}
                  name="faqQuestion"
                  value={faq.question}
                  maxLength={180}
                  onChange={(event) =>
                    setFaqs((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, question: event.target.value } : item,
                      ),
                    )
                  }
                  className="rounded-control border-line-strong bg-surface min-h-11 border px-3 py-2 font-normal"
                />
              </label>
              <label htmlFor={answerId} className="flex flex-col gap-1.5 text-sm font-medium">
                Answer
                <textarea
                  id={answerId}
                  name="faqAnswer"
                  value={faq.answer}
                  maxLength={500}
                  rows={3}
                  onChange={(event) =>
                    setFaqs((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, answer: event.target.value } : item,
                      ),
                    )
                  }
                  className="rounded-control border-line-strong bg-surface border px-3 py-2 font-normal"
                />
              </label>
              <button
                type="button"
                onClick={() => setFaqs((current) => current.filter((_, i) => i !== index))}
                className="text-muted hover:text-ink min-h-11 self-start text-sm underline"
              >
                Remove FAQ {index + 1}
              </button>
            </fieldset>
          );
        })}
      </section>

      <div className="flex items-center justify-between gap-3">
        {secondary ?? <span />}
        <SubmitButton pendingLabel="Saving…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
