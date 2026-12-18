import type { SampleTopic } from "@/data/topics";
import Link from "next/link";

/** Previous / next topic links at the end of a topic page. */
export function TopicPager({
  previous,
  next,
  href,
}: {
  previous?: SampleTopic;
  next?: SampleTopic;
  href: (topic: SampleTopic) => string;
}) {
  if (!previous && !next) return null;
  return (
    <nav className="tpager" aria-label="Other topics">
      {previous ? (
        <Link href={href(previous)} className="tpager__link">
          <span className="tpager__dir">Previous topic</span>
          <span className="tpager__name">{previous.name}</span>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={href(next)} className="tpager__link tpager__link--next">
          <span className="tpager__dir">Next topic</span>
          <span className="tpager__name">{next.name}</span>
        </Link>
      ) : null}
    </nav>
  );
}
