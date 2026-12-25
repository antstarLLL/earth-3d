/** world-atlas 国家名 → ISO 3166-1 alpha-2 */
export const NAME_TO_ISO_A2: Record<string, string> = {
  China: "CN",
  "United States of America": "US",
  "United States": "US",
  Japan: "JP",
  India: "IN",
  Greece: "GR",
  Libya: "LY",
  Mexico: "MX",
  Norway: "NO",
  "United Kingdom": "GB",
  France: "FR",
  Germany: "DE",
  Brazil: "BR",
  Australia: "AU",
  Russia: "RU",
  Canada: "CA",
  "South Korea": "KR",
  "Korea, South": "KR",
  Italy: "IT",
  Spain: "ES",
  Egypt: "EG",
  "South Africa": "ZA",
  Argentina: "AR",
  Indonesia: "ID",
  Thailand: "TH",
  Vietnam: "VN",
  Turkey: "TR",
  "Saudi Arabia": "SA",
  Iran: "IR",
  Iraq: "IQ",
  Poland: "PL",
  Ukraine: "UA",
  Sweden: "SE",
  Finland: "FI",
  Netherlands: "NL",
  Belgium: "BE",
  Switzerland: "CH",
  Austria: "AT",
  Portugal: "PT",
  Ireland: "IE",
  "New Zealand": "NZ",
  Chile: "CL",
  Colombia: "CO",
  Peru: "PE",
  Venezuela: "VE",
  Nigeria: "NG",
  Kenya: "KE",
  Morocco: "MA",
  Algeria: "DZ",
  Pakistan: "PK",
  Bangladesh: "BD",
  Philippines: "PH",
  Malaysia: "MY",
  Singapore: "SG",
  Israel: "IL",
  "United Arab Emirates": "AE",
};

export function resolveIsoA2(
  props: Record<string, unknown> | null | undefined,
): string {
  if (!props) return "";
  const direct =
    (props.ISO_A2 as string) ||
    (props.iso_a2 as string) ||
    (props.ADM0_A3 as string)?.slice(0, 2) ||
    "";
  if (direct && direct.length === 2) return direct.toUpperCase();
  const name =
    (props.NAME as string) ||
    (props.name as string) ||
    (props.ADMIN as string) ||
    "";
  return NAME_TO_ISO_A2[name] ?? "";
}
