"use client";

import { TextField } from "@/components/forms/fields";
import { useTheme } from "@/context/theme-provider";
import type { GuardianIdentity } from "@/data/parent/model";
import { formatDay } from "@/lib/calendar-date";
import { ThemeSwitch } from "@papacambridge/ui";
import { Checkbox } from "@papacambridge/ui/checkbox";
import { Bell, ChevronRight, CircleCheck, Info, KeyRound, Lock, LogOut, Mail, Palette, ShieldCheck, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent, type ReactNode, type Ref } from "react";
import { nameProblem } from "./accounts";
import { CodeStep } from "./code-step";
import { addressProblem, normalizeAddress } from "./links";
import { getAccountDestination, LINK_CHILD_HREF, portalTitle, PORTAL_NAME, SETTINGS_PAGES, settingsHref, type SettingsPageId } from "./nav-config";
import { NOTIFICATION_GROUPS } from "./notifications";
import { useParentUi } from "./parent-context";
import { DataSection, PageHead, SampleTag, usePortalTitle } from "./parts";
import { NEVER_SHARED, SHARE_CATEGORIES } from "./sharing";
import { NameField } from "./sign-in";

/*
 * The guardian's own Settings (Phase 1D.6, S17–S21): an overview, then a page each for the profile,
 * email and sign-in, notifications, and privacy and data, in the 1B.10 settings layout (a plain title
 * over hairline rows; a row is a label, its value and a chevron or one control). The guardian's
 * account only: a child's account, sign-in and settings stay theirs, and Children stays the one place
 * to manage links. Sample guardian in this tab: names and emails change only here, nothing is sent
 * or saved, and there is no password, account deletion or data export.
 */

const CHILDREN_HREF = getAccountDestination("children").href;

/** One settings row: label, value (with a note under it), then a chevron (the whole row a link) or one control. */
function SetRow({ label, value, note, icon: Icon, href, end, off }: { label: string; value?: ReactNode; note?: ReactNode; icon?: LucideIcon; href?: string; end?: ReactNode; off?: boolean }) {
  const inner = (
    <>
      {Icon ? <Icon className="gd-set__icon" width={20} height={20} strokeWidth={1.8} aria-hidden="true" /> : null}
      <span className="gd-set__body">
        <span className="gd-set__k">{label}</span>
        <span className="gd-set__v">
          {value !== undefined ? <span className="gd-set__line">{value}</span> : null}
          {note ? <span className="gd-set__note">{note}</span> : null}
        </span>
      </span>
      {href ? <ChevronRight className="gd-set__chev" width={18} height={18} strokeWidth={2} aria-hidden="true" /> : null}
    </>
  );
  if (href) {
    return (
      <Link className="gd-set gd-set--go" href={href}>
        {inner}
      </Link>
    );
  }
  return (
    <div className={`gd-set${off ? " gd-set--off" : ""}`}>
      {inner}
      {end ? <span className="gd-set__end">{end}</span> : null}
    </div>
  );
}

/** A settings page's head: "Settings" as the way back, the page's title and what it holds. */
function SettingsHead({ page, lede }: { page: SettingsPageId; lede: string }) {
  usePortalTitle(portalTitle(SETTINGS_PAGES[page].label, "Settings"));
  return (
    <PageHead
      eyebrow={
        <Link className="gd-head__back" href={settingsHref()}>
          Settings
        </Link>
      }
      title={SETTINGS_PAGES[page].label}
      tags={<SampleTag>Sample guardian</SampleTag>}
      lede={lede}
    />
  );
}

/** A message after an action: success and information are read politely and take focus, so keyboard users land on it. */
function Message({ tone, children, refTo }: { tone: "ok" | "info"; children: ReactNode; refTo?: Ref<HTMLDivElement> }) {
  const Icon = tone === "ok" ? CircleCheck : Info;
  return (
    <div className={`gd-alert gd-alert--${tone}`} role="status" tabIndex={-1} ref={refTo}>
      <p className="gd-alert__row">
        <Icon width={18} height={18} strokeWidth={2} aria-hidden="true" />
        <span>{children}</span>
      </p>
    </div>
  );
}

