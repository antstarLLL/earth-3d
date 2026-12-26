import weatherCities from "@/data/weatherCities.json";

export type TripMode = "driving" | "walking" | "riding";
export type LngLat = { lng: number; lat: number };

export type MapSource = "amap" | "local";

export type MapPoi = {
  id: string;
  name: string;
  category: "scenic" | "food";
  city: string;
  address: string;
  location: LngLat;
  rating?: string;
  source: MapSource;
};

export type TripStop = {
  name: string;
  location: LngLat;
};

export type TripRouteResult = {
  source: MapSource;
  mode: TripMode;
  stops: TripStop[];
  distanceKm: number;
  durationMin: number;
  path: LngLat[];
  note: string;
};

export const EXTRA_SCENIC_CITIES: Array<{ name: string; province: string; lng: number; lat: number }> = [
  { name: "苏州", province: "江苏省", lng: 120.62, lat: 31.30 },
  { name: "大理", province: "云南省", lng: 100.27, lat: 25.61 },
  { name: "丽江", province: "云南省", lng: 100.23, lat: 26.86 },
  { name: "香格里拉", province: "云南省", lng: 99.70, lat: 27.83 },
  { name: "九寨沟", province: "四川省", lng: 103.92, lat: 33.26 },
  { name: "敦煌", province: "甘肃省", lng: 94.66, lat: 40.14 },
  { name: "嘉峪关", province: "甘肃省", lng: 98.29, lat: 39.77 },
  { name: "桂林", province: "广西壮族自治区", lng: 110.29, lat: 25.27 },
  { name: "黄山", province: "安徽省", lng: 118.34, lat: 29.71 },
  { name: "张家界", province: "湖南省", lng: 110.48, lat: 29.12 },
  { name: "三亚", province: "海南省", lng: 109.51, lat: 18.25 },
  { name: "厦门", province: "福建省", lng: 118.09, lat: 24.48 },
  { name: "青岛", province: "山东省", lng: 120.38, lat: 36.07 },
  { name: "千岛湖", province: "浙江省", lng: 119.04, lat: 29.60 },
  { name: "喀什", province: "新疆维吾尔自治区", lng: 75.99, lat: 39.47 },
];

export const ALL_QUICK_CITIES: Array<{ name: string; lng: number; lat: number }> = [
  ...weatherCities.map((c) => ({ name: c.city, lng: c.lng, lat: c.lat })),
  ...EXTRA_SCENIC_CITIES.map((c) => ({ name: c.name, lng: c.lng, lat: c.lat })),
];

