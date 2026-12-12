"use client";

import { keyUnchecked } from "@/data/admin/dashboard";
import type { ContentState } from "@/data/admin/lifecycle";
import { CONTENT_KINDS, formatSampleTime, isQuestion, type AdminReviewItem } from "@/data/admin/review-items";
import { ConfirmDialog } from "@papacambridge/ui/confirm-dialog";
import { SidePanel } from "@papacambridge/ui/side-panel";
import { Tabs } from "@papacambridge/ui/tabs";
import { CircleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CheckboxField, RadioGroupField, SelectField, TextareaField } from "./form-fields";
import { StatusLabel } from "./page-parts";
import type { PanelView } from "./review-queue";
import { useUnsavedChanges } from "./use-unsaved-changes";

type Decision = "approve" | "changes";
type Area = "" | "accuracy" | "key" | "tags" | "formatting" | "rights";

const AREAS: readonly { value: Area; label: string }[] = [
  { value: "", label: "Choose one" },
  { value: "accuracy", label: "Content accuracy" },
  { value: "key", label: "Answer key or mark scheme" },
  { value: "tags", label: "Topic tags" },
  { value: "formatting", label: "Typing and formatting" },
  { value: "rights", label: "Source or rights" },
];

const VIEWS: readonly { value: PanelView; label: string }[] = [
  { value: "details", label: "Details" },
  { value: "review", label: "Review" },
  { value: "history", label: "History" },
];

interface Errors {
  decision?: string;
  area?: string;
  comment?: string;
  keyChecked?: string;
  blocked?: string;
}

function Details({ item }: { item: AdminReviewItem }) {
  return (
    <dl className="akv">
      <dt>ID</dt>
      <dd>{item.id}</dd>
      <dt>Type</dt>
      <dd>{CONTENT_KINDS[item.kind].label}</dd>
      <dt>Subject</dt>
      <dd>{item.subject}</dd>
      <dt>Syllabus version</dt>
      <dd>
        Sample topic list v1 <span className="amuted">(not an official syllabus)</span>
      </dd>
      <dt>Topic</dt>
      <dd>{item.topic}</dd>
      <dt>Source document</dt>
      <dd>{item.subject.split(" ")[1]} sample paper 2, variant 1</dd>
      {isQuestion(item.kind) ? (
        <>
          <dt>Answer key</dt>
          <dd>{item.keyVerified ? "Checked by a second person" : <span className="tag tag--amber">Needs a second check</span>}</dd>
        </>
      ) : null}
      {item.metadataComplete === false ? (
        <>
          <dt>Metadata</dt>
          <dd>
            <span className="tag tag--amber">Session, component or variant missing</span>
          </dd>
        </>
      ) : null}
      {item.chaptersMapped === false ? (
        <>
          <dt>Chapters</dt>
          <dd>
            <span className="tag tag--amber">Not mapped yet</span>
          </dd>
        </>
      ) : null}
      <dt>Content rights</dt>
      <dd>{item.rights === "cleared" ? "Cleared (sample record)" : <span className="tag tag--amber">Not cleared</span>}</dd>
      <dt>Version</dt>
      <dd>
        {item.version}
        {item.version > 1 ? <span className="amuted"> ({item.version - 1} earlier)</span> : null}
      </dd>
      <dt>Last change</dt>
      <dd>
        {formatSampleTime(item.updated)} · {item.editor}
      </dd>
    </dl>
  );
}

function History({ item }: { item: AdminReviewItem }) {
  return (
    <>
      <ol className="ahist">
        <li>
          <b>{item.state === "in-review" ? "Sent for review" : "Latest change"}</b>
          <span>
            {formatSampleTime(item.updated)} · {item.editor}
          </span>
        </li>
        <li>
          <b>Edited after review comments</b>
          <span>10 Dec, 16:20 · {item.editor}</span>
        </li>
        <li>
          <b>Changes requested</b>
          <span>9 Dec, 11:05 · Sample reviewer</span>
        </li>
        <li>
          <b>Created as a draft</b>
          <span>8 Dec, 09:12 · {item.editor}</span>
        </li>
      </ol>
      <p className="amuted">Sample history. Recorded publishing history arrives with Phase 1C.8.</p>
    </>
  );
}

/**
 * One item's details, review form and history in the right-hand panel (Phase 1C.1D). The review
 * form demonstrates the shared fields, validation, the approval gates (key checked by a second
 * person, rights cleared) and unsaved-change protection. A decision changes this page only.
 */
