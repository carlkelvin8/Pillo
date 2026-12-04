import type { Metadata } from "next";
import Link from "next/link";
import { DrPillAvatar } from "@/components/brand/dr-pill-avatar";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DrPillTabs } from "@/features/assistant/components/dr-pill-tabs";
import { can } from "@/features/auth/permissions";
import { requireCapability } from "@/features/auth/workspace";
import {
  AutoRefresh,
  ConversationControls,
  ReplyThread,
} from "@/features/assistant/components/inbox-controls";
import {
  CONVERSATION_PAGE_SIZE,
  conversationMessages,
  getConversation,
  lastMessages,
  listConversations,
  needsHumanCount,
  REASON_LABEL,
  type ConversationRow,
  type InboxFilter,
} from "@/features/assistant/queries";
import { patientNames } from "@/features/patients/queries";
import { dateOf, formatDateShort, formatTime, todayIn } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { ConversationList } from "@/features/assistant/components/conversation-list";

export const metadata: Metadata = { title: "Dr. Pill" };

type Props = { searchParams: Promise<{ c?: string; filter?: string }> };

function statusChip(c: ConversationRow) {
  if (c.status === "needs_human") return <Chip tone="danger">Needs a human</Chip>;
  if (c.status === "resolved") return <Chip tone="neutral">Resolved</Chip>;
  return c.handled_by === "human" ? (
    <Chip tone="pending">With staff</Chip>
  ) : (
    <Chip tone="success">Dr. Pill</Chip>
  );
}