const LOCAL_POIS: Record<string, Array<Omit<MapPoi, "id" | "source" | "city">>> = {
  成都: [
    { name: "都江堰景区", category: "scenic", address: "四川省成都市都江堰市", location: { lng: 103.61, lat: 31.00 }, rating: "4.9" },
    { name: "宽窄巷子", category: "scenic", address: "成都市青羊区长顺上街", location: { lng: 104.05, lat: 30.66 }, rating: "4.7" },
    { name: "锦里古街·老成都火锅", category: "food", address: "成都市武侯区武侯祠大街", location: { lng: 104.05, lat: 30.65 }, rating: "4.8" },
  ],
  九寨沟: [
    { name: "五花海", category: "scenic", address: "阿坝州九寨沟景区日则沟", location: { lng: 103.88, lat: 33.16 }, rating: "5.0" },
    { name: "诺日朗瀑布", category: "scenic", address: "阿坝州九寨沟景区中心", location: { lng: 103.90, lat: 33.17 }, rating: "4.9" },
    { name: "藏式牦牛肉火锅", category: "food", address: "九寨沟口彭丰村", location: { lng: 103.93, lat: 33.27 }, rating: "4.7" },
  ],
  杭州: [
    { name: "西湖风景名胜区", category: "scenic", address: "杭州市西湖区龙井路", location: { lng: 120.14, lat: 30.24 }, rating: "4.9" },
    { name: "灵隐寺", category: "scenic", address: "杭州市西湖区灵隐路", location: { lng: 120.10, lat: 30.24 }, rating: "4.8" },
    { name: "西湖醋鱼·知味观", category: "food", address: "杭州市上城区仁和路", location: { lng: 120.16, lat: 30.25 }, rating: "4.6" },
  ],
  黄山: [
    { name: "迎客松·光明顶", category: "scenic", address: "黄山市黄山区汤口镇", location: { lng: 118.17, lat: 30.13 }, rating: "4.9" },
    { name: "宏村古村落", category: "scenic", address: "黄山市黟县宏村镇", location: { lng: 117.99, lat: 30.00 }, rating: "4.8" },
    { name: "徽州臭鳜鱼", category: "food", address: "黄山市屯溪老街", location: { lng: 118.31, lat: 29.71 }, rating: "4.7" },
  ],
  大理: [
    { name: "洱海生态廊道", category: "scenic", address: "大理白族自治州大理市", location: { lng: 100.20, lat: 25.73 }, rating: "4.9" },
    { name: "崇圣寺三塔", category: "scenic", address: "大理古城北侧", location: { lng: 100.15, lat: 25.71 }, rating: "4.8" },
    { name: "白族酸辣鱼", category: "food", address: "大理古城复兴路", location: { lng: 100.16, lat: 25.69 }, rating: "4.7" },
  ],
  丽江: [
    { name: "玉龙雪山蓝月谷", category: "scenic", address: "丽江市玉龙县", location: { lng: 100.25, lat: 27.12 }, rating: "4.9" },
    { name: "丽江古城四方街", category: "scenic", address: "丽江市古城区", location: { lng: 100.23, lat: 26.87 }, rating: "4.8" },
    { name: "腊排骨火锅", category: "food", address: "丽江古城象山市场", location: { lng: 100.24, lat: 26.88 }, rating: "4.7" },
  ],
  香格里拉: [
    { name: "普达措国家公园", category: "scenic", address: "迪庆州香格里拉市建塘镇", location: { lng: 99.95, lat: 27.83 }, rating: "4.9" },
    { name: "松赞林寺", category: "scenic", address: "迪庆州香格里拉市尼旺路", location: { lng: 99.70, lat: 27.86 }, rating: "4.8" },
    { name: "青稞饼·酥油茶", category: "food", address: "独克宗古城月光广场", location: { lng: 99.71, lat: 27.81 }, rating: "4.7" },
  ],
  北京: [
    { name: "故宫博物院", category: "scenic", address: "北京市东城区景山前街4号", location: { lng: 116.40, lat: 39.92 }, rating: "5.0" },
    { name: "慕田峪长城", category: "scenic", address: "北京市怀柔区渤海镇", location: { lng: 116.56, lat: 40.43 }, rating: "4.9" },
    { name: "老北京烤鸭", category: "food", address: "北京市东城区前门大街", location: { lng: 116.40, lat: 39.89 }, rating: "4.8" },
  ],
  西安: [
    { name: "秦始皇帝陵博物院", category: "scenic", address: "西安市临潼区秦陵北路", location: { lng: 109.27, lat: 34.38 }, rating: "4.9" },
    { name: "大唐不夜城", category: "scenic", address: "西安市雁塔区慈恩路", location: { lng: 108.96, lat: 34.21 }, rating: "4.8" },
    { name: "回民街肉夹馍", category: "food", address: "西安市莲湖区北院门", location: { lng: 108.94, lat: 34.26 }, rating: "4.7" },
  ],
  敦煌: [
    { name: "莫高窟", category: "scenic", address: "酒泉市敦煌市东南25公里", location: { lng: 94.81, lat: 40.04 }, rating: "5.0" },
    { name: "鸣沙山月牙泉", category: "scenic", address: "酒泉市敦煌市鸣山路", location: { lng: 94.67, lat: 40.09 }, rating: "4.9" },
    { name: "驴肉黄面·杏皮水", category: "food", address: "敦煌市沙洲夜市", location: { lng: 94.66, lat: 40.14 }, rating: "4.7" },
  ],
  嘉峪关: [
    { name: "嘉峪关关城", category: "scenic", address: "嘉峪关市峪泉镇", location: { lng: 98.22, lat: 39.80 }, rating: "4.9" },
    { name: "悬臂长城", category: "scenic", address: "嘉峪关市西北11公里", location: { lng: 98.20, lat: 39.86 }, rating: "4.7" },
    { name: "烤肉·搓鱼面", category: "food", address: "嘉峪关市大唐美食街", location: { lng: 98.29, lat: 39.77 }, rating: "4.6" },
  ],
  桂林: [
    { name: "漓江兴坪古镇", category: "scenic", address: "桂林市阳朔县兴坪镇", location: { lng: 110.52, lat: 24.92 }, rating: "4.9" },
    { name: "象鼻山景区", category: "scenic", address: "桂林市象山区滨江路", location: { lng: 110.30, lat: 25.27 }, rating: "4.8" },
    { name: "桂林米粉·啤酒鱼", category: "food", address: "阳朔县西街", location: { lng: 110.50, lat: 24.78 }, rating: "4.7" },
  ],
  苏州: [
    { name: "拙政园", category: "scenic", address: "苏州市姑苏区东北街178号", location: { lng: 120.63, lat: 31.32 }, rating: "4.9" },
    { name: "平江路历史街区", category: "scenic", address: "苏州市姑苏区平江路", location: { lng: 120.63, lat: 31.31 }, rating: "4.8" },
    { name: "松鼠桂鱼·苏式汤面", category: "food", address: "苏州市姑苏区观前街", location: { lng: 120.62, lat: 31.31 }, rating: "4.8" },
  ],
  拉萨: [
    { name: "布达拉宫", category: "scenic", address: "拉萨市城关区北京中路35号", location: { lng: 91.12, lat: 29.66 }, rating: "5.0" },
    { name: "大昭寺·八廓街", category: "scenic", address: "拉萨市城关区八廓西街", location: { lng: 91.13, lat: 29.65 }, rating: "4.9" },
    { name: "甜茶馆·藏面", category: "food", address: "拉萨市城关区八廓街", location: { lng: 91.13, lat: 29.65 }, rating: "4.7" },
  ],
  三亚: [
    { name: "蜈支洲岛", category: "scenic", address: "三亚市海棠区林旺镇", location: { lng: 109.76, lat: 18.31 }, rating: "4.9" },
    { name: "亚龙湾热带天堂森林公园", category: "scenic", address: "三亚市吉阳区亚龙湾", location: { lng: 109.64, lat: 18.23 }, rating: "4.8" },
    { name: "椰子鸡·清补凉", category: "food", address: "三亚市吉阳区大东海", location: { lng: 109.52, lat: 18.22 }, rating: "4.8" },
  ],
  厦门: [
    { name: "鼓浪屿", category: "scenic", address: "厦门市思明区鼓浪屿", location: { lng: 118.07, lat: 24.44 }, rating: "4.9" },
    { name: "环岛路·曾厝垵", category: "scenic", address: "厦门市思明区环岛南路", location: { lng: 118.13, lat: 24.42 }, rating: "4.7" },
    { name: "沙茶面·土笋冻", category: "food", address: "厦门市思明区八市", location: { lng: 118.08, lat: 24.46 }, rating: "4.8" },
  ],
  青岛: [
    { name: "栈桥·八大关", category: "scenic", address: "青岛市市南区太平路", location: { lng: 120.32, lat: 36.06 }, rating: "4.8" },
    { name: "崂山风景区", category: "scenic", address: "青岛市崂山区崂山路", location: { lng: 120.63, lat: 36.14 }, rating: "4.8" },
    { name: "原浆鲜啤·辣炒蛤蜊", category: "food", address: "青岛市市北区登州路", location: { lng: 120.34, lat: 36.08 }, rating: "4.7" },
  ],
};