function Who({ guardian }: { guardian: GuardianIdentity }) {
  return (
    <div className="gd-acct">
      <span className="gd-acct__avatar" aria-hidden="true">
        {guardian.initials}
      </span>
      <div className="gd-acct__text">
        <p className="gd-acct__name">{guardian.name}</p>
        <p className="gd-acct__email">{guardian.address}</p>
      </div>
    </div>
  );
}

/** The account block's space while the guardian loads, so the sections under it don't move when it arrives. */
function WhoSkeleton() {
  return (
    <div className="gd-acct" aria-hidden="true">
      <span className="gd-acct__avatar pc-shimmer" />
      <span className="gd-acct__text">
        <span className="gd-skel__line pc-shimmer" style={{ width: 160 }} />
        <span className="gd-skel__line gd-skel__line--sub pc-shimmer" style={{ width: 200 }} />
      </span>
    </div>
  );
}

function SignOutSection() {
  const { signOut } = useParentUi();
  return (
    <section className="gd-sec" aria-labelledby="gd-signout-title">
      <h2 id="gd-signout-title" className="gd-sec__title">
        Sign out
      </h2>
      <p className="gd-sec__lede">Signs you out of the portal in this browser tab. To sign in again, you’ll get a new code by email.</p>
      <button type="button" className="btn btn--outline btn--sm" onClick={signOut}>
        <LogOut width={16} height={16} strokeWidth={2} aria-hidden="true" />
        Sign out
      </button>
    </section>
  );
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** S17: who is signed in, then each part of the guardian's account with what it holds now. */
export function SettingsOverview() {
  const { view, emailChange, preferences, invitationsToYou } = useParentUi();
  const { preference, setPreference } = useTheme();
  usePortalTitle(portalTitle("Settings"));
  const guardian = view.guardian;
  const on = NOTIFICATION_GROUPS.filter((group) => preferences[group.id]).length;
  const open = invitationsToYou.filter((item) => item.status === "open").length;
  const childrenValue = [
    view.linked.length ? `${plural(view.linked.length, "child", "children")} linked` : "No children linked",
    view.pending.length ? `${plural(view.pending.length, "request", "requests")} waiting` : null,
    open ? `${plural(open, "invitation", "invitations")} to review` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="gd-settings">
      <PageHead
        eyebrow={PORTAL_NAME}
        title="Settings"
        tags={<SampleTag>Sample guardian</SampleTag>}
        lede="Your own guardian account. Your children’s accounts, and what they choose to share with you, stay theirs."
      />
      {guardian ? <Who guardian={guardian} /> : view.status === "loading" ? <WhoSkeleton /> : null}

      <DataSection id="gd-set-account" title="Your account" skeletonRows={2}>
        {() =>
          guardian ? (
            <div className="gd-sets">
              <SetRow icon={UserRound} label="Profile" value={guardian.name} note="Your name, and how you’re described to each child" href={settingsHref("profile")} />
              <SetRow
                icon={Mail}
                label="Email and sign-in"
                value={guardian.address}
                note={emailChange ? `Change to ${emailChange.address} is waiting for its code` : "Verified · You sign in with a one-time code, no password"}
                href={settingsHref("security")}
              />
            </div>
          ) : null
        }
      </DataSection>

      <DataSection id="gd-set-notifications" title="Notifications" failsInPreview skeletonRows={1}>
        {() => (
          <div className="gd-sets">
            <SetRow
              icon={Bell}
              label="Notification settings"
              value={`In the portal only · ${on} of ${NOTIFICATION_GROUPS.length} kinds on`}
              note="Nothing is sent to your email or phone"
              href={settingsHref("notifications")}
            />
          </div>
        )}
      </DataSection>

      <section className="gd-sec" aria-labelledby="gd-set-look-title">
        <h2 id="gd-set-look-title" className="gd-sec__title">
          Appearance
        </h2>
        <div className="gd-sets">
          <SetRow
            icon={Palette}
            label="Colour theme"
            note="The whole site, on this device. System follows your device."
            end={<ThemeSwitch preference={preference} onChange={setPreference} label="Colour theme" />}
          />
        </div>
      </section>

      <DataSection id="gd-set-children" title="Children and privacy" skeletonRows={2}>
        {() => (
          <div className="gd-sets">
            <SetRow
              icon={UsersRound}
              label="Children"
              value={childrenValue}
              note="Link a child, review invitations and what each child shares, or end access"
              href={CHILDREN_HREF}
            />
            <SetRow icon={ShieldCheck} label="Privacy and data" value="What you can see, and your own information" href={settingsHref("privacy")} />
          </div>
        )}
      </DataSection>

      <SignOutSection />

      <p className="gd-note">
        Prototype: a sample guardian in this tab. Nothing here changes a real account, and nothing is sent or saved.
        {view.note ? <span className="gd-note__sample">{view.note}</span> : null}
      </p>
    </div>
  );
}

/** S18: the guardian's display name and how they're described to each linked child (a label only). */
export function ProfileSettings() {
  const { view, renameGuardian, announce } = useParentUi();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const guardian = view.guardian;

  const start = () => {
    setName(guardian?.name ?? "");
    setError(null);
    setSaved(null);
    setEditing(true);
    requestAnimationFrame(() => field.current?.focus());
  };
  const close = () => {
    setEditing(false);
    requestAnimationFrame(() => change.current?.focus());
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    const problem = nameProblem(name);
    setError(problem);
    if (problem) {
      field.current?.focus();
      return;
    }
    if (guardian && name.trim() !== guardian.name) {
      renameGuardian(name);
      setSaved(name.trim());
      announce(`Your name is now ${name.trim()}.`);
    }
    close();
  };

  return (
    <div className="gd-settings">
      <SettingsHead page="profile" lede="How PapaCambridge names you, and how you’re described to each child you link." />

      <DataSection id="gd-prof-name" title="Your name" skeletonRows={1}>
        {() =>
          guardian ? (
            <>
              {saved ? (
                <Message tone="ok">
                  Your name is now {saved}. Simulated in this tab: nothing is saved.
                </Message>
              ) : null}
              {editing ? (
                <form className="gd-form gd-setform" noValidate onSubmit={save}>
                  <NameField value={name} onChange={setName} error={error} inputRef={field} />
                  <div className="gd-form__acts">
                    <button type="submit" className="btn btn--primary">
                      Save name
                    </button>
                    <button type="button" className="btn btn--outline" onClick={close}>
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="gd-sets">
                  <SetRow
                    icon={UserRound}
                    label="Display name"
                    value={guardian.name}
                    note="Shown in this portal and to each child you link."
                    end={
                      <button type="button" className="btn btn--outline btn--sm" onClick={start} ref={change} aria-label="Change your display name">
                        Change
                      </button>
                    }
                  />
                </div>
              )}
            </>
          ) : null
        }
      </DataSection>

      <DataSection id="gd-prof-label" title="How you’re described to each child" failsInPreview skeletonRows={3}>
        {() => (
          <>
            <p className="gd-sec__lede">You chose Parent or Guardian when you linked each child. It’s a label only: every link shows the same information, whatever its label.</p>
            {view.linked.length ? (
              <div className="gd-sets" role="group" aria-label="Your label for each linked child">
                {view.linked.map((child) => (
                  <SetRow key={child.id} label={child.name} value={child.label} note={`Chosen when you linked, ${formatDay(child.linkedSince)}`} />
                ))}
              </div>
            ) : (
              <p className="gd-empty">
                No children linked yet. You choose Parent or Guardian when you <Link href={LINK_CHILD_HREF}>link a child</Link>.
              </p>
            )}
            <p className="gd-caption">Whether you can change a label after linking isn’t decided yet.</p>
          </>
        )}
      </DataSection>

      <section className="gd-sec" aria-labelledby="gd-prof-email-title">
        <h2 id="gd-prof-email-title" className="gd-sec__title">
          Email address
        </h2>
        {guardian ? (
          <div className="gd-sets">
            <SetRow icon={Mail} label="Email address" value={guardian.address} note="Change it in Email and sign-in" href={settingsHref("security")} />
          </div>
        ) : null}
      </section>
    </div>
  );
}

/**
 * S21: the verified sign-in email and its simulated change (the new address proved with the same
 * one-time code step as sign-in, with its labelled prototype limits, G14), how sign-in works (no
 * password) and Sign out.
 */
export function EmailSettings() {
  const { view, emailChange, startEmailChange, cancelEmailChange, confirmEmailChange, announce } = useParentUi();
  const [entering, setEntering] = useState(false);
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "info"; text: string } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const notice = useRef<HTMLDivElement>(null);
  const guardian = view.guardian;
  const focus = (target: () => HTMLElement | null) => requestAnimationFrame(() => target()?.focus());

  const begin = () => {
    setAddress("");
    setError(null);
    setMessage(null);
    setEntering(true);
    focus(() => field.current);
  };
  const stopEntering = () => {
    setEntering(false);
    focus(() => change.current);
  };
  const send = (event: FormEvent) => {
    event.preventDefault();
    const problem = !address.trim()
      ? "Enter your new email address."
      : addressProblem(address)
        ? "Enter an email address like name@example.com."
        : guardian && normalizeAddress(address) === normalizeAddress(guardian.address)
          ? "That’s already your email address."
          : null;
    setError(problem);
    if (problem) {
      field.current?.focus();
      return;
    }
    startEmailChange(address);
    setEntering(false);
    focus(() => document.getElementById("gd-email-check"));
  };
  const cancel = () => {
    cancelEmailChange();
    setMessage({ tone: "info", text: `Email change cancelled. You still sign in with ${guardian?.address ?? "your current address"}.` });
    focus(() => notice.current);
  };
  const verified = () => {
    const next = confirmEmailChange();
    if (!next) {
      setMessage({ tone: "info", text: `That email address can’t be used for this account. You still sign in with ${guardian?.address ?? "your current address"}.` });
      focus(() => notice.current);
      return;
    }
    setMessage({ tone: "ok", text: `Email address changed. You’ll sign in with ${next} from now on. Simulated in this tab: nothing was sent or saved.` });
    announce("Email address changed.");
    focus(() => notice.current);
  };

  return (
    <div className="gd-settings">
      <SettingsHead page="security" lede="You sign in with a one-time code sent to your email address. There’s no password." />

      <DataSection id="gd-email" title="Email address" skeletonRows={1}>
        {() =>
          guardian ? (
            <>
              {message ? (
                <Message tone={message.tone} refTo={notice}>
                  {message.text}
                </Message>
              ) : null}
              {emailChange ? (
                <div className="gd-emailstep">
                  <h3 id="gd-email-check" className="gd-sub" tabIndex={-1}>
                    Check your new email
                  </h3>
                  <p className="gd-sec__lede">
                    We’ve sent a 6-digit code to <b>{emailChange.address}</b>. Until you enter it, you still sign in with {guardian.address}.
                  </p>
                  <CodeStep address={emailChange.address} onVerified={verified} onBack={cancel} backLabel="Cancel change" />
                </div>
              ) : entering ? (
                <form className="gd-form gd-setform" noValidate onSubmit={send}>
                  <TextField
                    ref={field}
                    id="gd-new-email"
                    label="New email address"
                    hint={`We’ll send a code to it. Until you enter the code, you still sign in with ${guardian.address}.`}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={address}
                    error={error}
                    onChange={(event) => setAddress(event.target.value)}
                  />
                  <div className="gd-form__acts">
                    <button type="submit" className="btn btn--primary">
                      Send code
                    </button>
                    <button type="button" className="btn btn--outline" onClick={stopEntering}>
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="gd-sets">
                  <SetRow
                    icon={Mail}
                    label="Email address"
                    value={
                      <>
                        {guardian.address} <span className="tag tag--green">Verified</span>
                      </>
                    }
                    note="Your sign-in codes and invitations go here."
                    end={
                      <button type="button" className="btn btn--outline btn--sm" onClick={begin} ref={change}>
                        Change email
                      </button>
                    }
                  />
                </div>
              )}
            </>
          ) : null
        }
      </DataSection>

      <section className="gd-sec" aria-labelledby="gd-signin-how-title">
        <h2 id="gd-signin-how-title" className="gd-sec__title">
          How you sign in
        </h2>
        <div className="gd-sets">
          <SetRow icon={KeyRound} label="Sign-in" value="A one-time code sent to your email address" note="There’s no password for a guardian account, so there’s none to change or reset." />
        </div>
      </section>

      <SignOutSection />

      <p className="gd-note">
        Prototype: changing your email is simulated in this tab and nothing is sent. Real email changes, account recovery and identity checks aren’t built yet.
      </p>
    </div>
  );
}

