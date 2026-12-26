import { NextRequest, NextResponse } from "next/server";
import { buildLocalFallbackPois, gcj02ToWgs84, type MapPoi } from "@/lib/mapProvider";

const AMAP_KEY = process.env.AMAP_MAPS_API_KEY || process.env.AMAP_API_KEY || "";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const city = searchParams.get("city")?.trim() || "";
  const keywords = searchParams.get("keywords")?.trim() || "";
  const rawType = searchParams.get("type");
  const type: "scenic" | "food" | undefined =
    rawType === "scenic" || rawType === "food" ? rawType : undefined;

  if (!city) {
    return NextResponse.json({ error: "缺少 city 参数" }, { status: 400 });
  }

  if (AMAP_KEY) {
    try {
      const url = new URL("https://restapi.amap.com/v3/place/text");
      const query = keywords || (type === "food" ? "特色美食" : "风景名胜");
      url.search = new URLSearchParams({
        key: AMAP_KEY,
        city,
        keywords: query,
        citylimit: "true",
        offset: "6",
        extensions: "all",
      }).toString();

      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const data = await res.json();
        const pois: MapPoi[] = [];
        const rawList = (data?.pois ?? []) as Array<Record<string, unknown>>;
        for (let idx = 0; idx < rawList.length; idx += 1) {
          const p = rawList[idx];
          const loc = String(p.location || "").split(",");
          const lng = Number(loc[0]);
          const lat = Number(loc[1]);
          if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
          const bizExt = (p.biz_ext ?? {}) as { rating?: string };
          const tStr = String(p.type || "");
          const cat: "scenic" | "food" =
            type ?? (tStr.includes("餐饮") ? "food" : "scenic");
          pois.push({
            id: String(p.id || `amap-${idx}`),
            name: String(p.name || ""),
            category: cat,
            city: String(p.cityname || city),
            address: String(p.address || ""),
            location: gcj02ToWgs84(lng, lat),
            rating: typeof bizExt.rating === "string" && bizExt.rating !== "[]" ? bizExt.rating : undefined,
            source: "amap",
          });
        }
        if (pois.length > 0) {
          return NextResponse.json({ source: "amap", pois });
        }
      }
    } catch {
      // Fallback below
    }
  }

  return NextResponse.json({
    source: "local",
    pois: buildLocalFallbackPois(city, type),
  });
}
