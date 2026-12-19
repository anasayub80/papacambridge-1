"use client";

import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { formatDay } from "@/lib/calendar-date";
import { studentSees } from "@/lib/guardian-links/lifecycle";
import { Check, EyeOff } from "lucide-react";
import { AccountMessage, AccountNote, SettingsGroup } from "../rows";
import { asYour, eventText, ORIGIN_TEXT, STUDENT_CATEGORIES } from "./copy";
import { NotAvailable, ReviewerSim, SampleTag, SharingLists, useTitleFocus } from "./parts";
import { useFlash, useGuardianLinks } from "./use-guardian-links";

/*
 * One parent or guardian (Phase 1B.12B): who they are, how the link started, what they see now
 * (read-only: the choices made when the link started), what is always and never shared, and the
 * link's history by day. Changing what they see, "Good to know" and ending the link are Phase
 * 1B.12C. An unknown, ended or another account's link id shows the one "not available" (T14).
 */
export function GuardianPage({ linkId }: { linkId: string }) {
  const links = useGuardianLinks();
  const [flash, clearFlash] = useFlash(links.owner);
  const rel = links.book.relationships.find((item) => item.id === linkId && item.kind === "link") ?? null;
  const linked = !!rel && studentSees(rel, links.today) === "linked";
  useTitleFocus(links.status === "ready" && linked);

  if (links.status === "loading") {
    return (
      <div className="lpage" aria-busy="true">
        <PageHead title="Parent or guardian" />
        <div className="gl-skel">
          <p className="sr-only" role="status">
            Loading
          </p>
          <div className="lskel lskel--row" />
          <div className="lskel lskel--block" />
        </div>
      </div>
    );
  }
  if (!rel || !linked) return <NotAvailable />;

  const name = rel.guardian.name ?? rel.guardian.address;
  const sample = links.sample?.isSample(rel) ?? false;

  return (
    <div className="lpage gl-page">
      <PageHead title={name} lede={`Linked ${asYour(rel.label)} since ${formatDay(rel.sent)}, ${ORIGIN_TEXT[rel.origin]}.`} />
      <div className="gl-who">
        <p className="gl-row__meta">
          Signs in with {rel.guardian.address} {sample ? <SampleTag /> : null}
        </p>
      </div>
      {flash ? (
        <AccountMessage tone="ok" onClose={clearFlash}>
          {flash}
        </AccountMessage>
      ) : null}

      <SettingsGroup id="gl-sees" title={`What ${name} can see`} lede="As you chose when the link started.">
        <ul className="gl-rows">
          {STUDENT_CATEGORIES.map((category) => {
            const shared = rel.sharing.includes(category.id);
            return (
              <li key={category.id} className="gl-row">
                {shared ? (
                  <Check className="gl-row__icon gl-row__icon--on" width={18} height={18} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <EyeOff className="gl-row__icon" width={18} height={18} strokeWidth={2} aria-hidden="true" />
                )}
                <div className="gl-row__main">
                  <p className="gl-row__title">
                    {category.label} <span className="gl-row__state">{shared ? "Shared" : "Not shared"}</span>
                  </p>
                  <p className="gl-row__meta">{shared ? category.detail : `${name} sees “Not shared” here.`}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </SettingsGroup>

      <section className="acc-group">
        <SharingLists headingLevel={2} />
      </section>

      <SettingsGroup id="gl-history" title="History">
        <ul className="gl-rows gl-rows--quiet">
          {[...rel.events].reverse().map((event, index) => (
            <li key={`${event.day}-${event.kind}-${index}`} className="gl-row">
              <div className="gl-row__main">
                <p className="gl-row__title gl-row__title--plain">{eventText(event, name)}</p>
                <p className="gl-row__meta">{formatDay(event.day)}</p>
              </div>
            </li>
          ))}
        </ul>
      </SettingsGroup>

      <AccountNote>Prototype: changing what {name} sees and ending this link aren&rsquo;t built yet. Nothing here is sent.</AccountNote>
      {sample && links.sample ? <SampleFootnote>{links.sample.note}</SampleFootnote> : <SampleFootnote />}
      <ReviewerSim links={links} focus={rel.id} />
    </div>
  );
}
