"use client";

import type { FeatureDemo } from "@/data/features/demo-types";
import { Skeleton } from "@papacambridge/ui";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ComponentType } from "react";

/*
 * A feature page's live demonstration, loaded on its own (brief, Phase 8: "Do not block an entire page
 * while an individual demonstration is loading"). The page's HTML holds a placeholder of the demo's
 * size; the demo's code (the real tool's components and its sample content) loads only once the slot
 * comes within a screen of the viewport, and never on the server.
 */

function Placeholder() {
  return (
    <div className="fl-demo__loading" aria-busy="true">
      <span className="sr-only">Loading the demonstration</span>
      <Skeleton className="fl-demo__skel" />
    </div>
  );
}

/** Each feature's demo component, loaded on its own chunk, taking the setup its page prepared. */
const DEMOS: { readonly [K in FeatureDemo["kind"]]: ComponentType<{ readonly setup: Extract<FeatureDemo, { kind: K }>["setup"] }> } = {
  "mcq-solver": dynamic(() => import("./demos/mcq-solver-demo"), { ssr: false, loading: Placeholder }),
  "ai-usage": dynamic(() => import("./demos/ai-usage-demo"), { ssr: false, loading: Placeholder }),
  "mark-my-answers": dynamic(() => import("./demos/mark-my-answers-demo"), { ssr: false, loading: Placeholder }),
  "write-papers-online": dynamic(() => import("./demos/write-papers-online-demo"), { ssr: false, loading: Placeholder }),
  "ultra-ai-reasoning": dynamic(() => import("./demos/ultra-ai-reasoning-demo"), { ssr: false, loading: Placeholder }),
  "ai-instructor": dynamic(() => import("./demos/ai-instructor-demo"), { ssr: false, loading: Placeholder }),
  "parent-guardian-dashboard": dynamic(() => import("./demos/parent-guardian-dashboard-demo"), { ssr: false, loading: Placeholder }),
  annotation: dynamic(() => import("./demos/annotation-demo"), { ssr: false, loading: Placeholder }),
  "study-assistant": dynamic(() => import("./demos/study-assistant-demo"), { ssr: false, loading: Placeholder }),
  flashcards: dynamic(() => import("./demos/flashcards-demo"), { ssr: false, loading: Placeholder }),
  "track-your-progress": dynamic(() => import("./demos/track-your-progress-demo"), { ssr: false, loading: Placeholder }),
};

export function FeatureDemoSlot({ demo }: { demo: FeatureDemo }) {
  const Demo = DEMOS[demo.kind] as ComponentType<{ readonly setup: FeatureDemo["setup"] }>;
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== "function") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "100% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="fl-demo__slot">
      {near ? <Demo setup={demo.setup} /> : <Placeholder />}
    </div>
  );
}
