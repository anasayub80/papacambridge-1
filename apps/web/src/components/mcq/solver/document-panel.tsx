"use client";

import type { ToolSettings } from "@/components/workspace/annotations/annotation-layer";
import { ViewerPane, type PaneRequest, type WorkspaceDoc } from "@/components/workspace/viewer-pane";
import type { DocKind } from "@/data/past-papers";
import { useRadioGroup } from "@papacambridge/ui";

/*
 * The paper's documents inside the MCQ workspace (Phase 1B.3), using the reader's own pane (one PDF
 * engine, loaded lazily with this module). Annotation keys match the reader's, so marks made in
 * either place appear in both. In an exam before submission only the question paper is offered.
 */

const READ_ONLY: ToolSettings = { tool: null, color: "red", width: 1 };

export default function DocumentPanel({
  docs,
  current,
  onCurrentChange,
  request,
}: {
  docs: readonly WorkspaceDoc[];
  current: DocKind;
  onCurrentChange: (kind: DocKind) => void;
  request: PaneRequest | null;
}) {
  const kinds = docs.map((doc) => doc.kind);
  const radio = useRadioGroup({ values: kinds, value: current, onChange: onCurrentChange });
  const leading =
    docs.length > 1 ? (
      <div className="ws-switch" role="radiogroup" aria-label="Document">
        {docs.map((doc) => (
          <button key={doc.kind} type="button" className="ws-switch__opt" {...radio(doc.kind)} onClick={() => onCurrentChange(doc.kind)}>
            <span>{doc.short}</span>
            <span className="sr-only">{doc.label}</span>
          </button>
        ))}
      </div>
    ) : null;
  return (
    <div className="mqdoc">
      <ViewerPane
        docs={docs}
        current={current}
        leading={leading}
        active
        onActivate={() => {}}
        settings={READ_ONLY}
        dimmed={false}
        request={request}
        onFallback={onCurrentChange}
        simulateError={false}
        name="Paper documents"
      />
    </div>
  );
}
