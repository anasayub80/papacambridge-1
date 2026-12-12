import { resourceSubjectsRoute } from "@/components/discovery/resource-browse";

/** One level's subjects for topical papers, each opening that subject's page (`resource-browse.tsx`). */
const route = resourceSubjectsRoute("topical-papers");

export const dynamicParams = false;
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
