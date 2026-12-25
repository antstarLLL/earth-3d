export type AppMode = "globe" | "transition" | "china" | "province";

export type MapDisplayMode = "standard" | "terrain" | "photo" | "particle";

export type ProvinceMeta = {
  name: string;
  capital: string;
  region: string;
  population: string;
  area: string;
  gdp?: string;
  abbr?: string;
  description: string;
};
