import { describe, expect, it } from "vitest";
import { resourceAccess, type PlanHolding, type ResourceRef } from "./resource-access";

const PREDICTED: ResourceRef = { id: "caie-igcse-mathematics-0580-predicted-papers", board: "caie", qualification: "igcse", inPlan: true };
const plan = (state: PlanHolding["state"], board: PlanHolding["board"] = "caie", qualification = "igcse"): PlanHolding => ({ state, board, qualification });

describe("resourceAccess (owner brief, 14 Dec 2026)", () => {
  it("shows a signed-out visitor the free preview with both ways to get it, and no invented preview size", () => {
    expect(resourceAccess({ signedIn: false, owned: [PREDICTED.id], plan: plan("active") }, PREDICTED)).toEqual({ state: "preview", previewLimit: null, offerPlan: true, planNote: null });
  });

  it("shows a free student the preview", () => {
    expect(resourceAccess({ signedIn: true, owned: [], plan: null }, PREDICTED).state).toBe("preview");
  });

  it("opens a resource bought on its own, even after the plan ended", () => {
    expect(resourceAccess({ signedIn: true, owned: [PREDICTED.id], plan: null }, PREDICTED).state).toBe("owned");
    expect(resourceAccess({ signedIn: true, owned: [PREDICTED.id], plan: plan("expired") }, PREDICTED).state).toBe("owned");
  });

  it("opens it with a running plan for the same board and level only", () => {
    expect(resourceAccess({ signedIn: true, owned: [], plan: plan("active") }, PREDICTED).state).toBe("plan");
    expect(resourceAccess({ signedIn: true, owned: [], plan: plan("expiring") }, PREDICTED).state).toBe("plan");
    expect(resourceAccess({ signedIn: true, owned: [], plan: plan("active", "edexcel") }, PREDICTED)).toMatchObject({ state: "preview", planNote: "other-board" });
    expect(resourceAccess({ signedIn: true, owned: [], plan: plan("active", "caie", "o-level") }, PREDICTED)).toMatchObject({ state: "preview", planNote: "other-level" });
  });

  it("locks it again when the plan expired, and never through a plan that doesn't include it", () => {
    expect(resourceAccess({ signedIn: true, owned: [], plan: plan("expired") }, PREDICTED)).toMatchObject({ state: "preview", planNote: "expired", offerPlan: true });
    expect(resourceAccess({ signedIn: true, owned: [], plan: plan("active") }, { ...PREDICTED, inPlan: false })).toMatchObject({ state: "preview", planNote: "not-included", offerPlan: false });
  });
});
