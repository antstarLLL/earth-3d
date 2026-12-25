import cities from "@/data/weatherCities.json";
import type { WeatherFrame, WeatherPoint, WeatherReport } from "@/lib/weather";

const hour = 3600000;
const fields = "temperature_2m,precipitation,snowfall,wind_speed_10m,wind_direction_10m,cloud_cover";
const modelUrl = new URL("https://api.open-meteo.com/v1/forecast");
modelUrl.search = new URLSearchParams({
  latitude: cities.map(c => c.lat).join(","),
  longitude: cities.map(c => c.lng).join(","),
  current: fields, hourly: fields, forecast_hours: "13",
  wind_speed_unit: "ms", timeformat: "unixtime",
}).toString();

const stationUrl = new URL("https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py");
for (const { station } of cities) stationUrl.searchParams.append("station", station);
for (const field of ["tmpc", "drct", "sknt", "wxcodes"]) stationUrl.searchParams.append("data", field);
stationUrl.search += "&hours=3&tz=Etc%2FUTC&format=onlycomma&latlon=yes&missing=M&report_type=3&report_type=4";

async function request(url: URL) {
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Weather provider unavailable");
  return response;
}

function valid(point: WeatherPoint) {
  return [point.lng, point.lat, point.temperature, point.speed, point.time].every(Number.isFinite)
    && Math.abs(point.temperature) <= 90 && point.speed >= 0 && point.speed < 150
    && (point.from === null || (point.from >= 0 && point.from <= 360));
}

async function observations(now: number): Promise<WeatherFrame> {
  const csv = await (await request(stationUrl)).text();
  const frame: WeatherFrame = {};
  for (const line of csv.trim().split(/\r?\n/)) {
    const [station, utc, lng, lat, temp, direction, knots, codes] = line.split(",");
    if (!cities.some(c => c.station === station) || !codes || !temp || !knots || !lng || !lat) continue;
    const time = Date.parse(utc.replace(" ", "T") + ":00Z");
    if (time < now - 3*hour || time > now + 60000 || frame[station]?.time >= time) continue;
    const intensity = codes.startsWith("-") ? .42 : codes.startsWith("+") ? 1 : .76;
    // METAR reports phenomena, not an accumulated amount. Exclude vicinity showers.
    const weather = codes.split(" ").filter(code => !code.startsWith("VC")).join(" ");
    const point = {
      time, lng: +lng, lat: +lat, temperature: +temp, speed: +knots * .514444,
      from: direction && direction !== "M" ? +direction : null,
      rain: /RA|DZ/.test(weather) ? intensity : 0,
      snow: /SN|SG/.test(weather) ? intensity : 0,
    };
    if (valid(point)) frame[station] = point;
  }
  return frame;
}

type ModelRow = Record<string, number>;
type ModelSeries = { current: ModelRow; hourly: Record<string, number[]> };

async function forecast(now: number) {
  const data: ModelSeries[] = await (await request(modelUrl)).json();
  if (!Array.isArray(data) || data.length !== cities.length) throw new Error("Missing weather locations");
  const frames: Record<"current" | "3" | "6" | "12", WeatherFrame> = { current: {}, 3: {}, 6: {}, 12: {} };
  cities.forEach(({ station, lng, lat }, index) => {
    const series = data[index];
    for (const period of ["current", "3", "6", "12"] as const) {
      const current = period === "current";
      const row = current ? series?.current : Object.fromEntries(
        Object.entries(series?.hourly ?? {}).map(([key, values]) => [key, values?.[+period]])
      );
      if (!row || !Number.isFinite(row.time)) continue;
      const time = row.time * 1000;
      const target = current ? now : Math.floor(now/hour)*hour + Number(period)*hour;
      if (Math.abs(time-target) > (current ? 30*60000 : 0)) continue;
      const { precipitation, snowfall, cloud_cover: cloud } = row;
      if (![precipitation, snowfall, cloud, row.wind_direction_10m].every(Number.isFinite)
        || precipitation < 0 || snowfall < 0 || cloud < 0 || cloud > 100) continue;
      const rate = current ? 3600 / (row.interval || 900) : 1;
      const strength = Math.min(1, .32 + Math.sqrt(precipitation * rate) * .34);
      const point = {
        lng, lat, time, temperature: row.temperature_2m, precipitation, cloud,
        speed: row.wind_speed_10m, from: row.wind_direction_10m,
        rain: precipitation > 0 && !snowfall ? strength : 0, snow: snowfall > 0 ? strength : 0,
      };
      if (valid(point)) frames[period][station] = point;
    }
  });
  return frames;
}

let cached: WeatherReport | undefined;
let pending: Promise<WeatherReport> | undefined;

async function load() {
  const now = Date.now();
  const [observed, model] = await Promise.all([
    observations(now).catch(() => ({})),
    forecast(now).catch(() => ({ current: {}, 3: {}, 6: {}, 12: {} })),
  ]);
  return { fetchedAt: Date.now(), frames: { observed, ...model } };
}

export async function GET() {
  // One fixed batch per server, independent of visitor location or photo metadata.
  if (!cached || Date.now() - cached.fetchedAt >= 600000) {
    pending ??= load().finally(() => { pending = undefined; });
    cached = await pending;
  }
  if (!Object.values(cached.frames).some(frame => Object.keys(frame).length)) {
    cached = undefined;
    return Response.json({ error: "天气数据暂不可用" }, { status: 503 });
  }
  return Response.json(cached, { headers: { "Cache-Control": "no-store" } });
}
