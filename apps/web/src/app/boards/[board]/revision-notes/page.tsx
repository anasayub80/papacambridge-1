import { resourceLevelsRoute } from "@/components/discovery/resource-browse";

/** The board's levels for revision notes, each opening its subjects (`resource-browse.tsx`). */
const route = resourceLevelsRoute("revision-notes");

export const dynamicParams = false;
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
