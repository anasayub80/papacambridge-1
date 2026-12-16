"use client";

import { TextField } from "@/components/forms/fields";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { nameProblem } from "./accounts";
import { CodeStep } from "./code-step";
import { addressProblem, normalizeAddress } from "./links";
import { portalTitle, PORTAL_NAME } from "./nav-config";
import { useParentUi } from "./parent-context";
import { PageHead, usePortalTitle } from "./parts";

type Step = { readonly name: "address" } | { readonly name: "code"; readonly address: string } | { readonly name: "create"; readonly address: string };

/** Focus the page title when the step changes, as after a route change. */
function useStepFocus(step: unknown) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-page-title]")?.focus());
  }, [step]);
}

/** A new guardian account's one question: the name to show. Shared with the invitation's accept step. */
export function NameField({ value, onChange, error, inputRef }: { value: string; onChange: (value: string) => void; error: string | null; inputRef?: React.Ref<HTMLInputElement> }) {
  return (
    <TextField
      ref={inputRef}
      id="gd-name"
      label="Your name"
      hint="How PapaCambridge greets you. Your child sees it on the link."
      autoComplete="name"
      value={value}
      error={error}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/**
 * S2, guardian sign-in (1D.3B): an email address and a one-time code, no password (owner decision,
 * 16 Dec 2026). The first answer is the same whether or not the address has an account; only after
 * the code proves the address does the page say whether it is new. A verified address with an
 * account signs in to it; one without makes a guardian account, never a second one. Sample service
 * only: nothing is sent, created or saved.
 */
export function GuardianSignIn() {
  const { view, accountFor, signIn, signOut } = useParentUi();
  const router = useRouter();
  const [step, setStep] = useState<Step>({ name: "address" });
  const [address, setAddress] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  useStepFocus(step);
  usePortalTitle(portalTitle(step.name === "create" ? "Create your account" : step.name === "code" ? "Check your email" : "Sign in"));

  if (view.status === "signed-in" && view.guardian) {
    return (
      <div className="gd-linkpage">
        <PageHead eyebrow={PORTAL_NAME} title="You’re signed in" lede={`Signed in as ${view.guardian.name} (${view.guardian.address}).`}>
          <p className="gd-head__cta">
            <Link className="btn btn--primary" href="/parent">
              Go to your children
            </Link>
            <button type="button" className="btn btn--outline" onClick={signOut}>
              Sign out
            </button>
          </p>
        </PageHead>
      </div>
    );
  }

  if (step.name === "code") {
    return (
      <div className="gd-linkpage">
        <PageHead eyebrow="Sign in · Step 2 of 2" title="Check your email" lede={`If ${step.address} can sign in to PapaCambridge as a parent or guardian, we’ve sent it a 6-digit code.`} />
        <CodeStep
          address={step.address}
          onVerified={() => {
            if (accountFor(step.address)) {
              signIn(step.address);
              router.push("/parent");
            } else setStep({ name: "create", address: step.address });
          }}
          onBack={() => setStep({ name: "address" })}
          backLabel="Use another email"
        />
      </div>
    );
  }

  if (step.name === "create") {
    const create = (event: FormEvent) => {
      event.preventDefault();
      const problem = nameProblem(name);
      setError(problem);
      if (problem) {
        field.current?.focus();
        return;
      }
      signIn(step.address, name);
      router.push("/parent");
    };
    return (
      <div className="gd-linkpage">
        <PageHead
          eyebrow={PORTAL_NAME}
          title="Create your account"
          lede={`${step.address} is confirmed. There’s no guardian account for it yet, so we’ll make one. You’ll sign in with a code each time: there’s no password.`}
        />
        <form className="gd-form" noValidate onSubmit={create}>
          <NameField value={name} onChange={setName} error={error} inputRef={field} />
          <div className="gd-form__acts">
            <button type="submit" className="btn btn--primary">
              Create account
            </button>
          </div>
          <p className="gd-note">Prototype: who may hold a guardian account, and the account’s terms, are not decided yet. Nothing is saved.</p>
        </form>
      </div>
    );
  }

  const send = (event: FormEvent) => {
    event.preventDefault();
    const problem = addressProblem(address) ? (address.trim() ? "Enter an email address like name@example.com." : "Enter your email address.") : null;
    setError(problem);
    if (problem) {
      field.current?.focus();
      return;
    }
    setStep({ name: "code", address: normalizeAddress(address) });
  };

  return (
    <div className="gd-linkpage">
      <PageHead eyebrow={PORTAL_NAME} title="Sign in" lede="We’ll email you a one-time code. There’s no password to remember." />
      <form className="gd-form" noValidate onSubmit={send}>
        <TextField
          ref={field}
          id="gd-signin-address"
          label="Email address"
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
        </div>
      </form>
      <p className="gd-note">Got an invitation by email? Open the link in it instead: it confirms your address and links your child in one go.</p>
    </div>
  );
}
