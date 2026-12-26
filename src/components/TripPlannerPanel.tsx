"use client";

import { useState } from "react";
import type { MapPoi, TripMode, TripRouteResult } from "@/lib/mapProvider";

const PRESETS: Array<{ label: string; origin: string; waypoints: string; destination: string; mode: TripMode }> = [
  { label: "川西秘境", origin: "成都", waypoints: "九寨沟", destination: "西安", mode: "driving" },
  { label: "彩云之南", origin: "大理", waypoints: "丽江", destination: "香格里拉", mode: "driving" },
  { label: "江南山水", origin: "杭州", waypoints: "千岛湖", destination: "黄山", mode: "driving" },
  { label: "丝路西行", origin: "西安", waypoints: "嘉峪关", destination: "敦煌", mode: "driving" },
];

type TripPlannerPanelProps = {
  open: boolean;
  activeRoute: TripRouteResult | null;
  onClose: () => void;
  onRouteChange: (route: TripRouteResult | null) => void;
  onFocusRoute?: (route: TripRouteResult) => void;
};

function formatDuration(min: number): string {
  if (min < 60) return `${min} 分钟`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} 小时 ${m} 分` : `${h} 小时`;
}

export default function TripPlannerPanel({
  open,
  activeRoute,
  onClose,
  onRouteChange,
  onFocusRoute,
}: TripPlannerPanelProps) {
  const [origin, setOrigin] = useState("成都");
  const [waypoints, setWaypoints] = useState("九寨沟");
  const [destination, setDestination] = useState("西安");
  const [mode, setMode] = useState<TripMode>("driving");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pois, setPois] = useState<MapPoi[]>([]);

  if (!open) return null;

  const generate = async (o = origin, w = waypoints, d = destination, m = mode) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ origin: o, destination: d, mode: m });
      if (w.trim()) qs.set("waypoints", w.trim());
      const res = await fetch(`/api/map/route?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "路线规划失败");
        setLoading(false);
        return;
      }
      const routeResult = data as TripRouteResult;
      onRouteChange(routeResult);
      onFocusRoute?.(routeResult);

      // Fetch destination scenic & food POIs in parallel
      const poiRes = await fetch(`/api/map/poi?city=${encodeURIComponent(d)}`);
      if (poiRes.ok) {
        const poiData = await poiRes.json();
        setPois((poiData?.pois ?? []) as MapPoi[]);
      }
    } catch {
      setError("网络请求失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setOrigin(p.origin);
    setWaypoints(p.waypoints);
    setDestination(p.destination);
    setMode(p.mode);
    void generate(p.origin, p.waypoints, p.destination, p.mode);
  };

  const handleClear = () => {
    onRouteChange(null);
    setPois([]);
    setError(null);
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 68,
        right: 72,
        width: 316,
        maxWidth: "calc(100vw - 92px)",
        maxHeight: "calc(100vh - 150px)",
        overflowY: "auto",
        zIndex: 45,
        background: "rgba(10, 18, 26, 0.88)",
        backdropFilter: "blur(18px)",
        border: "1px solid rgba(110, 224, 200, 0.28)",
        borderRadius: 16,
        padding: "14px 15px",
        color: "#eef6f5",
        boxShadow: "0 18px 48px rgba(0, 0, 0, 0.45)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, letterSpacing: "0.04em" }}>路线规划 · 3D 沙盘</div>
          <div style={{ fontSize: 11, color: "rgba(186, 220, 214, 0.72)", marginTop: 2 }}>
            高德 MCP / 本地轨迹双模
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭路线规划"
          style={{
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.12)",
            color: "#dcebea",
            borderRadius: 999,
            width: 26,
            height: 26,
            cursor: "pointer",
            fontSize: 13,
          }}
        >
          ×
        </button>
      </div>

      {/* Quick Presets */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => applyPreset(p)}
            style={{
              padding: "4px 9px",
              fontSize: 11,
              borderRadius: 999,
              border: "1px solid rgba(244, 200, 108, 0.32)",
              background: "rgba(244, 200, 108, 0.08)",
              color: "#ffe4a8",
              cursor: "pointer",
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Inputs */}
      <div style={{ display: "grid", gap: 7, marginBottom: 10 }}>
        <input
          value={origin}
          onChange={(e) => setOrigin(e.target.value)}
          placeholder="出发地（如：成都）"
          style={inputStyle}
        />
        <input
          value={waypoints}
          onChange={(e) => setWaypoints(e.target.value)}
          placeholder="途经点（可选，逗号分隔）"
          style={inputStyle}
        />
        <input
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          placeholder="目的地（如：西安）"
          style={inputStyle}
        />
      </div>

      {/* Mode Switch */}
      <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        {([
          ["driving", "驾车"],
          ["riding", "骑行"],
          ["walking", "步行"],
        ] as Array<[TripMode, string]>).map(([m, label]) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            style={{
              flex: 1,
              padding: "5px 0",
              fontSize: 12,
              borderRadius: 8,
              border: mode === m ? "1px solid rgba(82, 230, 198, 0.8)" : "1px solid rgba(255,255,255,0.12)",
              background: mode === m ? "rgba(82, 230, 198, 0.16)" : "rgba(255,255,255,0.04)",
              color: mode === m ? "#baffef" : "rgba(220,235,234,0.78)",
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          onClick={() => void generate()}
          disabled={loading}
          style={{
            flex: 1,
            padding: "8px 12px",
            fontSize: 12,
            fontWeight: 600,
            borderRadius: 10,
            border: "none",
            background: "linear-gradient(135deg, #2fb89a 0%, #e7b85f 100%)",
            color: "#091318",
            cursor: loading ? "wait" : "pointer",
          }}
        >
          {loading ? "规划中…" : "生成 3D 路线"}
        </button>
        {activeRoute && (
          <>
            {onFocusRoute && (
              <button
                type="button"
                onClick={() => onFocusRoute(activeRoute)}
                style={{
                  padding: "8px 10px",
                  fontSize: 12,
                  borderRadius: 10,
                  border: "1px solid rgba(110, 224, 200, 0.36)",
                  background: "rgba(110, 224, 200, 0.12)",
                  color: "#baffef",
                  cursor: "pointer",
                }}
              >
                聚焦
              </button>
            )}
            <button
              type="button"
              onClick={handleClear}
              style={{
                padding: "8px 10px",
                fontSize: 12,
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.16)",
                background: "rgba(255,255,255,0.05)",
                color: "#d4e3e1",
                cursor: "pointer",
              }}
            >
              清除
            </button>
          </>
        )}
      </div>

      {error && (
        <div style={{ marginTop: 8, fontSize: 11, color: "#ff9b8b" }}>{error}</div>
      )}

      {/* Route Summary */}
      {activeRoute && (
        <div
          style={{
            marginTop: 12,
            padding: "10px 11px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "#ffe5a8" }}>
              {activeRoute.stops.map((s) => s.name).join(" → ")}
            </span>
            <span
              style={{
                fontSize: 10,
                padding: "2px 6px",
                borderRadius: 999,
                background: activeRoute.source === "amap" ? "rgba(78, 230, 196, 0.2)" : "rgba(244, 200, 108, 0.16)",
                color: activeRoute.source === "amap" ? "#7dffe2" : "#ffdf9a",
              }}
            >
              {activeRoute.source === "amap" ? "高德实时" : "本地演示"}
            </span>
          </div>
          <div style={{ display: "flex", gap: 14, fontSize: 12, color: "#cfe5e2" }}>
            <span>里程：<b>{activeRoute.distanceKm} km</b></span>
            <span>预计：<b>{formatDuration(activeRoute.durationMin)}</b></span>
          </div>
          <div style={{ fontSize: 10, color: "rgba(180,210,206,0.62)", marginTop: 6, lineHeight: 1.4 }}>
            {activeRoute.note}
          </div>
        </div>
      )}

      {/* Destination POIs */}
      {pois.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#9ee9d8", marginBottom: 6 }}>
            目的地推荐景点 & 美食
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            {pois.map((poi) => (
              <div
                key={poi.id}
                style={{
                  padding: "7px 9px",
                  borderRadius: 9,
                  background: "rgba(255,255,255,0.035)",
                  border: "1px solid rgba(255,255,255,0.07)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 500 }}>
                  <span>{poi.category === "food" ? "🍜" : "🏔️"} {poi.name}</span>
                  {poi.rating && <span style={{ color: "#f6cb6d", fontSize: 11 }}>★ {poi.rating}</span>}
                </div>
                <div style={{ fontSize: 10, color: "rgba(186,214,210,0.66)", marginTop: 2 }}>{poi.address}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "7px 10px",
  fontSize: 12,
  borderRadius: 9,
  border: "1px solid rgba(255,255,255,0.14)",
  background: "rgba(255,255,255,0.05)",
  color: "#eef6f5",
  outline: "none",
};
