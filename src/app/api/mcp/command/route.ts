import { NextRequest, NextResponse } from "next/server";

export type McpSceneCommand = {
  id: number;
  at: number;
  type:
    | "open_china"
    | "open_globe"
    | "open_trip_planner"
    | "plan_route"
    | "clear_route"
    | "set_season"
    | "open_film";
  payload?: Record<string, unknown>;
};

const VALID_TYPES = new Set<McpSceneCommand["type"]>([
  "open_china",
  "open_globe",
  "open_trip_planner",
  "plan_route",
  "clear_route",
  "set_season",
  "open_film",
]);

const MAX_QUEUE = 40;
let seq = 0;
const queue: McpSceneCommand[] = [];

export async function GET(req: NextRequest) {
  const since = Number(req.nextUrl.searchParams.get("since") ?? "0");
  const safeSince = Number.isFinite(since) ? since : 0;
  const commands = queue.filter((c) => c.id > safeSince);
  return NextResponse.json({ latestId: seq, commands });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      type?: string;
      payload?: Record<string, unknown>;
    };
    const type = body?.type as McpSceneCommand["type"];
    if (!type || !VALID_TYPES.has(type)) {
      return NextResponse.json(
        { error: `不支持的指令类型: ${String(body?.type)}` },
        { status: 400 },
      );
    }
    seq += 1;
    const cmd: McpSceneCommand = {
      id: seq,
      at: Date.now(),
      type,
      payload: body.payload && typeof body.payload === "object" ? body.payload : undefined,
    };
    queue.push(cmd);
    if (queue.length > MAX_QUEUE) queue.splice(0, queue.length - MAX_QUEUE);
    return NextResponse.json({ ok: true, command: cmd });
  } catch {
    return NextResponse.json({ error: "无效的 JSON 请求体" }, { status: 400 });
  }
}