/* ---------- Coordinate Conversion: GCJ-02 (AMap) -> WGS-84 (Our GeoJSON) ---------- */

const PI = Math.PI;
const A = 6378245.0;
const EE = 0.00669342162296594323;

function outOfChina(lng: number, lat: number) {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
}

function transformLat(x: number, y: number) {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}

function transformLng(x: number, y: number) {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
  return ret;
}

export function gcj02ToWgs84(lng: number, lat: number): LngLat {
  if (outOfChina(lng, lat)) return { lng, lat };
  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);
  const radLat = (lat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI);
  return { lng: lng - dLng, lat: lat - dLat };
}

export function haversineKm(a: LngLat, b: LngLat): number {
  const toRad = PI / 180;
  const dLat = (b.lat - a.lat) * toRad;
  const dLng = (b.lng - a.lng) * toRad;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

export function lookupLocalPlace(query: string): TripStop | null {
  const q = query.trim().replace(/(省|市|区|县|特别行政区|自治区)$/g, "");
  if (!q) return null;
  const exact = ALL_QUICK_CITIES.find((c) => c.name === q);
  if (exact) return { name: exact.name, location: { lng: exact.lng, lat: exact.lat } };
  const fuzzy = ALL_QUICK_CITIES.find((c) => c.name.includes(q) || q.includes(c.name));
  if (fuzzy) return { name: fuzzy.name, location: { lng: fuzzy.lng, lat: fuzzy.lat } };
  const prov = weatherCities.find((c) => c.province.includes(q));
  if (prov) return { name: prov.city, location: { lng: prov.lng, lat: prov.lat } };
  return null;
}

export function buildLocalFallbackRoute(stops: TripStop[], mode: TripMode): TripRouteResult {
  const path: LngLat[] = [];
  let totalKm = 0;

  for (let i = 0; i < stops.length - 1; i += 1) {
    const a = stops[i].location;
    const b = stops[i + 1].location;
    const dist = haversineKm(a, b);
    // Approximate road curvature factor relative to straight-line distance
    totalKm += dist * (mode === "driving" ? 1.24 : 1.18);

    const steps = Math.max(20, Math.min(48, Math.round(dist / 28)));
    const midLng = (a.lng + b.lng) / 2;
    const midLat = (a.lat + b.lat) / 2;
    const dx = b.lng - a.lng;
    const dy = b.lat - a.lat;
    const len = Math.hypot(dx, dy) || 1;
    // Gentle scenic curve normal so routes don't look like rigid rulers
    const bend = Math.min(0.9, dist / 650) * (i % 2 === 0 ? 1 : -1);
    const ctrlLng = midLng + (-dy / len) * bend;
    const ctrlLat = midLat + (dx / len) * bend;

    for (let s = i === 0 ? 0 : 1; s <= steps; s += 1) {
      const t = s / steps;
      const omt = 1 - t;
      path.push({
        lng: omt * omt * a.lng + 2 * omt * t * ctrlLng + t * t * b.lng,
        lat: omt * omt * a.lat + 2 * omt * t * ctrlLat + t * t * b.lat,
      });
    }
  }

  const speedKmh = mode === "driving" ? 82 : mode === "riding" ? 17 : 4.6;
  return {
    source: "local",
    mode,
    stops,
    distanceKm: Math.round(totalKm),
    durationMin: Math.max(10, Math.round((totalKm / speedKmh) * 60)),
    path,
    note: "本地演示轨迹（在 .env.local 配置 AMAP_MAPS_API_KEY 可自动切换高德实时路网）",
  };
}

export function buildLocalFallbackPois(city: string, type?: "scenic" | "food"): MapPoi[] {
  const clean = city.trim().replace(/(市|省|区|县)$/g, "");
  const matchedKey = Object.keys(LOCAL_POIS).find((k) => k.includes(clean) || clean.includes(k));
  const rawList = matchedKey
    ? LOCAL_POIS[matchedKey]
    : [
        {
          name: `${clean || "目的地"}地标风光`,
          category: "scenic" as const,
          address: `${city}核心文旅区域`,
          location: lookupLocalPlace(city)?.location ?? { lng: 116.41, lat: 39.9 },
          rating: "4.8",
        },
        {
          name: `${clean || "当地"}特色老字号`,
          category: "food" as const,
          address: `${city}主城区美食街区`,
          location: lookupLocalPlace(city)?.location ?? { lng: 116.41, lat: 39.9 },
          rating: "4.7",
        },
      ];

  return rawList
    .filter((p) => !type || p.category === type)
    .map((p, idx) => ({
      ...p,
      id: `local-${clean}-${idx}`,
      city: matchedKey || city,
      source: "local" as const,
    }));
}
