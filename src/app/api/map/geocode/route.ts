import { NextRequest, NextResponse } from "next/server";
import { ALL_QUICK_CITIES, gcj02ToWgs84, haversineKm, lookupLocalPlace } from "@/lib/mapProvider";

const AMAP_KEY = process.env.AMAP_MAPS_API_KEY || process.env.AMAP_API_KEY || "";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const address = searchParams.get("address")?.trim() || "";
  const lngParam = searchParams.get("lng");
  const latParam = searchParams.get("lat");

  // Forward geocoding
  if (address) {
    if (AMAP_KEY) {
      try {
        const url = new URL("https://restapi.amap.com/v3/geocode/geo");
        url.search = new URLSearchParams({ key: AMAP_KEY, address }).toString();
        const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
        if (res.ok) {
          const data = await res.json();
          const first = data?.geocodes?.[0];
          if (first?.location) {
            const [lngStr, latStr] = String(first.location).split(",");
            const wgs = gcj02ToWgs84(Number(lngStr), Number(latStr));
            return NextResponse.json({
              source: "amap",
              name: first.formatted_address || address,
              province: first.province || "",
              city: typeof first.city === "string" ? first.city : "",
              location: wgs,
            });
          }
        }
      } catch {
        // Fallback below
      }
    }

    const found = lookupLocalPlace(address);
    if (!found) {
      return NextResponse.json({ error: "未找到对应地点" }, { status: 404 });
    }
    return NextResponse.json({
      source: "local",
      name: found.name,
      province: "",
      city: found.name,
      location: found.location,
    });
  }

  // Reverse geocoding
  if (lngParam !== null && latParam !== null) {
    const lng = Number(lngParam);
    const lat = Number(latParam);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      return NextResponse.json({ error: "无效的经纬度" }, { status: 400 });
    }

    if (AMAP_KEY) {
      try {
        const url = new URL("https://restapi.amap.com/v3/geocode/regeo");
        url.search = new URLSearchParams({
          key: AMAP_KEY,
          location: `${lng.toFixed(6)},${lat.toFixed(6)}`,
        }).toString();
        const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
        if (res.ok) {
          const data = await res.json();
          const rg = data?.regeocode;
          if (rg?.formatted_address) {
            return NextResponse.json({
              source: "amap",
              address: rg.formatted_address,
              province: rg.addressComponent?.province || "",
              city:
                typeof rg.addressComponent?.city === "string"
                  ? rg.addressComponent.city
                  : rg.addressComponent?.province || "",
            });
          }
        }
      } catch {
        // Fallback below
      }
    }

    let nearest = ALL_QUICK_CITIES[0];
    let minD = Infinity;
    for (const c of ALL_QUICK_CITIES) {
      const d = haversineKm({ lng, lat }, { lng: c.lng, lat: c.lat });
      if (d < minD) {
        minD = d;
        nearest = c;
      }
    }
    return NextResponse.json({
      source: "local",
      address: `${nearest.name}附近（约 ${Math.round(minD)} km）`,
      province: "",
      city: nearest.name,
    });
  }

  return NextResponse.json({ error: "请提供 address 或 lng/lat 参数" }, { status: 400 });
}
