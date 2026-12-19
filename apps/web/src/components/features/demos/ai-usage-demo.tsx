"use client";

import "@/app/features/demos/ai-usage.css";
import type { AiUsageDemoSetup } from "@/data/features/ai-usage-demo";
import type { StudentPlanId } from "@/data/student-plans";
import { useRadioGroup } from "@papacambridge/ui";
import { Check, ChevronRight, Minus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

/*
 * AI across the Student Plans: choose a plan to see its AI usage level (a relative meter, as the
 * plans compare their limits with each other and state no numbers) and which AI tools it includes.
 * The plans' own data (`aiUsageDemoSetup`); nothing is stored, chosen or bought here.
 */
export default function AiUsageDemo({ setup }: { setup: AiUsageDemoSetup }) {
  const [planId, setPlanId] = useState<StudentPlanId>(setup.initial);
  const plan = setup.plans.find((item) => item.id === planId) ?? setup.plans[0]!;
  const radio = useRadioGroup({ values: setup.plans.map((item) => item.id), value: planId, onChange: setPlanId });
  const highest = plan.step === setup.steps;

  return (
    <div className="fl-aiu">
      <div className="fl-aiu__bar">
        <p className="fl-aiu__title">
          <span>AI across the Student Plans</span>
          <small>From each plan’s own list of benefits</small>
        </p>
      </div>
      <div className="fl-aiu__body">
        <div className="fl-aiu__pick">
          <div>
            <p className="fl-aiu__label" id="fl-aiu-plans">
              Choose a plan
            </p>
            <div role="radiogroup" aria-labelledby="fl-aiu-plans" className="fl-aiu__plans">
              {setup.plans.map((item) => (
                <button key={item.id} type="button" className="fl-aiu__plan" {...radio(item.id)} onClick={() => setPlanId(item.id)}>
                  {item.name}
                </button>
              ))}
            </div>
          </div>

          <div className="fl-aiu__level" aria-live="polite">
            <p className="fl-aiu__label">AI usage on {plan.name}</p>
            <h3>{plan.level ?? "The plan’s AI usage limit"}</h3>
            <p className="fl-aiu__detail">{plan.detail}</p>
            <div className="fl-aiu__meter">
              <span className="sr-only">
                Level {plan.step} of {setup.steps}
                {highest ? ", the highest" : ""}
              </span>
              <span className="fl-aiu__steps" aria-hidden="true">
                {Array.from({ length: setup.steps }, (_, index) => (
                  <span key={index} className={index < plan.step ? "is-on" : undefined} />
                ))}
              </span>
              <span className="fl-aiu__scale" aria-hidden="true">
                <span>Lowest</span>
                <span>Highest</span>
              </span>
            </div>
          </div>
        </div>

        <div className="fl-aiu__tools">
          <h3 className="fl-aiu__label">AI tools in {plan.name}</h3>
          <ul>
            {plan.tools.map((tool) => {
              const body = (
                <>
                  {tool.included ? (
                    <Check className="fl-aiu__yes" width={20} height={20} strokeWidth={2.2} aria-hidden="true" />
                  ) : (
                    <Minus className="fl-aiu__no" width={20} height={20} strokeWidth={2.2} aria-hidden="true" />
                  )}
                  <span className="fl-aiu__tool">
                    {tool.name}
                    <small>
                      {tool.included ? `Included in ${plan.name}` : `Not in ${plan.name}`}
                      {tool.soon ? " · Coming soon" : null}
                    </small>
                  </span>
                </>
              );
              return (
                <li key={tool.id} className={tool.included ? undefined : "is-out"}>
                  {tool.href ? (
                    <Link className="fl-aiu__row" href={tool.href}>
                      {body}
                      <ChevronRight className="fl-aiu__go" width={18} height={18} strokeWidth={2} aria-hidden="true" />
                    </Link>
                  ) : (
                    <span className="fl-aiu__row">{body}</span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="fl-aiu__note">{setup.note}</p>
        </div>
      </div>
    </div>
  );
}