/**
 * S19: which kinds of notification appear (in-app only, G26). Preferences only narrow what the
 * guardian is told; they never show more than each child shares.
 */
export function NotificationSettings() {
  const { preferences, setPreference, announce } = useParentUi();
  return (
    <div className="gd-settings">
      <SettingsHead page="notifications" lede="Choose which updates appear in the portal. You only hear about what each child shares with you: turning an update on never shows you more." />

      <section className="gd-sec" aria-labelledby="gd-ns-where-title">
        <h2 id="gd-ns-where-title" className="gd-sec__title">
          Where notifications appear
        </h2>
        <div className="gd-sets">
          <SetRow icon={Bell} label="In the portal" value="On" note="The bell at the top and the Notifications page. The only place they appear in this prototype." />
          <SetRow icon={Mail} label="Email, text, push and WhatsApp" value="Not available" note="Whether notifications ever reach you outside the portal isn’t decided. Nothing is sent." off />
        </div>
      </section>

      <DataSection id="gd-ns-what" title="What you’re told about" failsInPreview skeletonRows={3}>
        {() => (
          <fieldset className="gd-checks">
            <legend className="sr-only">What you’re told about</legend>
            {NOTIFICATION_GROUPS.map((group) => {
              const id = `gd-pref-${group.id}`;
              return (
                <div key={group.id} className="gd-check">
                  <Checkbox
                    id={id}
                    aria-describedby={`${id}-detail`}
                    checked={preferences[group.id]}
                    onCheckedChange={(on) => {
                      setPreference(group.id, on);
                      announce(`${group.label} turned ${on ? "on" : "off"}.`);
                    }}
                  />
                  <span className="gd-check__text">
                    <label htmlFor={id}>{group.label}</label>
                    <span id={`${id}-detail`}>{group.detail}</span>
                  </span>
                </div>
              );
            })}
          </fieldset>
        )}
      </DataSection>

      <section className="gd-sec" aria-labelledby="gd-ns-mail-title">
        <h2 id="gd-ns-mail-title" className="gd-sec__title">
          Emails that aren’t notifications
        </h2>
        <p className="gd-sec__lede">
          Sign-in codes go to your email address when you ask for one, and an invitation arrives there when a child adds your address while buying a Student Plan. They’re part of
          signing in and linking, not notifications, so these settings don’t change them. No email is sent in this prototype.
        </p>
      </section>

      <p className="gd-note">
        Prototype defaults, not decided yet: every kind starts on, and which events notify you, how often (straight away or in a summary) and how long notifications are kept are
        still to be decided. Changes last in this tab until you reload.
      </p>
    </div>
  );
}