export function ReviewPanel({
  item,
  view,
  onView,
  onClose,
  onDecision,
}: {
  item: AdminReviewItem;
  view: PanelView;
  onView: (view: PanelView) => void;
  onClose: () => void;
  onDecision: (state: ContentState) => void;
}) {
  const router = useRouter();
  const [decision, setDecision] = useState<Decision | null>(null);
  const [area, setArea] = useState<Area>("");
  const [comment, setComment] = useState("");
  const [keyChecked, setKeyChecked] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [confirmClose, setConfirmClose] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const dirty = decision !== null || comment.trim() !== "" || area !== "" || keyChecked;
  const guard = useUnsavedChanges(dirty, (href) => router.push(href));
  const reviewable = item.state === "in-review";
  const needsKey = keyUnchecked(item);

  const requestClose = () => (dirty ? setConfirmClose(true) : onClose());

  const save = () => {
    const next: Errors = {};
    if (!decision) next.decision = "Choose Approve or Request changes.";
    if (decision === "changes") {
      if (!area) next.area = "Choose what needs changing.";
      if (!comment.trim()) next.comment = "Add a comment so the editor knows what to change.";
    }
    if (decision === "approve") {
      if (item.rights !== "cleared") next.blocked = "Rights for this item's source are not cleared, so it cannot be approved yet.";
      else if (needsKey) next.blocked = "The answer key needs a check by someone other than its author before approval.";
      else if (isQuestion(item.kind) && !keyChecked) next.keyChecked = "Confirm you checked the answer key against the mark scheme.";
    }
    setErrors(next);
    if (Object.keys(next).length) {
      // Move to the first thing to fix (the decision, or the first field with an error).
      requestAnimationFrame(() => {
        const target = next.decision
          ? form.current?.querySelector<HTMLElement>("input[name='decision']")
          : form.current?.querySelector<HTMLElement>("[aria-invalid='true'], [role='checkbox'][aria-describedby*='error']");
        target?.focus();
      });
      return;
    }
    onDecision(decision === "approve" ? "approved" : "changes-requested");
  };

  return (
    <>
      <SidePanel
        open
        onOpenChange={(open) => (open ? undefined : requestClose())}
        title={item.title}
        meta={
          <>
            <StatusLabel state={item.state} />
            <span>
              {CONTENT_KINDS[item.kind].label} · {item.subject}
            </span>
            <span className="tag tag--amber">Sample data</span>
          </>
        }
        footer={
          view === "review" && reviewable ? (
            <>
              {dirty ? (
                <span className="aunsaved">
                  <span className="adot" aria-hidden="true" />
                  Unsaved changes
                </span>
              ) : (
                <span style={{ marginRight: "auto" }} />
              )}
              <button type="button" className="btn btn--neutral btn--sm" onClick={requestClose}>
                Cancel
              </button>
              <button type="button" className="btn btn--primary btn--sm" onClick={save}>
                Save decision
              </button>
            </>
          ) : view !== "review" && reviewable ? (
            <button type="button" className="btn btn--neutral btn--sm" onClick={() => onView("review")}>
              Review this item
            </button>
          ) : null
        }
      >
        <Tabs label="Item" value={view} onValueChange={onView} items={VIEWS} listClassName="sticky -top-4 z-[1] -mx-6 bg-card px-4">
          <div className="pt-4">
        {view === "details" ? <Details item={item} /> : null}
        {view === "history" ? <History item={item} /> : null}
        {view === "review" ? (
          reviewable ? (
            <form
              ref={form}
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                save();
              }}
            >
              {item.rights !== "cleared" || needsKey ? (
                <p className="anotice">
                  <CircleAlert width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  {item.rights !== "cleared"
                    ? "Rights for this item's source are not cleared: you can request changes, not approve."
                    : "Its answer key still needs a second person's check: you can request changes, not approve."}
                </p>
              ) : null}
              {errors.blocked ? (
                <p className="afld__error" role="alert" style={{ marginBottom: 12 }}>
                  {errors.blocked}
                </p>
              ) : null}
              <RadioGroupField
                legend="Decision"
                name="decision"
                value={decision}
                onChange={(value) => {
                  setDecision(value);
                  setErrors({});
                }}
                options={[
                  { value: "approve", label: "Approve" },
                  { value: "changes", label: "Request changes" },
                ]}
                error={errors.decision}
              />
              {decision === "changes" ? (
                <SelectField
                  label="What needs changing"
                  value={area}
                  onChange={(value) => {
                    setArea(value);
                    setErrors((current) => ({ ...current, area: undefined }));
                  }}
                  options={AREAS}
                  error={errors.area}
                />
              ) : null}
              {decision === "approve" && isQuestion(item.kind) ? (
                <CheckboxField
                  label="I checked the answer key against the mark scheme"
                  checked={keyChecked}
                  onChange={(value) => {
                    setKeyChecked(value);
                    setErrors((current) => ({ ...current, keyChecked: undefined }));
                  }}
                  hint="You are not this question's author."
                  error={errors.keyChecked}
                />
              ) : null}
              <TextareaField
                label="Comment for the editor"
                value={comment}
                onChange={(value) => {
                  setComment(value);
                  setErrors((current) => ({ ...current, comment: undefined }));
                }}
                required={decision === "changes"}
                hint={decision === "changes" ? "Required. The editor sees it beside the item." : "Optional. The editor sees it beside the item."}
                error={errors.comment}
              />
            </form>
          ) : (
            <p className="amuted" style={{ fontSize: 14 }}>
              This version is {item.state === "approved" ? "approved and waiting to be published" : `“${item.state.replace("-", " ")}”`}. Decisions apply to items in review;
              publishing is Phase 1C.8.
            </p>
          )
        ) : null}
          </div>
        </Tabs>
      </SidePanel>
      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title="Discard your review?"
        description="Your decision and comment for this item have not been saved."
        cancelLabel="Keep editing"
        confirmLabel="Discard"
        tone="danger"
        onConfirm={() => {
          setConfirmClose(false);
          onClose();
        }}
      />
      <ConfirmDialog
        open={guard.blocked !== null}
        onOpenChange={(open) => (open ? undefined : guard.stay())}
        title="Leave without saving?"
        description="Your decision and comment for this item have not been saved."
        cancelLabel="Stay"
        confirmLabel="Leave"
        tone="danger"
        onConfirm={guard.leave}
      />
    </>
  );
}
