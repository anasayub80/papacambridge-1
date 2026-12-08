import type { SampleTopic } from "@/data/topics";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

/** Numbered topic rows (topical papers, revision notes). One link per topic. */
export function TopicList({
  topics,
  label,
  href,
  detail,
}: {
  topics: readonly SampleTopic[];
  label: string;
  href: (topic: SampleTopic) => string;
  detail: (topic: SampleTopic) => string;
}) {
  return (
    <ol className="rows tlist" aria-label={label}>
      {topics.map((topic, index) => (
        <li key={topic.slug}>
          <Link href={href(topic)} className="row-link">
            <span className="tlist__num pc-tabular" aria-hidden="true">
              {index + 1}
            </span>
            <span className="row-link__txt">
              <span className="row-link__title">{topic.name}</span>
              <span className="row-link__sub">{detail(topic)}</span>
            </span>
            <ChevronRight className="runs__go" width={20} height={20} strokeWidth={2} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ol>
  );
}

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
