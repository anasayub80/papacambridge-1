"use client";

import { CartLine } from "@/components/cart/cart-line";
import { OrderTotals, SampleAmountsNote } from "@/components/cart/order-totals";
import { ErrorSummary, focusSoon, TextField, type FormErrorItem } from "@/components/forms/fields";
import { useCart } from "@/context/cart-provider";
import { CART_RULES, demoEmailError, formatUsd, isDemoEmail, isEmailShaped, spokenSampleAmount, spokenUsd } from "@/data/commerce";
import { SAMPLE_TODAY } from "@/data/pro-sessions";
import { type PrototypeCartItem } from "@/lib/cart-model";
import {
  demoOrderReference,
  hasCourseItem,
  hasPricedLine,
  hasPrintedItems,
  needsReselection,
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
import { planDemoReference, planTermsText, type DemoPlanSnapshot } from "@/lib/plan-checkout";
import { routes } from "@/lib/routes";
import { useHydrated } from "@/lib/tab-store";
import { EmptyState } from "@papacambridge/ui";
import { AlertTriangle, CreditCard, Info, LoaderCircle, Lock, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

/** How long the simulated processing state shows. Labelled as a simulation; never a real wait. */
export const DEMO_PROCESSING_MS = 1200;

export type DemoOutcome = "approve" | "decline" | "cancel" | "unavailable";

const OUTCOMES: ReadonlyArray<{ id: DemoOutcome; label: string; hint: string }> = [
  { id: "approve", label: "Demo payment succeeds", hint: "Shows the demo confirmation. Nothing is charged." },
  { id: "decline", label: "Demo payment fails", hint: "Shows the failure message and Try again." },
  { id: "cancel", label: "Demo payment cancelled", hint: "Shows what students see if they cancel at the payment step." },
  { id: "unavailable", label: "Payment unavailable", hint: "Shows what students see if payments are down." },
];

type FieldId = "co-name" | "co-email" | "co-guardian" | "co-recipient" | "co-address" | "co-city" | "co-postcode" | "co-country";

interface Draft {
  name: string | null;
  email: string | null;
  /** A plan checkout's optional parent or guardian address (Phase 1D.3B prototype). */
  guardian: string;
  recipient: string;
  address: string;
  city: string;
  postcode: string;
  country: string;
}

const EMPTY_DRAFT: Draft = { name: null, email: null, guardian: "", recipient: "", address: "", city: "", postcode: "", country: "" };

/**
 * A plan checkout's optional parent or guardian address (Phase 1D.3B prototype, G25): empty is fine;
 * a typed one must be an example address and not the student's own. Kept here so a build without the
 * Parent / Guardian prototype drops it with the field.
 */
function guardianFieldProblem(value: string, own: string | null): string | null {
  const address = value.trim();
  if (!address) return null;
  if (!isEmailShaped(address)) return "Enter an email address in the format name@example.com.";
  if (!isDemoEmail(address)) return "This demo only accepts example addresses, such as parent@example.com. Please don't use a real email.";
  if (own && address.toLowerCase() === own.trim().toLowerCase()) return "Enter your parent’s or guardian’s address, not your own.";
  return null;
}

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

/**
 * A Student Plan demo's summary (fixture environment only, Batch 5): the plan for its board and level
 * at its confirmed price, the included variant, any additional variants and shop products at their
 * sample prices (with the chosen options), and the total, a demo total when a sample price is in it.
 */
export function PlanOrderSummary({ plan, changeHref }: { plan: DemoPlanSnapshot; changeHref?: string }) {
  return (
    <>
      <ul className="plines">
        {plan.lines.map((line) => (
          <li key={line.id} className="plines__row">
            <span className="plines__name">
              <b>{line.label}</b>
              {line.kind === "plan" ? (
                <small>
                  {plan.boardCode} {plan.levelName} · {planTermsText(plan)}
                </small>
              ) : line.detail ? (
                <small>{line.detail}</small>
              ) : null}
              {/* An included variant isn't charged: it is sample data, not a sample price. */}
              {line.sample ? <span className="tag tag--amber">{line.amount === null ? "Sample" : "Sample price"}</span> : null}
            </span>
            <span className="plines__amount pc-tabular">
              {line.amount === null ? (
                "Included"
              ) : (
                <>
                  <span aria-hidden="true">{line.amount < 0 ? `−${formatUsd(-line.amount)}` : formatUsd(line.amount)}</span>
                  <span className="sr-only">
                    {line.amount < 0 ? `minus ${spokenUsd(-line.amount)}` : line.sample ? spokenSampleAmount(line.amount) : spokenUsd(line.amount)}
                  </span>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
      <dl className="otot">
        <div>
          <dt>Taxes and discounts</dt>
          <dd>Not decided</dd>
        </div>
        <div className="otot__total">
          <dt>
            {plan.sampleTotal ? "Demo total" : "Total"}
            {plan.sampleTotal ? <span className="tag tag--amber">Sample</span> : null}
          </dt>
          <dd className="pc-tabular">
            <span aria-hidden="true">{formatUsd(plan.total)}</span>
            <span className="sr-only">{plan.sampleTotal ? spokenSampleAmount(plan.total) : spokenUsd(plan.total)}</span>
          </dd>
        </div>
      </dl>
      {changeHref ? (
        <p className="cko__edit">
          <Link className="link-arrow" href={changeHref}>
            Change plan or add-ons
          </Link>
        </p>
      ) : null}
    </>
  );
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
 * The demo checkout (Phase 1A.7B; US dollars and Student Plans since Batch 5): account, receipt
 * details, delivery only for printed copies, a payment step that is a labelled placeholder (no
 * provider is chosen and no card, bank or wallet details exist anywhere in the form), and Place demo
 * order with simulated processing, failure and retry. On success it saves a demo order in this tab
 * and opens the demo confirmation; it never charges, creates an order, sends an email or grants
 * access. Nothing is sent over the network.
 *
 * With `plan` (fixture environment only), it checks out that Student Plan choice instead of the cart:
 * the cart is left as it is, there is nothing to deliver, and no plan is activated.
 */
export function CheckoutFlow({ plan }: { plan?: { readonly snapshot: DemoPlanSnapshot; readonly changeHref: string; readonly here: string } } = {}) {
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

  if (!plan && items.length === 0) {
    return (
      <div className="cko-empty">
        <h1 className="cko__h1">Checkout</h1>
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.75} />}
          title="Your cart is empty"
          description="There is nothing to check out. Add a product or a course first."
          action={
            <>
              <Link href={routes.products()} className="btn btn--outline btn--sm">
                Browse products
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
  const blocked = !plan && CART_RULES.ownedItems === "block-checkout" && items.some((item) => owned.has(item.id));
  const printed = !plan && hasPrintedItems(items);
  const total = plan ? plan.snapshot.total : sampleSubtotal(items);
  // No priced line (an ordinary build has none): no amount at all, never "$0.00" (Batch 5, QA-43).
  const priced = plan ? true : hasPricedLine(items);
  const totalText = priced ? formatUsd(total) : null;
  // Checked again here, not only in the cart: every line must be one that can be bought as it is.
  const stale = !plan && items.some((item) => needsReselection(item));
  const here = plan ? plan.here : routes.checkout();
  const kept = plan ? "plan choice" : "cart";
  // Steps: a plan has nothing to deliver, so it has no Delivery step.
  const step = plan ? { account: 1, details: 2, payment: 3, review: 4 } : { account: 1, details: 2, delivery: 3, payment: 4, review: 5 };
  const values: Record<FieldId, string> = {
    "co-name": draft.name ?? account?.name ?? "",
    "co-email": draft.email ?? account?.email ?? "",
    "co-guardian": draft.guardian,
    "co-recipient": draft.recipient,
    "co-address": draft.address,
    "co-city": draft.city,
    "co-postcode": draft.postcode,
    "co-country": draft.country,
  };
  // Phase 1D.3B, owner decision G25 (prototype only, with the Parent / Guardian prototype): a plan
  // checkout may name a parent or guardian, invited only after a successful payment.
  const guardianProblem =
    (process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1") && plan
      ? guardianFieldProblem(values["co-guardian"], account?.email ?? null)
      : null;
  const errors = submitted ? [...validate(values, printed), ...(guardianProblem ? [{ id: "co-guardian", message: guardianProblem }] : [])] : [];
  const errorFor = (id: FieldId) => errors.find((error) => error.id === id)?.message ?? null;
  const busy = phase === "processing";
  const cannotPay = !signedIn || blocked || stale || outcome === "unavailable";
  const reason = !signedIn
    ? "Sign in or use the demo account first (step 1)."
    : stale
      ? "Update or remove the lines in your cart that can’t be bought as they are first."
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
    if (found.length > 0 || guardianProblem) {
      setPhase("idle");
      focusSoon(() => summaryRef.current);
      return;
    }
    if (cannotPay) return;
    setPhase("processing");
    const chosen = outcome;
    const snapshot = [...items];
    const planSnapshot = plan?.snapshot ?? null;
    const guardianAddress = values["co-guardian"].trim();
    const studentName = account?.name ?? values["co-name"].trim();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      // Declined and cancelled both leave the order unplaced, with Try again; the message says which.
      if (chosen === "decline" || chosen === "cancel") {
        setPhase("failed");
        focusSoon(() => failRef.current);
        return;
      }
      setPhase("done");
      if (planSnapshot) {
        // A plan demo: nothing is activated, and the cart is left exactly as it was.
        const ref = planDemoReference(planSnapshot);
        demoOrderStore.write({ kind: "plan", ref, plan: planSnapshot, date: SAMPLE_TODAY });
        // Only now, after the payment succeeded: at most one guardian invitation for this purchase.
        if ((process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1") && guardianAddress) {
          const purchase = {
            paid: true,
            ref,
            address: guardianAddress,
            day: SAMPLE_TODAY,
            student: studentName,
            boardCode: planSnapshot.boardCode,
            levelName: planSnapshot.levelName,
          };
          void import("@/lib/guardian-invitation").then((module) => module.recordPurchase(purchase));
        }
      } else {
        demoOrderStore.write({ ref: demoOrderReference(snapshot), items: snapshot, total: sampleSubtotal(snapshot), date: SAMPLE_TODAY });
        clearCart();
      }
      router.push(routes.checkoutConfirmation());
    }, DEMO_PROCESSING_MS);
  }

  return (
    <div className="cko">
      <div className="cko__head">
        <h1 className="cko__h1">Checkout</h1>
        <p className="cko__lede">
          {plan ? (
            <>
              A demo of how buying a Student Plan will work. <b>No payment is taken</b>, no order is created and no plan is
              activated.
            </>
          ) : (
            <>
              A demo of how buying will work. <b>No payment is taken</b>, no order is created and no access is granted.
            </>
          )}
        </p>
      </div>

      {/* Phones and tablets: the summary first, collapsed, with the total in its label. */}
      <details className="cko__mob">
        <summary>
          <span>
            Order summary <span className="pc-tabular">({plan ? 1 : items.length})</span>
          </span>
          <b className="pc-tabular">{totalText ?? "No amount"}</b>
        </summary>
        <div className="cko__mob-body">
          {plan ? <PlanOrderSummary plan={plan.snapshot} changeHref={plan.changeHref} /> : <OrderSummary items={items} owned={owned} scope="mob" />}
        </div>
      </details>

      <div className="cko__grid">
        <form className="cko__form" noValidate onSubmit={submit} aria-describedby="cko-privacy" aria-busy={busy || undefined}>
          <ErrorSummary ref={summaryRef} errors={errors} />

          <section className="cko__step" aria-labelledby="cko-account-h">
            <h2 className="cko__step-h" id="cko-account-h">
              <span className="cko__n" aria-hidden="true">
                {step.account}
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
                    <Link className="btn btn--primary btn--md" href={routes.verifyEmail({ next: here })}>
                      Verify your email
                    </Link>
                  ) : (
                    <>
                      <Link className="btn btn--primary btn--md" href={routes.signIn(here)}>
                        Sign in
                      </Link>
                      <Link className="btn btn--outline btn--md" href={routes.signUp(here)}>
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
                {step.details}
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
              {(process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1") && plan ? (
                <TextField
                  id="co-guardian"
                  label="Parent or guardian email"
                  optional
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  hint="After you pay, we’ll invite them to see how you’re doing. They see nothing until they confirm this address and accept, and you choose what they see. Example addresses only, such as parent@example.com."
                  value={values["co-guardian"]}
                  onChange={(event) => set("guardian")(event.target.value)}
                  error={errorFor("co-guardian")}
                  maxLength={120}
                />
              ) : null}
            </div>
          </fieldset>

          {plan ? null : (
            <fieldset className="cko__step" disabled={!signedIn || busy}>
              <legend className="cko__step-h">
                <span className="cko__n" aria-hidden="true">
                  {step.delivery}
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
          )}

          <fieldset className="cko__step" disabled={!signedIn || busy}>
            <legend className="cko__step-h">
              <span className="cko__n" aria-hidden="true">
                {step.payment}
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
                    Payment is unavailable right now (demo state). Nothing has been charged and your {kept} is kept. Try
                    again later.
                  </span>
                </p>
              ) : null}
            </div>
          </fieldset>

          <section className="cko__step cko__review" aria-labelledby="cko-review-h">
            <h2 className="cko__step-h" id="cko-review-h">
              <span className="cko__n" aria-hidden="true">
                {step.review}
              </span>
              Review and place the demo order
            </h2>
            <ul className="cko__terms">
              {plan ? (
                <>
                  <li>
                    <b>
                      {plan.snapshot.planName} plan for {plan.snapshot.boardCode} {plan.snapshot.levelName}:{" "}
                      {plan.snapshot.sampleTotal ? "demo total" : "total"} {totalText}
                    </b>
                    {plan.snapshot.sampleTotal ? " (includes sample add-on prices)" : ""}. Nothing is charged in this demo.
                  </li>
                  <li>{planTermsText(plan.snapshot)}.</li>
                  <li>No plan is activated: a demo order adds nothing to your account, My Library or orders.</li>
                  {(process.env.NODE_ENV !== "production" || process.env.PC_PARENT_PROTOTYPE === "1") && values["co-guardian"].trim() && !guardianProblem ? (
                    <li>
                      After the payment succeeds, {values["co-guardian"].trim()} is invited to the Parent / Guardian portal. If it fails, no
                      one is invited. No email is sent in this demo.
                    </li>
                  ) : null}
                </>
              ) : (
                <li>
                  {totalText ? (
                    <>
                      <b>One-time payment of {totalText}</b> (sample prices in US dollars). Nothing is charged in this demo.
                    </>
                  ) : (
                    <>
                      <b>No amount:</b> nothing in your cart can be bought yet. Nothing is charged in this demo.
                    </>
                  )}
                </li>
              )}
              {!plan && hasCourseItem(items) ? <li>Courses: how long course access lasts is not decided.</li> : null}
              <li>
                Refunds are not decided. See the <Link href={routes.legal("refunds")}>refund policy draft</Link>.
              </li>
            </ul>

            {phase === "failed" ? (
              <div className="cko__alert cko__alert--fail" role="alert" tabIndex={-1} ref={failRef}>
                <AlertTriangle width={18} height={18} strokeWidth={2} aria-hidden="true" />
                {outcome === "cancel" ? (
                  <span>
                    <b>The demo payment was cancelled.</b> Nothing was charged and your {kept} is kept. Try again when
                    you&rsquo;re ready, or choose another demo outcome.
                  </span>
                ) : (
                  <span>
                    <b>The demo payment didn&rsquo;t go through.</b> Nothing was charged and your {kept} is kept. Try again,
                    or choose another demo outcome.
                  </span>
                )}
              </div>
            ) : null}

            <button
              type="submit"
              className="btn btn--primary btn--block cko__place"
              disabled={cannotPay}
              aria-disabled={busy || undefined}
              aria-describedby={reason ? "cko-reason" : undefined}
            >
              {busy ? (
                <LoaderCircle className="cko__spin" width={18} height={18} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Lock width={18} height={18} strokeWidth={2} aria-hidden="true" />
              )}
              {busy
                ? "Processing demo payment…"
                : `${phase === "failed" ? "Try again" : "Place demo order"}${totalText ? ` · ${totalText}` : ""}`}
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
            {plan ? (
              <>
                <PlanOrderSummary plan={plan.snapshot} changeHref={plan.changeHref} />
                <div className="otot__notes">
                  <p>
                    Prices in US dollars. The plan price is the {plan.snapshot.planName} price
                    {plan.snapshot.sampleTotal ? "; Predicted Papers add-on prices are samples for this demo" : ""}. Nothing is ever
                    charged.
                  </p>
                </div>
              </>
            ) : (
              <>
                <OrderSummary items={items} owned={owned} scope="desk" />
                <SampleAmountsNote priced={priced} />
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
