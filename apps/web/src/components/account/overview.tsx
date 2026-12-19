"use client";

import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { useLearner } from "@/components/learner/learner-context";
import { proSummary } from "@/components/learner/subject-groups";
import { useTheme } from "@/context/theme-provider";
import { contextLabel } from "@/data/learner";
import { STUDENT_PLAN } from "@/data/pricing";
import { sampleOrderHistory } from "@/lib/account/orders";
import { routes } from "@/lib/routes";
import { CircleHelp, CreditCard, Gem, Palette, ShieldCheck, SlidersHorizontal, UserRound, Database } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { ACCOUNT_SECTIONS, LEGACY_SETTINGS_ANCHORS } from "./account-nav";
import { AccountWho, Row, Rows, SettingsGroup } from "./rows";

export const THEME_LABELS = { light: "Light", dark: "Dark", system: "System · follows your device" } as const;

// Parents and guardians (Phase 1B.12B, SG1): its row, with a live value, only in builds with the
// Parent / Guardian prototype; a default production build drops it with the literal check.
const GuardiansRow =
  process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1"
    ? dynamic(() => import("./guardians/entry-points").then((module) => module.GuardiansRow), { ssr: false })
    : null;

/**
 * Settings overview (Phase 1B.10A): who is signed in, then each part of the account with what it
 * holds now. On narrow screens it is the settings list (drill down); on wide ones it sits beside
 * the settings column like the reference account app's home.
 */
export function SettingsOverview() {
  const session = useLearner();
  const { account, profile, owner, accessState, activity } = session;
  const { preference } = useTheme();
  const router = useRouter();
  const orders = useMemo(
    () => sampleOrderHistory({ owner, samplePurchases: activity === "sample", accessState }),
    [owner, activity, accessState],
  );

  // The 1B.1 page kept everything on one page: its anchors now open their own sections.
  useEffect(() => {
    const target = LEGACY_SETTINGS_ANCHORS[window.location.hash.slice(1)];
    const section = ACCOUNT_SECTIONS.find((item) => item.id === target);
    if (section) router.replace(section.href);
  }, [router]);

  const subjects = profile?.subjects.length ?? 0;
  const study =
    profile?.board && profile.qualification
      ? `${contextLabel(profile.board, profile.qualification)} · ${subjects === 1 ? "1 subject" : `${subjects} subjects`}`
      : "Exam board not chosen";

  return (
    <div className="lpage">
      <PageHead title="Settings" lede="Your account, study preferences, purchases and privacy in this prototype." />
      <AccountWho
        name={account.name}
        email={account.email}
        tags={
          <>
            <span className="tag tag--amber">Demo account</span>
            <span className="tag">{proSummary(session)}</span>
          </>
        }
      />
      <SettingsGroup id="ov-account" title="Account">
        <Rows>
          <Row icon={UserRound} label="Personal details" value={account.name} note={account.email} href={routes.learnSettings("account")} />
          <Row icon={ShieldCheck} label="Security" value="Password, sign-in methods and devices" note="Prototype screens: nothing changes a real account" href={routes.learnSettings("security")} />
        </Rows>
      </SettingsGroup>
      <SettingsGroup id="ov-study" title="Study">
        <Rows>
          <Row icon={SlidersHorizontal} label="Study preferences" value={study} href={routes.learnSettings("study")} />
          <Row icon={Palette} label="Appearance" value={THEME_LABELS[preference]} href={routes.learnSettings("appearance")} />
        </Rows>
      </SettingsGroup>
      <SettingsGroup id="ov-purchases" title="Purchases">
        <Rows>
          <Row
            icon={CreditCard}
            label="Orders and receipts"
            value={orders.length ? (orders.length === 1 ? "1 sample order" : `${orders.length} sample orders`) : "No orders yet"}
            note={process.env.PC_FIXTURES === "1" ? "Sample history: nothing was paid" : "Payments aren’t connected yet"}
            href={routes.learnOrders()}
          />
          <Row icon={Gem} label={STUDENT_PLAN} value={proSummary(session)} note="One-time payment · never renews" href={routes.learnPro()} />
        </Rows>
      </SettingsGroup>
      <SettingsGroup id="ov-privacy" title="Privacy and help">
        <Rows>
          {(process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1") && GuardiansRow ? <GuardiansRow /> : null}
          <Row icon={Database} label="Privacy and data" value="What this prototype keeps, and resetting it" href={routes.learnSettings("privacy")} />
          <Row icon={CircleHelp} label="Help centre" value="Accounts, orders and plan questions" href={routes.help("account")} />
        </Rows>
      </SettingsGroup>
      <SampleFootnote>
        Prototype: a demo account kept in this browser tab. No real account, payment or personal data exists, and nothing here is sent anywhere.
      </SampleFootnote>
    </div>
  );
}
