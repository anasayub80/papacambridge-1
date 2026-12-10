"use client";

import { useLearner } from "@/components/learner/learner-context";
import { PageHead } from "@/components/learner/parts";
import { ContentSkeleton } from "@/components/learner/session-gate";
import { LoadError } from "@/components/progress/parts";
import { useOwnedRecords } from "@/lib/learning/records";
import { planOwner, planRecords } from "@/lib/planner/model";
import { dayParam, localDay } from "@/lib/progress/days";
import { useProgress } from "@/lib/progress/use-progress";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { parseStep, type PlannerEnv } from "./env";
import { PlannerSetup } from "./setup";
import { PlannerWorkspace } from "./workspace";

/**
 * The study planner (Phase 1B.9E/F). Without a plan, or with `?step=`, it shows the setup steps;
 * otherwise the week. Progress, mistakes and completion all come from the same derived evidence as
 * My Progress, so the numbers agree everywhere.
 */
export function PlannerPage() {
  const { profile, accessState } = useLearner();
  const mySubjects = useMemo(() => profile?.subjects ?? [], [profile]);
  const data = useProgress(mySubjects);
  const search = useSearchParams();
  const ready = data.status === "ready" ? data : null;
  // Sample progress gets its own plan, so a reviewer's sample plan never mixes with a real one.
  const owner = ready ? planOwner(ready.owner, ready.sample) : "";
  const plan = useOwnedRecords(planRecords, owner)[0] ?? null;

  const env: PlannerEnv | null = useMemo(
    () =>
      ready
        ? { owner, catalog: ready.catalog, evidence: ready.evidence, access: accessState, today: localDay(ready.now), now: ready.now, sample: ready.sample, mySubjects }
        : null,
    [ready, owner, accessState, mySubjects],
  );

  if (data.status === "error") {
    return (
      <div className="lpage prg pl">
        <PageHead title="Study planner" />
        <LoadError what="Your study plan" retry={data.retry} />
      </div>
    );
  }
  if (!env) return <ContentSkeleton label="Loading your study plan" />;

  const step = parseStep(search?.get("step") ?? null);
  if (step || !plan?.generatedAt) return <PlannerSetup key={`${env.owner}:${plan?.revision ?? 0}:${step === null}`} env={env} plan={plan} step={step ?? "subjects"} />;
  return <PlannerWorkspace env={env} plan={plan} week={dayParam(search?.get("week"))} day={dayParam(search?.get("day"))} />;
}
