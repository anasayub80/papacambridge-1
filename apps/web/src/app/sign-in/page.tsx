import { routes } from "@/lib/routes";
import { ArrowLeft, Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Accounts are not part of the PapaCambridge prototype yet.",
};

/**
 * Honest entry point: accounts do not exist yet, so this page collects nothing and never pretends
 * to sign anyone in. It says what works without an account and links back to studying.
 */
export default function SignInPage() {
  return (
    <section className="ph ph--center pv-page signin" aria-labelledby="signin-heading">
      <div className="wrap ph__grid">
        <div className="ph__copy">
          <p className="ph__meta pv-page__tags">
            <span className="tag tag--amber">Not available yet</span>
          </p>
          <h1 id="signin-heading">Sign in</h1>
          <p className="ph__lede">
            Accounts aren&rsquo;t part of this prototype yet, so there is nothing to sign in to. No details are asked
            for or stored here.
          </p>

          <div className="note pv-page__note">
            <Info width={20} height={20} strokeWidth={1.9} aria-hidden="true" />
            <div>
              <p className="pv-page__note-h">What works without an account</p>
              <p>
                Everything in this prototype: exam boards, past papers and the reader, topical papers, notes,
                syllabuses, timetables and the sample cart.
              </p>
              <p className="pv-page__route">
                Accounts are planned for your study packs, Pro access and saved work. How you will sign in is not
                decided.
              </p>
            </div>
          </div>

          <div className="ph__ctas">
            <Link href={routes.boards()} className="btn btn--primary">
              Browse exam boards
            </Link>
            <Link href="/" className="btn btn--outline">
              <ArrowLeft width={18} height={18} strokeWidth={2} aria-hidden="true" />
              <span>Back to homepage</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
