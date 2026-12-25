export type CountryInfo = {
  id: string;
  name: string;
  nameZh: string;
  flag: string;
  capital: string;
  population: string;
  area: string;
  region: string;
};

export const MYTH_COUNTRY_INFO: Record<string, CountryInfo> = {
  china: {
    id: "china",
    name: "China",
    nameZh: "中国",
    flag: "🇨🇳",
    capital: "北京",
    population: "14.08 亿+",
    area: "9,596,961 km²",
    region: "亚洲",
  },
  india: {
    id: "india",
    name: "India",
    nameZh: "印度",
    flag: "🇮🇳",
    capital: "新德里",
    population: "14.2 亿+",
    area: "3,287,263 km²",
    region: "亚洲",
  },
  greece: {
    id: "greece",
    name: "Greece",
    nameZh: "希腊",
    flag: "🇬🇷",
    capital: "雅典",
    population: "1,040 万",
    area: "131,957 km²",
    region: "欧洲",
  },
  libya: {
    id: "libya",
    name: "Libya",
    nameZh: "利比亚",
    flag: "🇱🇾",
    capital: "的黎波里",
    population: "690 万",
    area: "1,759,541 km²",
    region: "非洲",
  },
  mexico: {
    id: "mexico",
    name: "Mexico",
    nameZh: "墨西哥",
    flag: "🇲🇽",
    capital: "墨西哥城",
    population: "1.28 亿",
    area: "1,964,375 km²",
    region: "北美洲",
  },
  norway: {
    id: "norway",
    name: "Norway",
    nameZh: "挪威",
    flag: "🇳🇴",
    capital: "奥斯陆",
    population: "550 万",
    area: "385,207 km²",
    region: "欧洲",
  },
};

export function getCountryInfo(mythId: string): CountryInfo | undefined {
  return MYTH_COUNTRY_INFO[mythId];
}
