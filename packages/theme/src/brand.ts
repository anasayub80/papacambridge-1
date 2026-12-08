export interface BrandManifest {
  readonly name: string;
  readonly shortName: string;
  readonly tagline: string;
  /** The square mark on its own (icon contexts such as favicons). */
  readonly logo: {
    readonly src: string;
    readonly alt: string;
    readonly width: number;
    readonly height: number;
  };
  /** The official text logo (mark + "PapaCambridge" lettering): used wherever the brand is named. */
  readonly wordmark: {
    readonly src: string;
    readonly alt: string;
    readonly width: number;
    readonly height: number;
  };
  /** The same text logo in white on a transparent background, for the dark theme. */
  readonly wordmarkDark: {
    readonly src: string;
    readonly alt: string;
    readonly width: number;
    readonly height: number;
  };
  readonly palette: {
    readonly red: "#C41419";
    readonly navy: "#14114D";
    readonly green: "#005728";
    readonly lightBg: "#FFFFFF";
    readonly darkBg: "#000000";
  };
}

export const BRAND_MANIFEST: BrandManifest = {
  name: "PapaCambridge",
  shortName: "PapaCambridge",
  tagline: "Multi-board exam preparation, past papers, study resources and courses.",
  logo: {
    src: "/brand/papacambridge-logo.png",
    alt: "PapaCambridge official logo",
    width: 180,
    height: 180,
  },
  wordmark: {
    // From the owner's "Papacambridge-logos/New Logo.png" (12592x2389), scaled to 120px high.
    src: "/brand/papacambridge-wordmark.png",
    alt: "PapaCambridge",
    width: 632,
    height: 120,
  },
  wordmarkDark: {
    // From the owner's "Papacambridge-logos/website-logo-wite-transparent-background.webp" (2000x385).
    src: "/brand/papacambridge-wordmark-dark.png",
    alt: "PapaCambridge",
    width: 623,
    height: 120,
  },
  palette: {
    red: "#C41419",
    navy: "#14114D",
    green: "#005728",
    lightBg: "#FFFFFF",
    darkBg: "#000000",
  },
} as const;
