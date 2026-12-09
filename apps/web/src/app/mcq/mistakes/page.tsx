import { PageContainer, PageIntro, PrototypeNote } from "@/components/discovery/page-intro";
import { MistakeList } from "@/components/mcq/collections";
import { mcqDirectory } from "@/data/mcq/topics";
import { routes } from "@/lib/routes";
import type { Metadata } from "next";

type Props = PageProps<"/mcq/mistakes">;

export const metadata: Metadata = {
  title: "Your mistakes · multiple-choice practice",
  robots: { index: false },
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const clean = (value: string | undefined, max = 120) => (value && value.length <= max && /^[\w./#-]+$/.test(value) ? value : null);

export default async function McqMistakesPage({ searchParams }: Props) {
  const query = await searchParams;
  const dir = mcqDirectory();
  const subject = clean(first(query.subject));
  const topic = clean(first(query.topic));
  const paper = clean(first(query.paper));
  return (
    <PageContainer>
      <PageIntro
        crumbs={[{ label: "Home", href: "/" }, { label: "Multiple-choice practice", href: routes.mcq() }, { label: "Your mistakes" }]}
        title="Your mistakes"
        description="Questions you got wrong, ready to practise again until you get them right."
      />
      <MistakeList
        dir={dir}
        query={{
          subject: subject && dir.subjects.some((s) => s.key === subject) ? subject : null,
          topic: topic && dir.topicNames[topic] ? topic : null,
          paper: paper && dir.papers[paper] ? paper : null,
          attempt: clean(first(query.attempt), 40),
        }}
      />
      <PrototypeNote />
    </PageContainer>
  );
}
