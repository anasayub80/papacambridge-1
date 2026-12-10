import { runningPass } from "@/data/learner-access";
import type { AccessStateId } from "@/data/pro-sessions";
import type { VideoAccessRoute, VideoResource } from "@/data/video/model";

/*
 * Who may watch a video, as the prototype shows it (Phase 1B.6). Display only: it decides which
 * state a page shows (open, locked, unavailable) and grants nothing. Production checks access on
 * the server before any media is sent, through short-lived signed links (BLUEPRINT, Phase 5–6).
 *
 * A video can be open through several routes; each keeps its own source, so a bought course never
 * reads as Pro and Pro ending never touches a bought course:
 *  - "purchase": a lesson of a course the student bought (sample purchases only);
 *  - "pro": a Pro benefit while a sample pass runs (ending soon included);
 *  - "pro-included": a course Pro would include. Which crash courses Pro includes is NOT decided:
 *    only one labelled sample course uses this route, and no video is open through it.
 * Nothing is granted automatically, and no free preview allowance is invented: Free and ended
 * passes see the locked state with the reason and the way back.
 */

export type VideoSource = "pro" | "purchase" | "pro-included";

export interface VideoViewer {
  readonly signedIn: boolean;
  readonly accessState: AccessStateId;
  /** Courses bought (sample purchases), by slug. */
  readonly purchased: ReadonlySet<string>;
  /** Courses shown as included with Pro (the labelled sample), by slug. Open only while a pass runs. */
  readonly proIncluded: ReadonlySet<string>;
}

export type VideoAccess =
  | { readonly status: "checking" }
  | { readonly status: "open"; readonly source: VideoSource; readonly label: string; readonly course: string | null }
  | {
      readonly status: "locked";
      readonly reason: "guest" | "free" | "expired";
      readonly label: string;
      /** A separately sold course that also contains it, if any (bought apart from Pro). */
      readonly course: string | null;
      /** Whether Pro would open it. */
      readonly pro: boolean;
    }
  | { readonly status: "unavailable"; readonly label: string };

export const SOURCE_LABELS: Readonly<Record<VideoSource, string>> = {
  purchase: "In your course",
  pro: "Included with Pro",
  "pro-included": "Included with Pro · sample",
};

const courseRoutes = (video: Pick<VideoResource, "access">) =>
  video.access.filter((route): route is Extract<VideoAccessRoute, { kind: "course" }> => route.kind === "course");

/** The state one viewer sees for one video. `null` viewer = the session is still being read. */
export function videoAccess(video: Pick<VideoResource, "access" | "availability">, viewer: VideoViewer | null): VideoAccess {
  if (video.availability !== "published") return { status: "unavailable", label: "No longer available" };
  if (!viewer) return { status: "checking" };
  const courses = courseRoutes(video);
  const pro = video.access.some((route) => route.kind === "pro");
  // A bought course first: it doesn't end with Pro.
  const bought = viewer.signedIn ? courses.find((route) => viewer.purchased.has(route.course)) : undefined;
  if (bought) return { status: "open", source: "purchase", label: SOURCE_LABELS.purchase, course: bought.course };
  const running = viewer.signedIn && runningPass(viewer.accessState);
  if (running && pro) return { status: "open", source: "pro", label: SOURCE_LABELS.pro, course: null };
  const included = running ? courses.find((route) => viewer.proIncluded.has(route.course)) : undefined;
  if (included) return { status: "open", source: "pro-included", label: SOURCE_LABELS["pro-included"], course: included.course };
  const reason = !viewer.signedIn ? "guest" : viewer.accessState === "expired" ? "expired" : "free";
  return {
    status: "locked",
    reason,
    // Only Pro's own videos say Pro; a lesson only a course opens says so.
    label: !pro ? "Course lesson" : reason === "expired" ? "Pro ended" : "Pro",
    course: courses[0]?.course ?? null,
    pro,
  };
}

/** The short tag beside a Watch action: never "Free", never a price. */
export function accessTag(access: VideoAccess): string | null {
  if (access.status === "open" || access.status === "locked" || access.status === "unavailable") return access.label;
  return null;
}
