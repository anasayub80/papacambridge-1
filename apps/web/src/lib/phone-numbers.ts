/*
 * Country calling codes for the phone sign-in prototype: the picker's list and turning what someone
 * typed into an international (E.164) number for display. Nothing here sends or stores a number.
 */

/** ISO country code and its calling code, for every country and territory with one. */
const DIAL =
  "AF93 AX358 AL355 DZ213 AS1 AD376 AO244 AI1 AG1 AR54 AM374 AW297 AU61 AT43 AZ994 BS1 BH973 BD880 BB1 BY375 BE32 BZ501 BJ229 BM1 " +
  "BT975 BO591 BA387 BW267 BR55 IO246 VG1 BN673 BG359 BF226 BI257 KH855 CM237 CA1 CV238 BQ599 KY1 CF236 TD235 CL56 CN86 CX61 CC61 " +
  "CO57 KM269 CG242 CD243 CK682 CR506 CI225 HR385 CU53 CW599 CY357 CZ420 DK45 DJ253 DM1 DO1 EC593 EG20 SV503 GQ240 ER291 EE372 SZ268 " +
  "ET251 FK500 FO298 FJ679 FI358 FR33 GF594 PF689 GA241 GM220 GE995 DE49 GH233 GI350 GR30 GL299 GD1 GP590 GU1 GT502 GG44 GN224 GW245 " +
  "GY592 HT509 HN504 HK852 HU36 IS354 IN91 ID62 IR98 IQ964 IE353 IM44 IL972 IT39 JM1 JP81 JE44 JO962 KZ7 KE254 KI686 XK383 KW965 " +
  "KG996 LA856 LV371 LB961 LS266 LR231 LY218 LI423 LT370 LU352 MO853 MG261 MW265 MY60 MV960 ML223 MT356 MH692 MQ596 MR222 MU230 YT262 " +
  "MX52 FM691 MD373 MC377 MN976 ME382 MS1 MA212 MZ258 MM95 NA264 NR674 NP977 NL31 NC687 NZ64 NI505 NE227 NG234 NU683 NF672 KP850 " +
  "MK389 MP1 NO47 OM968 PK92 PW680 PS970 PA507 PG675 PY595 PE51 PH63 PL48 PT351 PR1 QA974 RE262 RO40 RU7 RW250 BL590 SH290 KN1 LC1 " +
  "MF590 PM508 VC1 WS685 SM378 ST239 SA966 SN221 RS381 SC248 SL232 SG65 SX1 SK421 SI386 SB677 SO252 ZA27 KR82 SS211 ES34 LK94 SD249 " +
  "SR597 SJ47 SE46 CH41 SY963 TW886 TJ992 TZ255 TH66 TL670 TG228 TK690 TO676 TT1 TN216 TR90 TM993 TC1 TV688 VI1 UG256 UA380 AE971 " +
  "GB44 US1 UY598 UZ998 VU678 VA39 VE58 VN84 WF681 EH212 YE967 ZM260 ZW263";

/** The country a shared calling code means when someone types it with a "+" ("+1" is the US). */
const MAIN: Record<string, string> = { "1": "US", "7": "RU", "39": "IT", "44": "GB", "47": "NO", "61": "AU", "212": "MA", "262": "RE", "358": "FI", "590": "GP", "599": "CW" };

export interface Country {
  readonly iso: string;
  readonly dial: string;
  readonly name: string;
  readonly flag: string;
}

/** A flag emoji from two letters (regional indicators); systems without flag emoji show the letters. */
const flagOf = (iso: string) => String.fromCodePoint(...[...iso].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));

const nameOf = (() => {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    // Older browsers: the code stands in for the name.
  }
  return (iso: string) => {
    if (iso === "XK") return "Kosovo";
    try {
      return names?.of(iso) ?? iso;
    } catch {
      return iso;
    }
  };
})();

/** Every country, by name. */
export const COUNTRIES: readonly Country[] = DIAL.split(" ")
  .map((entry) => {
    const iso = entry.slice(0, 2);
    return { iso, dial: entry.slice(2), name: nameOf(iso), flag: flagOf(iso) };
  })
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

const BY_ISO = new Map(COUNTRIES.map((country) => [country.iso, country]));

export const countryByIso = (iso: string | null | undefined): Country | null => (iso ? (BY_ISO.get(iso.toUpperCase()) ?? null) : null);

/**
 * A number typed with its "+" calling code: the country it belongs to and the rest. The chosen
 * country wins when its code matches (+1 stays Canada), else the main country for the code.
 */
export function splitInternational(typed: string, current: string): { iso: string; national: string } | null {
  const digits = typed.replace(/[^\d+]/g, "");
  if (!digits.startsWith("+")) return null;
  const all = digits.slice(1).replace(/\D/g, "");
  const mine = countryByIso(current);
  if (mine && all.startsWith(mine.dial)) return { iso: mine.iso, national: all.slice(mine.dial.length) };
  for (const length of [3, 2, 1]) {
    const code = all.slice(0, length);
    const iso = MAIN[code] ?? COUNTRIES.find((country) => country.dial === code)?.iso;
    if (iso) return { iso, national: all.slice(length) };
  }
  return null;
}

/**
 * The national digits without the trunk prefix (the leading 0 dialled at home, "07700…" in the
 * UK), except in Italy, where it is part of the number.
 */
export function nationalDigits(iso: string, national: string): string {
  const digits = national.replace(/\D/g, "");
  return countryByIso(iso)?.dial === "39" ? digits : digits.replace(/^0+/, "");
}

/** The E.164 number for a country and what was typed after it, or null when it can't be one. */
export function toE164(iso: string, national: string): string | null {
  const country = countryByIso(iso);
  if (!country) return null;
  const digits = nationalDigits(iso, national);
  const full = `+${country.dial}${digits}`;
  return digits.length >= 4 && /^\+[1-9]\d{6,14}$/.test(full) ? full : null;
}

/** "+447700900123" → "+44 7700900123", for showing back to people. */
export function showNumber(e164: string, iso: string): string {
  const country = countryByIso(iso);
  return country && e164.startsWith(`+${country.dial}`) ? `+${country.dial} ${e164.slice(country.dial.length + 1)}` : e164;
}
