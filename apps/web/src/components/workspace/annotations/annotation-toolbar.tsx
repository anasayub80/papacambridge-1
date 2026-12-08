"use client";

import { ModalDialog, useRadioGroup } from "@papacambridge/ui";
import {
  Eraser,
  Highlighter,
  MousePointer2,
  PenLine,
  Redo2,
  StickyNote,
  Trash2,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import type { ToolSettings } from "./annotation-layer";
import {
  ANNOTATION_COLORS,
  annotationStore,
  type AnnotationColor,
  type AnnotationDocState,
  type AnnotationTool,
  type SaveStatus,
} from "./store";

type ToolChoice = AnnotationTool | "select";

const TOOLS: ReadonlyArray<{ value: ToolChoice; label: string; Icon: LucideIcon }> = [
  { value: "select", label: "Scroll and select text", Icon: MousePointer2 },
  { value: "pen", label: "Pen", Icon: PenLine },
  { value: "highlighter", label: "Highlighter", Icon: Highlighter },
  { value: "eraser", label: "Eraser", Icon: Eraser },
  { value: "note", label: "Text note", Icon: StickyNote },
];
const TOOL_VALUES = TOOLS.map((tool) => tool.value);

const COLOR_LABELS: Record<AnnotationColor, string> = {
  red: "Red",
  blue: "Blue",
  green: "Green",
  black: "Black",
  yellow: "Yellow",
};

const WIDTHS = [
  { value: "0", label: "Thin" },
  { value: "1", label: "Medium" },
  { value: "2", label: "Thick" },
] as const;
const WIDTH_VALUES = WIDTHS.map((width) => width.value);

const STATUS_TEXT: Record<SaveStatus, string> = {
  empty: "No annotations yet",
  draft: "Unsaved changes",
  saved: "Saved in this tab",
  error: "Not saved: this browser blocked storage",
};

export interface AnnotationToolbarProps {
  settings: ToolSettings;
  onSettingsChange: (settings: ToolSettings) => void;
  /** The document the undo, redo and clear controls act on (the active pane's). */
  docKey: string | null;
  docLabel: string;
  state: AnnotationDocState;
}

export function AnnotationToolbar({ settings, onSettingsChange, docKey, docLabel, state }: AnnotationToolbarProps) {
  const [confirming, setConfirming] = useState(false);
  const tool: ToolChoice = settings.tool ?? "select";
  const toolRadio = useRadioGroup({
    values: TOOL_VALUES,
    value: tool,
    onChange: (next) => onSettingsChange({ ...settings, tool: next === "select" ? null : next }),
  });
  const colorRadio = useRadioGroup({
    values: ANNOTATION_COLORS,
    value: settings.color,
    onChange: (color) => onSettingsChange({ ...settings, color }),
  });
  const widthRadio = useRadioGroup({
    values: WIDTH_VALUES,
    value: String(settings.width) as (typeof WIDTH_VALUES)[number],
    onChange: (width) => onSettingsChange({ ...settings, width: Number(width) as ToolSettings["width"] }),
  });
  const strokeTool = settings.tool === "pen" || settings.tool === "highlighter";

  return (
    <div className="ws-annot" role="toolbar" aria-label="Annotation tools">
      <div role="radiogroup" aria-label="Tool" className="ws-annot__group">
        {TOOLS.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            className="ws-tool"
            {...toolRadio(value)}
            aria-label={label}
            title={label}
            onClick={() => onSettingsChange({ ...settings, tool: value === "select" ? null : value })}
          >
            <Icon width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        ))}
      </div>

      <span className="ws-annot__sep" aria-hidden="true" />

      <div role="radiogroup" aria-label="Colour" className="ws-annot__group">
        {ANNOTATION_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className="ws-swatch"
            {...colorRadio(color)}
            aria-label={COLOR_LABELS[color]}
            title={COLOR_LABELS[color]}
            onClick={() => onSettingsChange({ ...settings, color })}
          >
            <span style={{ background: `var(--annot-${color})` }} />
          </button>
        ))}
      </div>

      <div role="radiogroup" aria-label="Stroke width" className="ws-annot__group" data-muted={strokeTool ? undefined : ""}>
        {WIDTHS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className="ws-tool"
            {...widthRadio(value)}
            aria-label={`${label} stroke`}
            title={`${label} stroke`}
            onClick={() => onSettingsChange({ ...settings, width: Number(value) as ToolSettings["width"] })}
          >
            <span className="ws-width" data-w={value} aria-hidden="true" />
          </button>
        ))}
      </div>

      <span className="ws-annot__sep" aria-hidden="true" />

      <div className="ws-annot__group">
        <button
          type="button"
          className="ws-tool"
          aria-label={`Undo on ${docLabel.toLowerCase()}`}
          title="Undo"
          disabled={!docKey || !state.canUndo}
          onClick={() => docKey && annotationStore.undo(docKey)}
        >
          <Undo2 width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ws-tool"
          aria-label={`Redo on ${docLabel.toLowerCase()}`}
          title="Redo"
          disabled={!docKey || !state.canRedo}
          onClick={() => docKey && annotationStore.redo(docKey)}
        >
          <Redo2 width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ws-tool"
          aria-label={`Clear annotations on ${docLabel.toLowerCase()}`}
          title="Clear annotations"
          disabled={!docKey || state.items.length === 0}
          onClick={() => setConfirming(true)}
        >
          <Trash2 width={18} height={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      <p className="ws-annot__status" data-status={state.status} role="status">
        {STATUS_TEXT[state.status]}
      </p>

      <ModalDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Clear annotations?"
        description={`Removes every mark and note on the ${docLabel.toLowerCase()} in this tab. Undo brings them back until you reload the page.`}
      >
        <div className="ws-confirm">
          <button type="button" className="btn btn--neutral btn--md" onClick={() => setConfirming(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger btn--md"
            onClick={() => {
              if (docKey) annotationStore.clear(docKey);
              setConfirming(false);
            }}
          >
            Clear annotations
          </button>
        </div>
      </ModalDialog>
    </div>
  );
}
