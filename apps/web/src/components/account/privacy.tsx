"use client";

import { useLearner } from "@/components/learner/learner-context";
import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { PREVIEW_STORAGE } from "@/data/legal";
import { routes } from "@/lib/routes";
import { Database, HardDrive, MonitorSmartphone, ServerOff, UsersRound } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { AccountMessage, AccountNote, Row, Rows, SettingsGroup } from "./rows";

const ResetDialog = dynamic(() => import("./reset-dialog").then((module) => module.ResetDialog), { ssr: false });

const NOT_DECIDED = <span className="tag ltag-planned">Not decided</span>;
const TAB_KEYS = PREVIEW_STORAGE.filter((entry) => entry.where === "Session storage").length;
const DEVICE_KEYS = PREVIEW_STORAGE.filter((entry) => entry.where === "Local storage").length;

/**
 * Privacy and data (Phase 1B.10F): what the prototype keeps and where (this tab, or this browser),
 * that nothing is synced or sent, a reset scoped to this demo account, and the requests and
 * communication choices a real account would need, shown as unavailable.
 */
export function PrivacySettings() {
  const { owner, account } = useLearner();
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const [result, setResult] = useState<{ removed: number; blocked: boolean } | null>(null);

  return (
    <div className="lpage">
      <PageHead title="Privacy and data" lede="What this prototype keeps about you, where it keeps it, and what you can clear." />
      {result ? (
        <AccountMessage tone="ok" onClose={() => setResult(null)}>
          {result.removed
            ? `Removed ${result.removed === 1 ? "1 record" : `${result.removed} records`} from this tab. Everything else stayed.`
            : "There was nothing to remove for this account in this tab."}
          {result.blocked ? " This browser blocks storage, so those records only ever lived on this page." : ""}
        </AccountMessage>
      ) : null}

      <SettingsGroup id="priv-kept" title="What’s kept, and where">
        <Rows>
          <Row
            icon={MonitorSmartphone}
            label="In this browser tab"
            value={`${TAB_KEYS} kinds of record`}
            note="Your demo account, study choices, progress, attempts, plans, saved items and cart. They go when you close the tab."
          />
          <Row
            icon={HardDrive}
            label="In this browser"
            value={`${DEVICE_KEYS} preferences`}
            note="Theme, reader page colour, reading and practice choices, the sidebar and the board you last browsed. Kept until you clear this site’s data."
          />
          <Row
            icon={ServerOff}
            label="On a server"
            value="Nothing"
            note="No cloud sync: another tab or device never sees this tab’s records, and nothing is sent anywhere."
          />
          <Row icon={Database} label="Storage notice" value="Every key, what it’s for and how long it lasts" href={routes.legal("cookies")} />
          {/* Phase 1B.12B (SG1): only in builds with the Parent / Guardian prototype. */}
          {process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1" ? (
            <Row icon={UsersRound} label="Parents and guardians" value="Who can see your progress" href={routes.learnGuardians()} />
          ) : null}
        </Rows>
      </SettingsGroup>

      <SettingsGroup id="priv-not" title="What this prototype doesn’t have">
        <ul className="acc-dlg__list acc-plain">
          <li>No real accounts, passwords, email addresses or payments: only example addresses and sample amounts.</li>
          <li>
            {process.env.PC_FIXTURES === "1"
              ? "No AI service: the study assistant’s replies are written in advance or built by fixed rules from sample content."
              : "No AI service: the study assistant isn’t connected."}
          </li>
          <li>No production data, real learner records, analytics or advertising.</li>
        </ul>
      </SettingsGroup>

      <SettingsGroup
        id="priv-reset"
        title="Your demo data"
        lede={`Clear what ${account.email} has done in this tab and start again. Other demo accounts, your account details and study choices stay.`}
      >
        <Rows>
          <Row
            label="Reset my local demo data"
            note="Progress, attempts, plans, video and course progress, and saved questions, notes and flashcards. You’ll see the list first."
            end={
              <button
                type="button"
                className="btn btn--neutral btn--sm acc-danger"
                aria-haspopup="dialog"
                onClick={() => {
                  setResult(null);
                  setOpened(true);
                  setOpen(true);
                }}
              >
                Reset…
              </button>
            }
          />
        </Rows>
      </SettingsGroup>

      <SettingsGroup id="priv-requests" title="Your data requests" tag={NOT_DECIDED} lede="How a real account would export or delete its data is not decided, so these aren’t available.">
        <Rows>
          <Row label="Download a copy of your data" value="Not available" off />
          <Row label="Delete your account" value="Not available" note="Signing out of the demo keeps this tab’s records; closing the tab removes them." off />
          <Row label="Privacy policy" value="Layout only: the wording is not written yet" href={routes.legal("privacy")} />
          <Row label="Questions about your account" value="Help centre" href={routes.help("account")} />
        </Rows>
      </SettingsGroup>

      <SettingsGroup id="priv-comms" title="Emails and reminders" tag={<span className="tag">Not active</span>} lede="Prepared for later. The prototype sends no emails or notifications, so there is nothing to switch on.">
        <Rows>
          <Row label="Order and account emails" value="Off" note="Would cover receipts and sign-in. Not decided." off />
          <Row label="Study reminders" value="Off" note="Not decided, including for students under 18." off />
          <Row label="News and offers" value="Off" note="Never on without your choice. Not decided." off />
        </Rows>
      </SettingsGroup>

      <AccountNote>
        Real data handling, retention, consent for students under 18, exports and deletion would be decided with review and enforced
        by the server.
      </AccountNote>

      {opened ? (
        <ResetDialog
          open={open}
          onOpenChange={setOpen}
          owner={owner}
          email={account.email}
          onReset={(next) => setResult(next)}
        />
      ) : null}
      <SampleFootnote>Prototype: nothing here is sent anywhere, and no real personal data exists.</SampleFootnote>
    </div>
  );
}
