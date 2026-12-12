import { resourceSubjectsRoute } from "@/components/discovery/resource-browse";

/** One level's subjects for revision notes, each opening that subject's page (`resource-browse.tsx`). */
const route = resourceSubjectsRoute("revision-notes");

export const dynamicParams = false;
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
