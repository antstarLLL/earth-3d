export const COUNTRY_COLORS: Record<string, string> = {
  libya: "#f8b25b",
  greece: "#7ec8ff",
  china: "#ff8a6b",
  india: "#8ef0c5",
  mexico: "#ffd27d",
  norway: "#c4b5fd",
};

export function getCountryColor(id: string): string {
  return COUNTRY_COLORS[id] ?? "#f8b25b";
}
