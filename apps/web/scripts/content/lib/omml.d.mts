import type { MathNode } from "../../../src/data/mcq/model";
import type { XmlElement } from "./xml.mjs";

export function convertMath(oMath: XmlElement): { nodes: MathNode[]; lines: MathNode[][]; warnings: string[] };
export function speakMath(nodes: readonly MathNode[]): string;
