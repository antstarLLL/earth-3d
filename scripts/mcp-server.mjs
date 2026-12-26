#!/usr/bin/env node
/**
 * Tiangshu · Earth-3D Stdio MCP Server (Zero-Dependency JSON-RPC 2.0)
 *
 * Exposes Tiangshu's 3D China cartography, route planning, POI search,
 * geocoding, weather snapshots, and live browser scene control as MCP Tools.
 *
 * Usage:
 *   node scripts/mcp-server.mjs
 *   node scripts/mcp-server.mjs --self-test
 *
 * Env:
 *   TIANGSHU_BASE_URL (default: http://localhost:3456)
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const BASE_URL = (process.env.TIANGSHU_BASE_URL || "http://localhost:3456").replace(/\/$/, "");

const SERVER_INFO = {
  name: "tiangshu-earth-3d",
  version: "1.0.0",
};

const TOOLS = [
  {
    name: "plan_trip_route",
    description:
      "规划中国 3D 行程路线（高德实时 API / 本地演示轨迹双模），返回里程、耗时与路径坐标；可选自动推送到打开中的天枢 3D 地图画面绘制。",
    inputSchema: {
      type: "object",
      properties: {
        origin: { type: "string", description: "出发城市，例如：成都" },
        destination: { type: "string", description: "目的地城市，例如：敦煌" },
        waypoints: { type: "string", description: "途经城市，多个用英文逗号分隔，例如：九寨沟,兰州" },
        mode: { type: "string", enum: ["driving", "riding", "walking"], default: "driving" },
        showOnMap: { type: "boolean", default: true, description: "是否同步推送到打开中的天枢 3D 地图" },
      },
      required: ["origin", "destination"],
    },
  },
  {
    name: "search_pois",
    description: "查询指定城市的推荐风景名胜或特色美食 POI（高德实时 / 本地精选双模）。",
    inputSchema: {
      type: "object",
      properties: {
        city: { type: "string", description: "城市名称，例如：敦煌、大理、杭州" },
        keywords: { type: "string", description: "可选关键词" },
        type: { type: "string", enum: ["scenic", "food"], description: "筛选景点或美食" },
      },
      required: ["city"],
    },
  },
  {
    name: "geocode_place",
    description: "正向（地名→WGS-84坐标）或逆向（经纬度→地名地址）地理编码。",
    inputSchema: {
      type: "object",
      properties: {
        address: { type: "string", description: "正向查询地名" },
        lng: { type: "number", description: "逆向查询经度" },
        lat: { type: "number", description: "逆向查询纬度" },
      },
    },
  },
  {
    name: "get_weather_snapshot",
    description: "获取全国 34 省会城市当前气象快照（IEM METAR / Open-Meteo）。",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_china_provinces",
    description: "列出天枢中国 3D 版图支持的 34 个省级行政区基本信息（本地离线可用）。",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "send_scene_command",
    description: "向当前打开的天枢 3D 地图标签页下发实时场景控制指令。",
    inputSchema: {
      type: "object",
      properties: {
        type: {
          type: "string",
          enum: [
            "open_china",
            "open_globe",
            "open_trip_planner",
            "plan_route",
            "clear_route",
            "set_season",
            "open_film",
          ],
        },
        payload: { type: "object", description: "指令附带参数，如 { season: 'autumn' }" },
      },
      required: ["type"],
    },
  },
];

function textResult(data) {
  return {
    content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }],
  };
}

function errorResult(message) {
  return {
    isError: true,
    content: [{ type: "text", text: message }],
  };
}

async function fetchJson(pathname, init) {
  const res = await fetch(`${BASE_URL}${pathname}`, {
    ...init,
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

async function callTool(name, args = {}) {
  switch (name) {
    case "list_china_provinces": {
      const metaPath = path.join(ROOT, "src", "data", "provinceMeta.json");
      const raw = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      const items = Object.entries(raw).map(([nameKey, info]) => ({
        name: nameKey,
        adcode: info.adcode,
        capital: info.capital,
      }));
      return textResult({ count: items.length, provinces: items });
    }

    case "plan_trip_route": {
      const qs = new URLSearchParams({
        origin: String(args.origin || ""),
        destination: String(args.destination || ""),
        mode: String(args.mode || "driving"),
      });
      if (args.waypoints) qs.set("waypoints", String(args.waypoints));
      const route = await fetchJson(`/api/map/route?${qs.toString()}`);
      if (args.showOnMap !== false) {
        try {
          await fetchJson("/api/mcp/command", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "plan_route",
              payload: { route },
            }),
          });
        } catch {
          // Non-fatal if browser listener is inactive
        }
      }
      return textResult({
        source: route.source,
        mode: route.mode,
        stops: route.stops,
        distanceKm: route.distanceKm,
        durationMin: route.durationMin,
        pointsCount: route.path?.length ?? 0,
        note: route.note,
      });
    }

    case "search_pois": {
      const qs = new URLSearchParams({ city: String(args.city || "") });
      if (args.keywords) qs.set("keywords", String(args.keywords));
      if (args.type) qs.set("type", String(args.type));
      return textResult(await fetchJson(`/api/map/poi?${qs.toString()}`));
    }

    case "geocode_place": {
      const qs = new URLSearchParams();
      if (args.address) qs.set("address", String(args.address));
      if (args.lng !== undefined) qs.set("lng", String(args.lng));
      if (args.lat !== undefined) qs.set("lat", String(args.lat));
      return textResult(await fetchJson(`/api/map/geocode?${qs.toString()}`));
    }

    case "get_weather_snapshot":
      return textResult(await fetchJson("/api/weather"));

    case "send_scene_command":
      return textResult(
        await fetchJson("/api/mcp/command", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: args.type,
            payload: args.payload,
          }),
        }),
      );

    default:
      return errorResult(`未知工具: ${name}`);
  }
}

async function handleRequest(msg) {
  const { id, method, params } = msg;
  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    };
  }
  if (method === "notifications/initialized" || id === undefined) {
    return null;
  }
  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }
  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  }
  if (method === "tools/call") {
    try {
      const result = await callTool(params?.name, params?.arguments);
      return { jsonrpc: "2.0", id, result };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: errorResult(err instanceof Error ? err.message : String(err)),
      };
    }
  }
  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

if (process.argv.includes("--self-test")) {
  const initRes = await handleRequest({ jsonrpc: "2.0", id: 1, method: "initialize" });
  const listRes = await handleRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const provRes = await handleRequest({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "list_china_provinces", arguments: {} },
  });
  const provData = JSON.parse(provRes.result.content[0].text);
  console.log(
    JSON.stringify(
      {
        ok: true,
        server: initRes.result.serverInfo,
        toolsCount: listRes.result.tools.length,
        toolNames: listRes.result.tools.map((t) => t.name),
        provincesCount: provData.count,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    process.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n",
    );
    return;
  }
  const res = await handleRequest(req);
  if (res) process.stdout.write(JSON.stringify(res) + "\n");
});