/** S20: what the guardian can see (each child's choice, reviewed in Children) and the guardian's own information. */
export function PrivacySettings() {
  return (
    <div className="gd-settings">
      <SettingsHead page="privacy" lede="What you can see is always each child’s choice. Your own guardian account is yours." />

      <section className="gd-sec" aria-labelledby="gd-priv-see-title">
        <h2 id="gd-priv-see-title" className="gd-sec__title">
          What you can see
        </h2>
        <p className="gd-sec__lede">
          Each child chooses, separately for each parent or guardian, which of these you see: {SHARE_CATEGORIES.map((category) => category.label.toLowerCase()).join(", ")}. You can
          review it for each child; only they can change it.
        </p>
        <div className="gd-sets">
          <SetRow icon={UsersRound} label="Children" value="Review what each child shares with you" href={CHILDREN_HREF} />
        </div>
        <h3 className="gd-sub gd-sub--gap">Always private</h3>
        <ul className="gd-private">
          {NEVER_SHARED.map((item) => (
            <li key={item}>
              <Lock width={16} height={16} strokeWidth={2} aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </section>

      <DataSection id="gd-priv-data" title="Your information" failsInPreview skeletonRows={2}>
        {() => (
          <div className="gd-sets">
            <SetRow label="Get a copy of your information" value="Not available yet" note="How you’d ask for it isn’t decided. This prototype keeps nothing beyond this browser tab." off />
            <SetRow
              label="Delete your guardian account"
              value="Not available yet"
              note="Needs legal and production work that isn’t approved yet. To stop seeing a child’s information, end access in Children."
              off
            />
          </div>
        )}
      </DataSection>

      <p className="gd-note">Who may hold a guardian account, how long information is kept, and your and your child’s rights over it are for legal review and not decided yet.</p>
    </div>
  );
}