export default async function InboxPage({ searchParams }: Props) {
  const { membership } = await requireCapability("inbox.view");
  const params = await searchParams;
  const clinic = membership.clinic;
  const tz = clinic.timezone;
  const today = todayIn(tz);
  const filter: InboxFilter = params.filter === "needs" ? "needs" : "all";
  const selectedId = params.c && /^[0-9a-f-]{36}$/i.test(params.c) ? params.c : undefined;

  const [{ rows: list, total }, needs, selected] = await Promise.all([
    listConversations(clinic.id, filter, 1),
    needsHumanCount(clinic.id),
    selectedId ? getConversation(clinic.id, selectedId) : null,
  ]);
  const linked = [...list, ...(selected ? [selected] : [])]
    .map((c) => c.patient_id)
    .filter((x): x is string => Boolean(x));
  const [previews, messages, names] = await Promise.all([
    lastMessages(list.map((c) => c.id)),
    selected ? conversationMessages(selected.id) : [],
    patientNames(clinic.id, linked),
  ]);

  const when = (iso: string) =>
    dateOf(iso, tz) === today ? formatTime(iso, tz) : formatDateShort(dateOf(iso, tz));
  const label = (c: ConversationRow) =>
    c.patient_id
      ? (names.get(c.patient_id)?.name ?? "Patient")
      : `Web visitor · ${when(c.created_at)}`;
  const href = (id?: string, f: InboxFilter = filter) => {
    const q = new URLSearchParams();
    if (f === "needs") q.set("filter", "needs");
    if (id) q.set("c", id);
    const s = q.toString();
    return s ? `/dr-pill?${s}` : "/dr-pill";
  };

  return (
    <>
      <AutoRefresh />
      <PageHeader eyebrow="Assistant" title="Dr. Pill" />
      <DrPillTabs active="conversations" isOwner={can(membership.role, "staff.manage")} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)]">
        <Card
          className={cn(
            "h-[min(76vh,52rem)] min-h-[24rem] flex-col gap-3 p-3 xl:min-h-[36rem]",
            selected ? "hidden xl:flex" : "flex",
          )}
        >
          <div className="flex gap-1.5 px-1 pt-1">
            <Link
              href={href(selectedId, "all")}
              aria-current={filter === "all" ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium",
                filter === "all" ? "bg-ink text-surface" : "text-muted hover:text-ink",
              )}
            >
              All
            </Link>
            <Link
              href={href(selectedId, "needs")}
              aria-current={filter === "needs" ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium",
                filter === "needs" ? "bg-ink text-surface" : "text-muted hover:text-ink",
              )}
            >
              Needs a human
              {needs > 0 ? (
                <span className="tabular bg-danger-chip text-danger-chip-ink rounded-full px-2 text-xs font-semibold">
                  {needs}
                </span>
              ) : null}
            </Link>
          </div>
          {list.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
              <DrPillAvatar mood="sleepy" size={72} decorative />
              <p className="text-muted">
                {filter === "needs"
                  ? "Nothing needs a human right now."
                  : "No conversations yet. Share your chat link from Settings to get started."}
              </p>
            </div>
          ) : (
            <ConversationList
              key={filter}
              pageSize={CONVERSATION_PAGE_SIZE}
              initialItems={list.map((conversation) => ({
                id: conversation.id,
                status: conversation.status,
                handledBy: conversation.handled_by,
                handoffReason: conversation.handoff_reason,
                handoffReasonLabel: conversation.handoff_reason
                  ? REASON_LABEL[conversation.handoff_reason]
                  : null,
                label: label(conversation),
                time: when(conversation.last_message_at),
                preview: previews.get(conversation.id) ?? "No messages",
              }))}
              initialTotal={total}
              filter={filter}
              selectedId={selectedId}
            />
          )}
        </Card>

        <Card
          className={cn(
            "h-[min(76vh,52rem)] min-h-[30rem] min-w-0 flex-col gap-4 p-4 sm:p-6 xl:min-h-[36rem]",
            selected ? "flex" : "hidden xl:flex",
          )}
        >
          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
              <DrPillAvatar mood="happy" size={88} decorative />
              <p className="text-muted">Choose a conversation to read it and reply.</p>
            </div>
          ) : (
            <>
              <Link
                href={href(undefined, filter)}
                className="text-ink-2 inline-flex min-h-11 w-fit shrink-0 items-center text-sm font-semibold underline underline-offset-4 xl:hidden"
              >
                Back to conversations
              </Link>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-card-title">{label(selected)}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    {statusChip(selected)}
                    {selected.handoff_reason ? (
                      <Chip tone={selected.handoff_reason === "emergency" ? "danger" : "neutral"}>
                        {REASON_LABEL[selected.handoff_reason]}
                      </Chip>
                    ) : null}
                  </div>
                </div>
                <ConversationControls
                  conversationId={selected.id}
                  handledBy={selected.handled_by}
                  status={selected.status}
                />
              </div>
              {selected.handoff_summary ? (
                <p
                  role="note"
                  className="rounded-control bg-amber-chip text-amber-chip-ink p-4 text-sm"
                >
                  <span className="font-semibold">Dr. Pill says: </span>
                  {selected.handoff_summary}
                </p>
              ) : null}
              <ReplyThread
                key={selected.id}
                conversationId={selected.id}
                messageCount={messages.length}
                canReply={selected.status !== "resolved"}
              >
                {messages.map((m) => (
                  <li
                    key={m.id}
                    className={cn(
                      "flex flex-col gap-1",
                      m.role === "patient" ? "items-start" : "items-end",
                    )}
                  >
                    <span className="text-muted text-xs">
                      {m.role === "patient"
                        ? "Patient"
                        : m.role === "assistant"
                          ? "Dr. Pill"
                          : m.role === "staff"
                            ? "Staff"
                            : "System"}{" "}
                      · <span className="tabular">{formatTime(m.created_at, tz)}</span>
                    </span>
                    <p
                      className={cn(
                        "rounded-card shadow-card max-w-[min(88%,44rem)] px-4 py-3 text-sm leading-6 whitespace-pre-line",
                        m.role === "patient" && "border-line-strong bg-surface border",
                        m.role === "assistant" && "bg-mint text-ink",
                        m.role === "staff" && "bg-ink text-surface",
                        m.role === "system" && "bg-subtle text-muted",
                      )}
                    >
                      {m.content}
                    </p>
                  </li>
                ))}
              </ReplyThread>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
