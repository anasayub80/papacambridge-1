"use client";

import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { useLearner, useLearnerUi } from "@/components/learner/learner-context";
import { DEMO_TWO_STEP_EMAIL, phoneForDisplay, SAMPLE_PHONE } from "@/lib/demo-auth";
import { SAMPLE_OWNER } from "@/lib/owner";
import { KeyRound, LockKeyhole, Mail, MonitorSmartphone, Smartphone } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { AccountMessage, AccountNote, Row, Rows, SettingsGroup } from "./rows";

const PasswordDialog = dynamic(() => import("./password-dialog").then((module) => module.PasswordDialog), { ssr: false });
const TwoStepDialog = dynamic(() => import("./two-step-dialog").then((module) => module.TwoStepDialog), { ssr: false });

const NOT_DECIDED = <span className="tag ltag-planned">Not decided</span>;

/**
 * Security (Phase 1B.10B), after the reference account app's security and devices pages: how you
 * sign in, 2-Step Verification, recovery and devices. Every control is a labelled presentation:
 * no password is stored or compared, no provider is linked, nothing is turned on for sign-in and
 * no session, device, location or security event is invented. Previews last while the page is open.
 */
export function SecuritySettings() {
  const { account, owner } = useLearner();
  const { signOut } = useLearnerUi();
  const [dialog, setDialog] = useState<"password" | "two-step" | null>(null);
  const [opened, setOpened] = useState({ password: false, twoStep: false });
  const [message, setMessage] = useState<string | null>(null);
  const [twoStepPreview, setTwoStepPreview] = useState(false);
  // Reviewer accounts (the two-step address, the sample student's phone) exist only with PC_FIXTURES=1.
  const twoStepDemo = process.env.PC_FIXTURES === "1" && account.email === DEMO_TWO_STEP_EMAIL;
  const twoStepOn = twoStepDemo || twoStepPreview;
  const samplePhone = process.env.PC_FIXTURES === "1" && owner === SAMPLE_OWNER;

  const open = (which: "password" | "two-step") => {
    setOpened((current) => ({ ...current, [which === "password" ? "password" : "twoStep"]: true }));
    setMessage(null);
    setDialog(which);
  };

  return (
    <div className="lpage">
      <PageHead title="Security" lede="How you sign in and how your account would be protected. These are prototype screens: nothing here changes a real account." />
      {message ? (
        <AccountMessage tone="ok" onClose={() => setMessage(null)}>
          {message}
        </AccountMessage>
      ) : null}

      <SettingsGroup
        id="sec-signin"
        title="How you sign in to PapaCambridge"
        lede="The methods the sign-in screens demonstrate. Which ones real accounts get is not decided."
      >
        <Rows>
          <Row icon={LockKeyhole} label="Password" value="Set (demo)" note="Never stored, compared or sent. Change it to see the steps." onOpen={() => open("password")} />
          <Row icon={Mail} label="Email code" value="On the sign-in screen" note={`Codes would go to ${account.email}. The demo sends none.`} />
          <Row
            icon={KeyRound}
            label="Google"
            value={
              <>
                Not linked <span className="tag">Prototype</span>
              </>
            }
            note="The sign-in screen’s Google button is a demo choice of sample accounts. No Google account is linked or contacted."
          />
          <Row
            icon={Smartphone}
            label="Phone"
            value={samplePhone ? phoneForDisplay(SAMPLE_PHONE.iso, SAMPLE_PHONE.national) : "Not added"}
            note={
              samplePhone
                ? "A fictional sample number (reserved for drama). No text message is ever sent."
                : "The phone sign-in demo accepts only numbers reserved for fiction."
            }
          />
        </Rows>
      </SettingsGroup>

      <SettingsGroup
        id="sec-two-step"
        title="2-Step Verification"
        tag={NOT_DECIDED}
        lede="A second step after your password, such as a code from an authenticator app. Whether PapaCambridge offers it is not decided; this shows how it could look."
      >
        <Rows>
          <Row
            label="Status"
            value={
              twoStepDemo ? (
                <>
                  On <span className="tag">Demo address</span>
                </>
              ) : twoStepPreview ? (
                <>
                  On <span className="tag tag--amber">Preview on this page</span>
                </>
              ) : (
                "Off"
              )
            }
            note={
              twoStepDemo
                ? `The demo asks ${DEMO_TWO_STEP_EMAIL} for a second step when signing in.`
                : twoStepPreview
                  ? "Only this page shows it on. Sign-in is unchanged and it switches off when you leave."
                  : undefined
            }
            end={
              twoStepDemo ? null : twoStepPreview ? (
                <button type="button" className="btn btn--neutral btn--sm" onClick={() => setTwoStepPreview(false)}>
                  Turn off preview
                </button>
              ) : (
                <button type="button" className="btn btn--neutral btn--sm" aria-haspopup="dialog" onClick={() => open("two-step")}>
                  Preview setup
                </button>
              )
            }
          />
          <Row
            label="Recovery codes"
            value={twoStepOn ? "Would be shown once after setup" : "After 2-Step Verification is on"}
            note={twoStepOn ? "None are made or kept in this prototype." : undefined}
            off={!twoStepOn}
          />
        </Rows>
      </SettingsGroup>

      <SettingsGroup id="sec-recovery" title="Recovery" lede="How you would get back in if you forgot your password.">
        <Rows>
          <Row label="Recovery email" value={account.email} note="“Forgot password?” on the sign-in screen demonstrates a reset link. Nothing is sent." />
          <Row label="Recovery phone" value={samplePhone ? "The sample number above" : "Not added"} off={!samplePhone} />
        </Rows>
      </SettingsGroup>

      <SettingsGroup
        id="sec-devices"
        title="Devices"
        lede="Where you’re signed in. The prototype has one demo session, in this browser tab, and records no device names, locations or addresses."
      >
        <Rows>
          <Row
            icon={MonitorSmartphone}
            label="This browser tab"
            value={
              <>
                Signed in now <span className="tag tag--green">This device</span>
              </>
            }
            note="A demo session that ends when you sign out or close the tab. Your study records in this tab stay."
            end={
              <button type="button" className="btn btn--neutral btn--sm" onClick={signOut}>
                Sign out
              </button>
            }
          />
          <Row
            label="Remembered devices"
            value="None"
            note="“Remember this device” on the sign-in screen is a prototype choice: nothing is remembered."
            off
          />
          <Row
            label="Sign out of all devices"
            value={<>Not available {NOT_DECIDED}</>}
            note="There are no other sessions to end: real session management isn’t built."
            off
          />
        </Rows>
      </SettingsGroup>

      <SettingsGroup id="sec-activity" title="Security activity">
        <p className="acc-group__lede">No sign-ins or account changes are recorded in this prototype, so there is no activity to show.</p>
      </SettingsGroup>

      <AccountNote>
        Real sign-in methods, password rules, 2-Step Verification, device trust and session lengths are not decided. They would be
        enforced by the server, never by this page.
      </AccountNote>

      {opened.password ? (
        <PasswordDialog
          open={dialog === "password"}
          onOpenChange={(next) => setDialog(next ? "password" : null)}
          onChanged={() => setMessage("Password changed (demo). Nothing was stored or sent, and signing in works as before.")}
        />
      ) : null}
      {opened.twoStep ? (
        <TwoStepDialog
          open={dialog === "two-step"}
          onOpenChange={(next) => setDialog(next ? "two-step" : null)}
          onDone={() => {
            setTwoStepPreview(true);
            setMessage("2-Step Verification shown as on, on this page only. Sign-in is unchanged.");
          }}
        />
      ) : null}
      <SampleFootnote>Prototype: no password, code, provider, device or session is stored, checked or sent anywhere.</SampleFootnote>
    </div>
  );
}
