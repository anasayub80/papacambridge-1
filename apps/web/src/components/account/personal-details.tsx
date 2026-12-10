"use client";

import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { useLearner } from "@/components/learner/learner-context";
import { displayAccountId } from "@/lib/account/identity";
import { Mail, UserRound } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { AccountMessage, AccountNote, AccountWho, Row, Rows, SettingsGroup } from "./rows";

const NameDialog = dynamic(() => import("./name-dialog").then((module) => module.NameDialog), { ssr: false });
const EmailDialog = dynamic(() => import("./email-dialog").then((module) => module.EmailDialog), { ssr: false });

/** A demo email change waiting for its code (kept on this page only). */
export interface PendingEmail {
  readonly email: string;
}

/**
 * Personal details (Phase 1B.10A), after the reference account app's personal-info page: basic info
 * (display name, the synthetic account id, the demo status) and contact info (the example address,
 * with the demo change and verification). Only what the prototype already had; nothing else asked.
 */
export function PersonalDetails() {
  const { account, owner } = useLearner();
  const [dialog, setDialog] = useState<"name" | "email" | null>(null);
  const [opened, setOpened] = useState({ name: false, email: false });
  const [pending, setPending] = useState<PendingEmail | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const open = (which: "name" | "email") => {
    setOpened((current) => ({ ...current, [which]: true }));
    setMessage(null);
    setDialog(which);
  };

  return (
    <div className="lpage">
      <PageHead title="Personal details" lede="Your demo account’s display name and example address. Changes stay in this browser tab." />
      {message ? (
        <AccountMessage tone="ok" onClose={() => setMessage(null)}>
          {message}
        </AccountMessage>
      ) : null}
      <AccountWho name={account.name} email={account.email} tags={<span className="tag tag--amber">Demo account</span>} />

      <SettingsGroup id="pd-basic" title="Basic info">
        <Rows>
          <Row icon={UserRound} label="Display name" value={account.name} note="Shown in the learner area and the account menu" onOpen={() => open("name")} />
          <Row
            label="Account ID"
            value={displayAccountId(owner)}
            mono
            note="Synthetic, for this tab only. It stays the same when you change your name or email, so your records stay with you."
          />
          <Row label="Account type" value={<span className="tag tag--amber">Demo account</span>} note="A prototype account in this tab: no real account exists." />
        </Rows>
      </SettingsGroup>

      <SettingsGroup id="pd-contact" title="Contact info">
        <Rows>
          <Row
            icon={Mail}
            label="Email"
            value={
              <>
                {account.email} <span className="tag tag--green">Verified (demo)</span>
              </>
            }
            note={pending ? `Change to ${pending.email} waiting for its code` : "Example addresses only, such as student@example.com"}
            onOpen={() => open("email")}
          />
        </Rows>
        {pending ? (
          <div className="acc-dlg__links" style={{ marginTop: 8 }}>
            <button type="button" className="acc-linkbtn" aria-haspopup="dialog" onClick={() => open("email")}>
              Enter the code for {pending.email}
            </button>
            <button
              type="button"
              className="acc-linkbtn"
              onClick={() => {
                setPending(null);
                setMessage(`Cancelled the change to ${pending.email}. Your email is still ${account.email}.`);
              }}
            >
              Cancel the change
            </button>
          </div>
        ) : null}
      </SettingsGroup>

      <SettingsGroup id="pd-not-asked" title="What we don’t ask for">
        <p className="acc-group__lede">
          PapaCambridge keeps a display name, an example address and your study choices. It doesn&rsquo;t ask for a date of birth,
          school, home address, phone number, identity document or exam-candidate number, and there is no profile photo. What real
          accounts will need, including for students under 18, is not decided.
        </p>
      </SettingsGroup>

      <AccountNote>
        Changing your name or email doesn&rsquo;t touch your study records, saved items, sample purchases, orders or plans: they
        belong to your account ID.
      </AccountNote>

      {opened.name ? (
        <NameDialog
          open={dialog === "name"}
          onOpenChange={(next) => setDialog(next ? "name" : null)}
          onSaved={(name) => {
            setDialog(null);
            setMessage(`Display name updated to “${name}” in this tab.`);
          }}
        />
      ) : null}
      {opened.email ? (
        <EmailDialog
          open={dialog === "email"}
          onOpenChange={(next) => setDialog(next ? "email" : null)}
          pending={pending}
          onPending={setPending}
          onChanged={(email) => {
            setPending(null);
            setMessage(`Your demo account now uses ${email} in this tab. No real email address changed and no email was sent.`);
          }}
        />
      ) : null}
      <SampleFootnote>
        Prototype: names and example addresses live in this tab only. Nothing is sent, checked or stored on a server.
      </SampleFootnote>
    </div>
  );
}
