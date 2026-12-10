"use client";

import { PageHead, SampleFootnote } from "@/components/learner/parts";
import { setPageTone, usePageTone, type PageTone } from "@/components/workspace/page-tone";
import { useTheme } from "@/context/theme-provider";
import { ThemeSwitch } from "@papacambridge/ui";
import { Choice } from "./choice";
import { Row, Rows, SettingsGroup } from "./rows";

const PAGE_TONES: readonly { value: PageTone; label: string }[] = [
  { value: "theme", label: "Match theme" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/**
 * Appearance (Phase 1B.10B): the site-wide theme through the existing theme provider, the reader's
 * page colour. Both are remembered by this browser, as before.
 */
export function AppearanceSettings() {
  const { preference, setPreference } = useTheme();
  const tone = usePageTone();

  return (
    <div className="lpage">
      <PageHead title="Appearance" lede="How PapaCambridge looks on this device." />
      <SettingsGroup id="look-theme" title="Theme" lede="Applies across the whole site, including the public pages. System follows your device.">
        <Rows>
          <Row label="Colour theme" end={<ThemeSwitch preference={preference} onChange={setPreference} label="Colour theme" />} />
        </Rows>
      </SettingsGroup>
      <SettingsGroup id="look-reader" title="Paper reader" lede="Past paper pages can follow the theme or stay light or dark.">
        <Rows>
          <Row label="Page colour" end={<Choice label="Page colour" value={tone} options={PAGE_TONES} onChange={setPageTone} />} />
        </Rows>
      </SettingsGroup>
      <SampleFootnote>This browser remembers these choices until you clear its site data.</SampleFootnote>
    </div>
  );
}
