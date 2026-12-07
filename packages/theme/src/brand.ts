export interface BrandManifest {
  readonly name: string;
  readonly shortName: string;
  readonly tagline: string;
  readonly logo: {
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
  palette: {
    red: "#C41419",
    navy: "#14114D",
    green: "#005728",
    lightBg: "#FFFFFF",
    darkBg: "#000000",
  },
} as const;
