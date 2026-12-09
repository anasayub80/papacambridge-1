import { routes } from "@/lib/routes";
import Link from "next/link";

/** An unknown learner page (for example a subject that doesn't exist), inside the shell. */
export default function LearnerNotFound() {
  return (
    <div className="lpage">
      <div className="lgate">
        <h1 className="lgate__title">We couldn&rsquo;t find that page</h1>
        <p>The link may be out of date, or the subject isn&rsquo;t in this prototype&rsquo;s sample list.</p>
        <div className="ph__ctas">
          <Link className="btn btn--primary btn--md" href={routes.learn()}>
            Go to Home
          </Link>
          <Link className="btn btn--neutral btn--md" href={routes.learnSubjects()}>
            My subjects
          </Link>
        </div>
      </div>
    </div>
  );
}
