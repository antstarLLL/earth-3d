export type WeatherPoint = {
  lng: number;
  lat: number;
  time: number; // milliseconds since epoch
  temperature: number;
  speed: number; // m/s
  from: number | null; // meteorological degrees, null for variable or missing direction
  rain: number; // visual intensity, 0 to 1
  snow: number;
  cloud?: number;
  precipitation?: number; // mm per model period, unavailable in station reports
};

export const periods = ["observed", "current", "3", "6", "12"] as const;
export type Period = typeof periods[number];
export type WeatherFrame = Record<string, WeatherPoint>;
export type WeatherReport = {
  fetchedAt: number;
  frames: Record<Period, WeatherFrame>;
};
export type WeatherView = {
  report: WeatherReport;
  period: Period;
  station: string;
  showWind: boolean;
};

export function windVector(point: WeatherPoint) {
  if (point.from === null || !point.speed) return [0, 0] as const;
  const angle = point.from * Math.PI / 180;
  return [-Math.sin(angle), -Math.cos(angle)] as const;
}
