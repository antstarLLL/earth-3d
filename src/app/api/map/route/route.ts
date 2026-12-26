import { NextRequest, NextResponse } from "next/server";
import {
  buildLocalFallbackRoute,
  gcj02ToWgs84,
  lookupLocalPlace,
  type LngLat,
  type TripMode,
  type TripRouteResult,
  type TripStop,
} from "@/lib/mapProvider";

const AMAP_KEY = process.env.AMAP_MAPS_API_KEY || process.env.AMAP_API_KEY || "";

async function amapGeocode(address: string): Promise<TripStop | null> {
  const url = new URL("https://restapi.amap.com/v3/geocode/geo");
  url.search = new URLSearchParams({ key: AMAP_KEY, address }).toString();
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) return null;
  const data = await res.json();
  const first = data?.geocodes?.[0];
  if (!first?.location) return null;
  const [lngStr, latStr] = String(first.location).split(",");
  const lng = Number(lngStr);
  const lat = Number(latStr);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  return {
    name: first.city && typeof first.city === "string" ? first.city.replace(/市$/, "") : address,
    location: gcj02ToWgs84(lng, lat),
  };
}

function parsePolyline(raw: string): LngLat[] {
  const pts: LngLat[] = [];
  for (const pair of raw.split(";")) {
    const [lngStr, latStr] = pair.split(",");
    const lng = Number(lngStr);
    const lat = Number(latStr);
    if (Number.isFinite(lng) && Number.isFinite(lat)) {
      pts.push(gcj02ToWgs84(lng, lat));
    }
  }
  return pts;
}

function downsamplePath(pts: LngLat[], maxPoints = 220): LngLat[] {
  if (pts.length <= maxPoints) return pts;
  const out: LngLat[] = [pts[0]];
  const stride = (pts.length - 1) / (maxPoints - 1);
  for (let i = 1; i < maxPoints - 1; i += 1) {
    out.push(pts[Math.round(i * stride)]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

async function fetchAmapRoute(stops: TripStop[], mode: TripMode): Promise<TripRouteResult | null> {
  const origin = `${stops[0].location.lng.toFixed(6)},${stops[0].location.lat.toFixed(6)}`;
  const dest = `${stops[stops.length - 1].location.lng.toFixed(6)},${stops[stops.length - 1].location.lat.toFixed(6)}`;
  const waypoints = stops
    .slice(1, -1)
    .map((s) => `${s.location.lng.toFixed(6)},${s.location.lat.toFixed(6)}`)
    .join(";");

  const endpoint =
    mode === "walking"
      ? "https://restapi.amap.com/v3/direction/walking"
      : mode === "riding"
        ? "https://restapi.amap.com/v4/direction/bicycling"
        : "https://restapi.amap.com/v3/direction/driving";

  const url = new URL(endpoint);
  const params: Record<string, string> = { key: AMAP_KEY, origin, destination: dest };
  if (mode === "driving" && waypoints) params.waypoints = waypoints;
  url.search = new URLSearchParams(params).toString();

  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(9000) });
  if (!res.ok) return null;
  const data = await res.json();

  const routePath = mode === "riding" ? data?.data?.paths?.[0] : data?.route?.paths?.[0];
  if (!routePath?.steps?.length) return null;

  const fullPts: LngLat[] = [];
  for (const step of routePath.steps as Array<{ polyline?: string }>) {
    if (!step.polyline) continue;
    for (const pt of parsePolyline(step.polyline)) {
      if (fullPts.length === 0 || fullPts[fullPts.length - 1].lng !== pt.lng || fullPts[fullPts.length - 1].lat !== pt.lat) {
        fullPts.push(pt);
      }
    }
  }
  if (fullPts.length < 2) return null;

  return {
    source: "amap",
    mode,
    stops,
    distanceKm: Math.round(Number(routePath.distance ?? 0) / 1000),
    durationMin: Math.max(1, Math.round(Number(routePath.duration ?? 0) / 60)),
    path: downsamplePath(fullPts, 220),
    note: "数据来源：高德开放平台实时路径规划（已转换为 WGS-84 坐标）",
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const originQ = searchParams.get("origin")?.trim() || "";
  const destQ = searchParams.get("destination")?.trim() || "";
  const waypointQ = searchParams.get("waypoints")?.trim() || "";
  const rawMode = searchParams.get("mode") || "driving";
  const mode: TripMode = rawMode === "walking" || rawMode === "riding" ? rawMode : "driving";

  if (!originQ || !destQ) {
    return NextResponse.json({ error: "请填写出发地和目的地" }, { status: 400 });
  }

  const names = [
    originQ,
    ...waypointQ
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    destQ,
  ];

  // Try live AMap first when AMAP_MAPS_API_KEY is configured
  if (AMAP_KEY) {
    try {
      const resolved: TripStop[] = [];
      for (const n of names) {
        const stop = (await amapGeocode(n)) ?? lookupLocalPlace(n);
        if (stop) resolved.push(stop);
      }
      if (resolved.length >= 2) {
        const live = await fetchAmapRoute(resolved, mode);
        if (live) return NextResponse.json(live);
      }
    } catch {
      // Fall through cleanly to local route synthesis
    }
  }

  const fallbackStops: TripStop[] = [];
  for (const n of names) {
    const found = lookupLocalPlace(n);
    if (found) fallbackStops.push(found);
  }
  if (fallbackStops.length < 2) {
    return NextResponse.json(
      { error: "未匹配到城市，请输入常见城市名（如：成都、九寨沟、杭州、黄山、大理、丽江）" },
      { status: 404 },
    );
  }

  return NextResponse.json(buildLocalFallbackRoute(fallbackStops, mode));
}
