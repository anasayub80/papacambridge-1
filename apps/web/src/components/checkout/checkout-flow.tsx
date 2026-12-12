"use client";

import { CartLine } from "@/components/cart/cart-line";
import { OrderTotals, SampleAmountsNote } from "@/components/cart/order-totals";
import { ErrorSummary, focusSoon, TextField, type FormErrorItem } from "@/components/forms/fields";
import { useCart } from "@/context/cart-provider";
import { CART_RULES, demoEmailError, formatSampleAmount, SAMPLE_CURRENCY } from "@/data/commerce";
import { SAMPLE_TODAY } from "@/data/pro-sessions";
import { formatDay } from "@/lib/calendar-date";
import { type PrototypeCartItem } from "@/lib/cart-model";
import {
  demoOrderReference,
  hasCourseItem,
  hasPrintedItems,
  needsReselection,
  proLineState,
  sampleSubtotal,
} from "@/lib/cart-lines";
import {
  demoAccountStore,
  demoOrderStore,
  isSignedIn,
  SAMPLE_STUDENT,
  useDemoAccount,
} from "@/lib/demo-state";
import { useOwnedIds } from "@/lib/account/owned-items";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { EmptyState } from "@papacambridge/ui";
import { AlertTriangle, CreditCard, Info, Lock, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

/** How long the simulated processing state shows. Labelled as a simulation; never a real wait. */
export const DEMO_PROCESSING_MS = 1200;

export type DemoOutcome = "approve" | "decline" | "unavailable";

const OUTCOMES: ReadonlyArray<{ id: DemoOutcome; label: string; hint: string }> = [
  { id: "approve", label: "Demo payment succeeds", hint: "Shows the demo confirmation. Nothing is charged." },
  { id: "decline", label: "Demo payment fails", hint: "Shows the failure message and Try again." },
  { id: "unavailable", label: "Payment unavailable", hint: "Shows what students see if payments are down." },
];

type FieldId = "co-name" | "co-email" | "co-recipient" | "co-address" | "co-city" | "co-postcode" | "co-country";

interface Draft {
  name: string | null;
  email: string | null;
  recipient: string;
  address: string;
  city: string;
  postcode: string;
  country: string;
}

const EMPTY_DRAFT: Draft = { name: null, email: null, recipient: "", address: "", city: "", postcode: "", country: "" };

function validate(values: Record<FieldId, string>, printed: boolean): FormErrorItem[] {
  const errors: FormErrorItem[] = [];
  if (!values["co-name"].trim()) errors.push({ id: "co-name", message: "Enter a name for the receipt." });
  const email = demoEmailError(values["co-email"]);
  if (email) errors.push({ id: "co-email", message: email });
  if (printed) {
    if (!values["co-recipient"].trim()) errors.push({ id: "co-recipient", message: "Enter who the parcel is for." });
    if (!values["co-address"].trim()) errors.push({ id: "co-address", message: "Enter the delivery address." });
    if (!values["co-city"].trim()) errors.push({ id: "co-city", message: "Enter the town or city." });
    if (!values["co-country"].trim()) errors.push({ id: "co-country", message: "Enter the country or region." });
  }
  return errors;
}

/** The order summary shown beside (desktop) or above (phones) the checkout. */
function OrderSummary({ items, owned, scope }: { items: readonly PrototypeCartItem[]; owned: ReadonlySet<string>; scope: string }) {
  return (
    <>
      <ul className="clines clines--summary">
        {items.map((item) => (
          <CartLine key={item.id} item={item} variant="summary" owned={owned.has(item.id)} idScope={scope} />
        ))}
      </ul>
      <OrderTotals items={items} />
      <p className="cko__edit">
        <Link className="link-arrow" href={routes.cart()}>
          Edit cart
        </Link>
      </p>
    </>
  );
}

/**
 * The demo checkout (Phase 1A.7B): account, receipt details, delivery only for printed copies,
 * a payment step that is a labelled placeholder (no provider is chosen and no card, bank or wallet
 * details exist anywhere in the form), and Place demo order with simulated processing, failure and
 * retry. On success it saves a demo order in this tab and opens the demo confirmation; it never
 * charges, creates an order, sends an email or grants access. Nothing is sent over the network.
 */
export function CheckoutFlow() {
  const { items, clearCart } = useCart();
  const account = useDemoAccount();
  const ownedList = useOwnedIds();
  const hydrated = useHydrated();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [outcome, setOutcome] = useState<DemoOutcome>("approve");
  const [phase, setPhase] = useState<"idle" | "processing" | "failed" | "done">("idle");
  const [submitted, setSubmitted] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const failRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  if (!hydrated) return <div className="cko cko--pending" aria-hidden="true" />;

  if (phase === "done") {
    return (
      <p className="cko__done" role="status">
        Opening your demo confirmation…
      </p>
    );
  }

  if (items.length === 0) {
    return (
      <div className="cko-empty">
        <h1 className="cko__h1">Checkout</h1>
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.75} />}
          title="Your cart is empty"
          description="There is nothing to check out. Add a study pack, a course or Pro access first."
          action={
            <>
              <Link href={routes.products()} className="btn btn--outline btn--sm">
                Browse study packs
              </Link>
              <Link href={routes.courses()} className="btn btn--neutral btn--sm">
                Explore courses
              </Link>
            </>
          }
        />
      </div>
    );
  }

  const signedIn = isSignedIn(account);
  const owned = new Set(ownedList);
  const blocked = CART_RULES.ownedItems === "block-checkout" && items.some((item) => owned.has(item.id));
  const printed = hasPrintedItems(items);
  const total = sampleSubtotal(items);
  const totalText = formatSampleAmount(total);
  // Checked again here, not only in the cart: a Pro line must name a package on sale today.
  const stale = items.some((item) => needsReselection(item));
  const proPackage = items.map((item) => proLineState(item)).find((state) => state?.status === "ok")?.pkg ?? null;
  const values: Record<FieldId, string> = {
    "co-name": draft.name ?? account?.name ?? "",
    "co-email": draft.email ?? account?.email ?? "",
    "co-recipient": draft.recipient,
    "co-address": draft.address,
    "co-city": draft.city,
    "co-postcode": draft.postcode,
    "co-country": draft.country,
  };
  const errors = submitted ? validate(values, printed) : [];
  const errorFor = (id: FieldId) => errors.find((error) => error.id === id)?.message ?? null;
  const busy = phase === "processing";
  const cannotPay = !signedIn || blocked || stale || outcome === "unavailable";
  const reason = !signedIn
    ? "Sign in or use the demo account first (step 1)."
    : stale
      ? "Choose an exam session for the Pro line in your cart first."
      : blocked
      ? "Remove the item the demo account already owns (prototype scenario)."
      : outcome === "unavailable"
        ? "Payment is unavailable in this demo state. Choose another demo outcome to continue."
        : null;

  const set = (field: keyof Draft) => (value: string) => setDraft((prev) => ({ ...prev, [field]: value }));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setSubmitted(true);
    const found = validate(values, printed);
    if (found.length > 0) {
      setPhase("idle");
      focusSoon(() => summaryRef.current);
      return;
    }
    if (cannotPay) return;
    setPhase("processing");
    const chosen = outcome;
    const snapshot = [...items];
    timer.current = window.setTimeout(() => {
      timer.current = null;
      if (chosen === "decline") {
        setPhase("failed");
        focusSoon(() => failRef.current);
        return;
      }
      setPhase("done");
      demoOrderStore.write({ ref: demoOrderReference(snapshot), items: snapshot, total: sampleSubtotal(snapshot), date: SAMPLE_TODAY });
      clearCart();
      router.push(routes.checkoutConfirmation());
    }, DEMO_PROCESSING_MS);
  }

  return (
    <div className="cko">
      <div className="cko__head">
        <h1 className="cko__h1">Checkout</h1>
        <p className="cko__lede">
          A demo of how buying will work. <b>No payment is taken</b>, no order is created and no access is granted.
        </p>
      </div>

      {/* Phones and tablets: the summary first, collapsed, with the total in its label. */}
      <details className="cko__mob">
        <summary>
          <span>
            Order summary <span className="pc-tabular">({items.length})</span>
          </span>
          <b className="pc-tabular">{totalText}</b>
        </summary>
        <div className="cko__mob-body">
          <OrderSummary items={items} owned={owned} scope="mob" />
        </div>
      </details>

      <div className="cko__grid">
        <form className="cko__form" noValidate onSubmit={submit} aria-describedby="cko-privacy">
          <ErrorSummary ref={summaryRef} errors={errors} />

          <section className="cko__step" aria-labelledby="cko-account-h">
            <h2 className="cko__step-h" id="cko-account-h">
              <span className="cko__n" aria-hidden="true">
                1
              </span>
              Account
            </h2>
            {signedIn ? (
              <div className="cko__acct">
                <UserRound width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
                <p>
                  Signed in to the demo as <b>{account?.name}</b>
                  <span className="cko__acct-mail">{account?.email}</span>
                </p>
                <button
                  type="button"
                  className="cline__act"
                  onClick={() => {
                    demoAccountStore.write(null);
                    setDraft(EMPTY_DRAFT);
                  }}
                >
                  Sign out of demo
                </button>
              </div>
            ) : (
              <div className="cko__signin">
                <p>
                  {account && !account.verified
                    ? `Your demo account (${account.email}) isn’t verified yet. Verify it to continue.`
                    : "Sign in or create an account to continue. A demo order adds nothing to your account’s library or orders, which show sample purchases only. Browsing never needs an account."}
                </p>
                <div className="cko__signin-actions">
                  {account && !account.verified ? (
                    <Link className="btn btn--primary btn--md" href={routes.verifyEmail({ next: routes.checkout() })}>
                      Verify your email
                    </Link>
                  ) : (
                    <>
                      <Link className="btn btn--primary btn--md" href={routes.signIn(routes.checkout())}>
                        Sign in
                      </Link>
                      <Link className="btn btn--outline btn--md" href={routes.signUp(routes.checkout())}>
                        Create account
                      </Link>
                    </>
                  )}
                  {process.env.PC_FIXTURES === "1" ? (
                    <button
                      type="button"
                      className="btn btn--neutral btn--md"
                      onClick={() => {
                        demoAccountStore.write(SAMPLE_STUDENT);
                        focusSoon(() => document.getElementById("co-name"));
                      }}
                    >
                      Use the demo account
                    </button>
                  ) : null}
                </div>
                <p className="sample-note">Demo accounts live in this tab only. No real account is created.</p>
              </div>
            )}
          </section>

          <fieldset className="cko__step" disabled={!signedIn || busy} aria-describedby="cko-details-note">
            <legend className="cko__step-h">
              <span className="cko__n" aria-hidden="true">
                2
              </span>
              Receipt details
            </legend>
            <p className="sample-note" id="cko-details-note">
              Only what a receipt needs. Use made-up details: this demo never sends a receipt.
            </p>
            <div className="cko__fields">
              <TextField
                id="co-name"
                label="Name on the receipt"
                autoComplete="off"
                value={values["co-name"]}
                onChange={(event) => set("name")(event.target.value)}
                error={errorFor("co-name")}
                maxLength={80}
              />
              <TextField
                id="co-email"
                label="Email for the receipt"
                type="email"
                inputMode="email"
                autoComplete="off"
                hint="Example addresses only, such as student@example.com."
                value={values["co-email"]}
                onChange={(event) => set("email")(event.target.value)}
                error={errorFor("co-email")}
                maxLength={120}
              />
            </div>
          </fieldset>

          <fieldset className="cko__step" disabled={!signedIn || busy}>
            <legend className="cko__step-h">
              <span className="cko__n" aria-hidden="true">
                3
              </span>
              Delivery
            </legend>
            {printed ? (
              <>
                <p className="cko__warn">
                  <AlertTriangle width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  <span>
                    Your cart has a printed copy (prototype scenario). Physical products, shipping costs, regions and
                    delivery times are not decided, so this step is a layout only.
                  </span>
                </p>
                <div className="cko__fields cko__fields--2">
                  <TextField
                    id="co-recipient"
                    label="Recipient"
                    autoComplete="off"
                    value={values["co-recipient"]}
                    onChange={(event) => set("recipient")(event.target.value)}
                    error={errorFor("co-recipient")}
                    maxLength={80}
                  />
                  <TextField
                    id="co-address"
                    label="Address"
                    autoComplete="off"
                    value={values["co-address"]}
                    onChange={(event) => set("address")(event.target.value)}
                    error={errorFor("co-address")}
                    maxLength={160}
                  />
                  <TextField
                    id="co-city"
                    label="Town or city"
                    autoComplete="off"
                    value={values["co-city"]}
                    onChange={(event) => set("city")(event.target.value)}
                    error={errorFor("co-city")}
                    maxLength={80}
                  />
                  <TextField
                    id="co-postcode"
                    label="Postal code"
                    optional
                    autoComplete="off"
                    value={values["co-postcode"]}
                    onChange={(event) => set("postcode")(event.target.value)}
                    maxLength={20}
                  />
                  <TextField
                    id="co-country"
                    label="Country or region"
                    autoComplete="off"
                    value={values["co-country"]}
                    onChange={(event) => set("country")(event.target.value)}
                    error={errorFor("co-country")}
                    maxLength={60}
                  />
                </div>
              </>
            ) : (
              <p className="cko__info">
                <Info width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                <span>
                  Nothing to deliver: everything in your cart is digital, so no address is needed. How digital items are
                  delivered (library, download or both) is not decided.
                </span>
              </p>
            )}
          </fieldset>

          <fieldset className="cko__step" disabled={!signedIn || busy}>
            <legend className="cko__step-h">
              <span className="cko__n" aria-hidden="true">
                4
              </span>
              Payment
            </legend>
            <div className="cko__pay">
              <p className="cko__pay-h">
                <CreditCard width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
                Payment provider not chosen
                <span className="tag tag--amber">Placeholder</span>
              </p>
              <p className="cko__pay-p">
                There are no card, bank or wallet fields: this prototype never collects payment details. When a provider is
                approved, its secure form goes here.
              </p>
              <fieldset className="cko__outcomes">
                <legend>
                  Demo outcome <span className="tag">Prototype</span>
                </legend>
                {OUTCOMES.map((option) => (
                  <label key={option.id} className="cko__outcome">
                    <input
                      type="radio"
                      name="demo-outcome"
                      value={option.id}
                      checked={outcome === option.id}
                      onChange={() => {
                        setOutcome(option.id);
                        if (phase === "failed") setPhase("idle");
                      }}
                    />
                    <span>
                      <b>{option.label}</b>
                      <small>{option.hint}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              {outcome === "unavailable" ? (
                <p className="cko__alert" role="alert">
                  <AlertTriangle width={18} height={18} strokeWidth={2} aria-hidden="true" />
                  <span>
                    Payment is unavailable right now (demo state). Nothing has been charged and your cart is kept. Try
                    again later.
                  </span>
                </p>
              ) : null}
            </div>
          </fieldset>

          <section className="cko__step cko__review" aria-labelledby="cko-review-h">
            <h2 className="cko__step-h" id="cko-review-h">
              <span className="cko__n" aria-hidden="true">
                5
              </span>
              Review and place the demo order
            </h2>
            <ul className="cko__terms">
              <li>
                <b>One-time payment of {totalText}</b> (sample amount in {SAMPLE_CURRENCY}). Nothing is charged in this
                demo.
              </li>
              {proPackage ? (
                <li>
                  <b>Pro, {proPackage.name}</b>: access until <b>{formatDay(proPackage.accessUntil)}</b>, that day included,
                  whenever you buy it. It starts when payment is confirmed (proposed) and <b>never renews automatically</b>.
                </li>
              ) : null}
              {hasCourseItem(items) ? <li>Courses: how long course access lasts is not decided.</li> : null}
              <li>
                Refunds are not decided. See the <Link href={routes.legal("refunds")}>refund policy draft</Link>.
              </li>
            </ul>

            {phase === "failed" ? (
              <div className="cko__alert cko__alert--fail" role="alert" tabIndex={-1} ref={failRef}>
                <AlertTriangle width={18} height={18} strokeWidth={2} aria-hidden="true" />
                <span>
                  <b>The demo payment didn&rsquo;t go through.</b> Nothing was charged and your cart is kept. Try again, or
                  choose another demo outcome.
                </span>
              </div>
            ) : null}

            <button
              type="submit"
              className="btn btn--primary btn--block cko__place"
              disabled={cannotPay}
              aria-disabled={busy || undefined}
              aria-describedby={reason ? "cko-reason" : undefined}
            >
              <Lock width={18} height={18} strokeWidth={2} aria-hidden="true" />
              {busy ? "Processing demo payment…" : phase === "failed" ? `Try again · ${totalText}` : `Place demo order · ${totalText}`}
            </button>
            {reason ? (
              <p className="cko__reason" id="cko-reason">
                {reason}
              </p>
            ) : null}
            <p className="cko__status" role="status">
              {busy ? "Simulating payment processing. Nothing is being charged." : ""}
            </p>
            <p className="sample-note" id="cko-privacy">
              Nothing you type here leaves this browser tab: no network request is made.
            </p>
          </section>
        </form>

        <aside className="cko__aside" aria-labelledby="cko-sum-h">
          <div className="cko__sum">
            <h2 className="cartp__sum-h" id="cko-sum-h">
              Order summary
            </h2>
            <OrderSummary items={items} owned={owned} scope="desk" />
            <SampleAmountsNote items={items} />
          </div>
        </aside>
      </div>
    </div>
  );
}
