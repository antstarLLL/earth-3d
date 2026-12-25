/** 神话地图国家 id ↔ ISO 3166-1 alpha-3 */
export const MYTH_TO_ISO: Record<string, string> = {
  libya: "LBY",
  greece: "GRC",
  china: "CHN",
  india: "IND",
  mexico: "MEX",
  norway: "NOR",
};

export const ISO_TO_MYTH: Record<string, string> = Object.fromEntries(
  Object.entries(MYTH_TO_ISO).map(([myth, iso]) => [iso, myth]),
);

export function mythIdFromIso(iso: string | undefined): string | undefined {
  if (!iso) return undefined;
  return ISO_TO_MYTH[iso.toUpperCase()];
}

/** world-atlas 等数据源仅有 name 时的备用映射 */
export const MYTH_BY_NAME: Record<string, string> = {
  Libya: "libya",
  Greece: "greece",
  China: "china",
  India: "india",
  Mexico: "mexico",
  Norway: "norway",
};

export function mythIdFromName(name: string): string | undefined {
  return MYTH_BY_NAME[name];
}
