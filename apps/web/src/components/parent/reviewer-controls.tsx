"use client";

import { NavPopover, useRadioGroup } from "@papacambridge/ui";
import Link from "next/link";
import { childHref, childPageHref, getAccountDestination, invitationHref, LINK_CHILD_HREF, notificationsHref, reportHref, resultHref, settingsHref, SIGN_IN_HREF, subjectHref } from "./nav-config";
import { SCENARIOS, SECTION_MODES, useParentUi, type GuardianScenario, type SectionMode } from "./parent-context";

const SCENARIO_LABELS: Record<GuardianScenario, string> = {
  "two-children": "Two children",
  "one-child": "One child",
  "no-study": "No study yet",
  "no-children": "No children",
  pending: "Request waiting",
  ended: "Access ended",
  "all-states": "Every link state",
  "shares-less": "Aisha shares less",
  "shares-nothing": "Aisha shares nothing",
  "one-subject": "One subject",
  "no-subjects": "No subjects",
  "signed-out": "Signed out",
};

const SECTION_LABELS: Record<SectionMode, string> = { ready: "Load", loading: "Keep loading", error: "Some fail" };

function Choice<T extends string>({ label, values, value, labels, onChange }: { label: string; values: readonly T[]; value: T; labels: Record<T, string>; onChange: (next: T) => void }) {
  const radio = useRadioGroup({ values, value, onChange });
  return (
    <div className="gd-rev__set">
      <p className="gd-rev__k">{label}</p>
      <div className="gd-rev__opts" role="radiogroup" aria-label={label}>
        {values.map((item) => (
          <button key={item} type="button" className="gd-rev__opt" {...radio(item)} onClick={() => onChange(item)}>
            {labels[item]}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Reviewer-only scenario controls behind the top bar's "Prototype" label: development builds with
 * fixtures only (the shell repeats both literal checks at its import). They change this tab's
 * preview of the sample family, never an account or a link, and nothing here is authorization.
 */
export function ReviewerControls() {
  const { preview, setPreview } = useParentUi();
  return (
    <NavPopover
      align="end"
      label="Guardian scenarios (dev only)"
      trigger={
        <button type="button" className="gd-proto" aria-label="Prototype: guardian scenarios">
          <span className="gd-proto__dot" aria-hidden="true" />
          <span className="gd-proto__text">Prototype</span>
        </button>
      }
    >
      <div className="gd-rev">
        <p className="gd-rev__title">Guardian scenarios (dev only)</p>
        <p className="gd-rev__note">Sample family in this tab only. Nothing is saved, sent or linked, and no scenario is a permission.</p>
        <Choice label="Scenario" values={SCENARIOS} value={preview.scenario} labels={SCENARIO_LABELS} onChange={(next) => setPreview({ scenario: next })} />
        <Choice label="Sections" values={SECTION_MODES} value={preview.sections} labels={SECTION_LABELS} onChange={(next) => setPreview({ sections: next })} />
        <p className="gd-rev__k gd-rev__k--links">Direct addresses</p>
        <ul className="gd-rev__links">
          <li>
            <Link href={LINK_CHILD_HREF}>Link a child</Link>
          </li>
          <li>
            <Link href={childPageHref("lk-7f3a9c2e", "access")}>What you can see: Aisha</Link>
          </li>
          <li>
            <Link href={childHref("lk-7f3a9c2e", "progress")}>Progress: Aisha</Link>
          </li>
          <li>
            <Link href={`${subjectHref("lk-7f3a9c2e", { name: "Physics", code: "0625" })}?show=needs-practice`}>Physics 0625, Needs practice only: Aisha</Link>
          </li>
          <li>
            <Link href={childHref("lk-7f3a9c2e", "activity")}>Activity: Aisha</Link>
          </li>
          <li>
            <Link href={childHref("lk-b41d06f8", "activity")}>Activity: Leo (a course without a lesson count)</Link>
          </li>
          <li>
            <Link href={childHref("lk-7f3a9c2e", "results")}>Results: Aisha</Link>
          </li>
          <li>
            <Link href={`${childHref("lk-7f3a9c2e", "results")}?subject=physics-0625&type=test`}>Results filtered to Physics practice tests: Aisha</Link>
          </li>
          <li>
            <Link href={resultHref("lk-7f3a9c2e", "rs-41a")}>A result compared with an earlier attempt: Aisha</Link>
          </li>
          <li>
            <Link href={resultHref("lk-7f3a9c2e", "rs-35e")}>A result with both marking sources, not comparable: Aisha</Link>
          </li>
          <li>
            <Link href={resultHref("lk-7f3a9c2e", "rs-29f")}>A result with marks still to self-mark: Aisha</Link>
          </li>
          <li>
            <Link href={childHref("lk-7f3a9c2e", "reports")}>Reports: Aisha</Link>
          </li>
          <li>
            <Link href={reportHref("lk-7f3a9c2e", "last-8-weeks")}>Report, last 8 weeks (several printed pages): Aisha</Link>
          </li>
          <li>
            <Link href={reportHref("lk-3d6f1b94", "last-4-weeks")}>Report with weeks that have no records: Noor</Link>
          </li>
          <li>
            <Link href={notificationsHref()}>Notifications</Link>
          </li>
          <li>
            <Link href={notificationsHref("show=unread")}>Notifications, unread only</Link>
          </li>
          <li>
            <Link href={notificationsHref("child=lk-b41d06f8")}>Notifications about Leo (all children once Leo’s link has ended)</Link>
          </li>
          <li>
            <Link href={getAccountDestination("children").href}>Children, with an invitation to you and an expired one</Link>
          </li>
          <li>
            <Link href={settingsHref()}>Settings</Link>
          </li>
          <li>
            <Link href={settingsHref("security")}>Email and sign-in: change your email (code 123456 works, 111111 has expired)</Link>
          </li>
          <li>
            <Link href={settingsHref("notifications")}>Notification settings</Link>
          </li>
          <li>
            <Link href={settingsHref("privacy")}>Privacy and data</Link>
          </li>
          <li>
            <Link href={SIGN_IN_HREF}>Sign in (sam.morgan@example.com has an account)</Link>
          </li>
          <li>
            <Link href={invitationHref("iv-4f9c2a7e1b", true)}>Invitation email: a new parent</Link>
          </li>
          <li>
            <Link href={invitationHref("iv-8d31b6c05e")}>Invitation to your own account</Link>
          </li>
          <li>
            <Link href={invitationHref("iv-1a7e5d9c33")}>An expired invitation</Link>
          </li>
          <li>
            <Link href={invitationHref("iv-6b2f80c4d9")}>A used invitation</Link>
          </li>
          <li>
            <Link href={childHref("lk-b41d06f8")}>Leo’s overview (not available in “Access ended”)</Link>
          </li>
          <li>
            <Link href={childHref("lk-0000unknown")}>An unknown child link</Link>
          </li>
          <li>
            <Link href="/parent/no-such-page">A missing portal page</Link>
          </li>
        </ul>
      </div>
    </NavPopover>
  );
}
