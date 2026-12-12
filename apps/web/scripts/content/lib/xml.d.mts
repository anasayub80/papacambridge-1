export interface XmlElement {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
}
export type XmlNode = XmlElement | string;
export function parseXml(source: string): XmlElement;
export function kids(node: XmlElement, name?: string): XmlElement[];
export function kid(node: XmlElement, name: string): XmlElement | null;
export function descendants(node: XmlElement, name: string, out?: XmlElement[]): XmlElement[];
export function textOf(node: XmlElement): string;
