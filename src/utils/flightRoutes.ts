import { YANGTZE_COORDS } from "./chinaMajorRivers";

export type FlightRoute = {
  id: "yangtze" | "silk" | "jiangnan" | "wall";
  title: string;
  weather: string;
  north: boolean;
  speed: number;
  sun: [number, number, number];
  coords: [number, number][];
  stops: { name: string; index: number }[];
};

export const flightRoutes: FlightRoute[] = [
  {
    id: "yangtze", title: "长江万里", weather: "云海 · 江峡", north: false,
    speed: 1, sun: [.82, .56, .058], coords: YANGTZE_COORDS,
    stops: [{ name: "青藏高原", index: 0 }, { name: "三峡", index: 9 },
      { name: "武汉", index: 11 }, { name: "南京", index: 13 }, { name: "上海", index: 15 }],
  },
  {
    id: "silk", title: "丝绸之路", weather: "落日 · 风沙", north: true,
    speed: .88, sun: [-.97, .23, .045],
    coords: [[108.94,34.34],[107.15,34.37],[105.72,34.58],[103.83,36.06],
      [102.64,37.93],[100.45,38.93],[98.29,39.77],[96.23,40.51],[94.66,40.14],
      [93.74,41.48],[93.51,42.83]],
    stops: [{ name: "西安", index: 0 }, { name: "嘉峪关", index: 6 },
      { name: "敦煌", index: 8 }, { name: "新疆·哈密", index: 10 }],
  },
  {
    id: "jiangnan", title: "江南烟雨", weather: "薄雾 · 细雨", north: false,
    speed: .44, sun: [.44, .82, .29],
    coords: [[120.15,30.25],[120.6,31.3],[119.97,31.8],[118.8,32.06],
      [118.55,31.41],[119.31,30.98],[120.18,30.95],[121.47,31.23]],
    stops: [{ name: "杭州", index: 0 }, { name: "苏州", index: 1 },
      { name: "南京", index: 3 }, { name: "上海", index: 7 }],
  },
  {
    id: "wall", title: "万里长城", weather: "初雪 · 关山", north: true,
    speed: .93, sun: [-.78, -.60, .2],
    coords: [[119.75,40.01],[118.2,40.2],[116.4,39.91],[116.02,40.36],
      [114.88,40.81],[113.3,40.08],[112.8,39.16],[110.86,39.03],[109.73,38.29],
      [107.4,37.8],[106.23,38.49],[104.68,37.4],[102.64,37.93],[100.45,38.93],[98.29,39.77]],
    stops: [{ name: "山海关", index: 0 }, { name: "北京", index: 2 }, { name: "嘉峪关", index: 14 }],
  },
];

// Both local DEMs span 36° × 12°. Keep weather, navigation and terrain in
// one east/north frame, corrected for the latitude of the atlas centre.
export function projection(route: FlightRoute) {
  const lng = route.north ? 105 : 106, lat = route.north ? 39 : 30;
  const north = 1 / Math.cos(lat * Math.PI / 180);
  return { north, point: (x: number, y: number) => [x - lng, (y - lat) * north] as const };
}
