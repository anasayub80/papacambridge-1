"use client";

import { attentionQueues, quickActions, recentActivity, type QueueIcon, type QuickActionIcon } from "@/data/admin/dashboard";
import { formatSampleTime } from "@/data/admin/review-items";
import { queueHref } from "@/data/admin/review-queue";
import { getRole } from "@/data/admin/roles";
import {
  BadgeCheck,
  ChevronRight,
  CircleAlert,
  CirclePlay,
  FilePen,
  FileText,
  History,
  KeyRound,
  ListChecks,
  MessageSquareWarning,
  Plus,
  Receipt,
  Search,
  Tag,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAdminUi } from "./admin-context";
import { PageHeader, PlannedDialog, SampleTag, Section, SectionError, SkeletonRows, StatusLabel, type PlannedAction } from "./page-parts";
import { useSectionState } from "./section-state";

const QUEUE_ICONS: Record<QueueIcon, LucideIcon> = {
  questions: ListChecks,
  key: KeyRound,
  changes: MessageSquareWarning,
  ready: BadgeCheck,
  drafts: FilePen,
  documents: FileText,
  videos: CirclePlay,
  rights: CircleAlert,
};

const ACTION_ICONS: Record<QuickActionIcon, LucideIcon> = {
  paper: Plus,
  question: Plus,
  note: Plus,
  video: Plus,
  review: Search,
  history: History,
  student: UserRound,
  order: Receipt,
  plan: Tag,
};

function NeedsAttention() {
  const { items, role } = useAdminUi();
  const [state] = useSectionState("queues");
  const queues = attentionQueues(state === "empty" ? [] : items, role);
  return (
    <Section title="Needs attention" sub="Each opens its filtered list">
      {state === "loading" ? (
        <SkeletonRows rows={4} label="Loading what needs attention" />
      ) : !queues.length ? (
        <p className="aempty">
          <b>No queues for this role yet</b>
          Orders and access checks arrive with Phase 1C.9.
        </p>
      ) : !queues.some((queue) => queue.count) ? (
        <p className="aempty">
          <b>Nothing is waiting</b>
          New drafts, reviews and checks appear here.
        </p>
      ) : (
        <ul className="arows">
          {queues.map((queue) => {
            const Icon = QUEUE_ICONS[queue.icon];
            return (
              <li key={queue.id}>
                <Link className="arow" href={queue.href}>
                  <Icon width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
                  <span className="arow__text">
                    <span className="arow__title">{queue.title}</span>
                    <span className="arow__why">{queue.why}</span>
                  </span>
                  <span className="arow__count">
                    <span className="sr-only">: </span>
                    {queue.count}
                  </span>
                  <ChevronRight className="arow__go" width={18} height={18} strokeWidth={2} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

function QuickActions() {
  const { items, role } = useAdminUi();
  const [planned, setPlanned] = useState<PlannedAction | null>(null);
  const actions = quickActions(role, items);
  return (
    <Section title="Quick actions">
      <div className="aqa">
        {actions.map((action) => {
          const Icon = ACTION_ICONS[action.icon];
          return action.href ? (
            <Link key={action.label} className="aqa__btn" href={action.href}>
              <Icon width={18} height={18} strokeWidth={2} aria-hidden="true" />
              {action.label}
            </Link>
          ) : (
            <button
              key={action.label}
              type="button"
              className="aqa__btn"
              aria-haspopup="dialog"
              onClick={() => setPlanned({ label: action.label, phase: action.phase ?? "" })}
            >
              <Icon width={18} height={18} strokeWidth={2} aria-hidden="true" />
              {action.label}
              <span className="aqa__phase">Planned · {action.phase}</span>
            </button>
          );
        })}
      </div>
      <p className="aqa__note">Planned actions open their module once it is built. Until then they say which phase adds them; nothing is created.</p>
      <PlannedDialog action={planned} onClose={() => setPlanned(null)} />
    </Section>
  );
}

function RecentActivity() {
  const { items, role } = useAdminUi();
  const [state, retry] = useSectionState("lists");
  const content = getRole(role).content;
  const entries = state === "empty" ? [] : recentActivity(items);
  let body;
  if (!content) {
    body = (
      <p className="aempty">
        <b>No activity for this role yet</b>
        Content activity is for content staff. Order and access activity arrives with Phase 1C.9.
      </p>
    );
  } else if (state === "loading") {
    body = <SkeletonRows rows={5} label="Loading recent activity" />;
  } else if (state === "error") {
    body = <SectionError what="Recent activity" onRetry={retry} />;
  } else if (!entries.length) {
    body = (
      <p className="aempty">
        <b>No recent activity</b>
        Changes to content appear here as editors and reviewers work.
      </p>
    );
  } else {
    body = (
      <div className="atable-wrap">
        <table className="atable atable--plain">
          <caption className="sr-only">Recent content activity, newest first (sample data)</caption>
          <thead>
            <tr>
              <th scope="col">Resource</th>
              <th scope="col">Action</th>
              <th scope="col">Status</th>
              <th scope="col">When</th>
              <th scope="col" className="acol-wide">
                By
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td>
                  <div className="acell-title">
                    <Link href={queueHref({ tab: "all" }, entry.id)}>{entry.title}</Link>
                    <span className="acell-sub">{entry.detail}</span>
                  </div>
                </td>
                <td className="astack-meta">{entry.action}</td>
                <td className="astack-meta">
                  <StatusLabel state={entry.state} />
                </td>
                <td className="astack-meta anowrap">{formatSampleTime(entry.updated)}</td>
                <td className="astack-hide acol-wide">{entry.by}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <Section title="Recent activity" action={content ? <Link className="alink" href={queueHref({ tab: "all", sort: "updated", dir: "desc" })}>All content</Link> : null}>
      {body}
    </Section>
  );
}

/**
 * The admin dashboard (Phase 1C.1C): what needs attention, the few most frequent actions, and
 * recent content activity, each loading and failing on its own. Sample data only; no revenue,
 * growth, conversion or sales figures.
 */
export function AdminDashboard() {
  return (
    <>
      <PageHeader eyebrow="Overview" title="Dashboard" lede="What is waiting, the actions used most, and what changed recently." actions={<SampleTag />} />
      <div className="adash">
        <NeedsAttention />
        <QuickActions />
      </div>
      <div style={{ marginTop: 36 }}>
        <RecentActivity />
      </div>
    </>
  );
}
