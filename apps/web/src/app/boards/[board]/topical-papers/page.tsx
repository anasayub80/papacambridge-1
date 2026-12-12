import { resourceLevelsRoute } from "@/components/discovery/resource-browse";

/** The board's levels for topical papers, each opening its subjects (`resource-browse.tsx`). */
const route = resourceLevelsRoute("topical-papers");

export const dynamicParams = false;
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
