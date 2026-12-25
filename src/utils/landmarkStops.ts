export const LANDMARK_PROVINCES = [
  "北京市", "浙江省", "四川省", "陕西省", "山东省", "广东省",
  "上海市", "西藏自治区", "云南省", "黑龙江省", "新疆维吾尔自治区",
  "青海省", "甘肃省", "宁夏回族自治区", "内蒙古自治区", "山西省",
  "河南省", "湖北省", "重庆市", "贵州省", "广西壮族自治区", "海南省",
  "澳门特别行政区", "香港特别行政区", "台湾省", "福建省", "江西省",
  "湖南省", "安徽省", "江苏省", "辽宁省", "吉林省", "河北省", "天津市",
] as const;

export type LandmarkProvince = typeof LANDMARK_PROVINCES[number];

export function isLandmark(name: string | null): name is LandmarkProvince {
  return LANDMARK_PROVINCES.some(province => province === name);
}
