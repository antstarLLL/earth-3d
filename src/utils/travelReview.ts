import type { TravelCatalogue } from "@/lib/travelArchive";

export type TravelSummary = { visitCount: number; cityCount: number; photoCount: number };

type AnnualProvince = { provinceName: string; months: Set<number>; cities: Set<string>; photoCount: number };

export type AnnualTravelReview = {
  year: string;
  summary: TravelSummary;
  stops: { provinceName: string; months: number[]; cityCount: number }[];
  monthlyProvinceCounts: number[];
};

const months = Array.from({ length: 12 }, (_, i) => i + 1);

function recordedMonth(date: string | null) {
  if (!date) return undefined;
  const match = date.match(/^(\d{4}-(?:0[1-9]|1[0-2]))(?:-(?:0[1-9]|[12]\d|3[01]))?$/);
  if (!match) return undefined;
  if (date.length === 10) {
    const day = new Date(`${date}T00:00:00Z`);
    if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) return undefined;
  }
  return match[1];
}

export function buildTravelJournal(catalogue: TravelCatalogue, originalCatalogue: TravelCatalogue = {}) {
  const byYear = new Map<string, Map<string, AnnualProvince>>();
  const visits = Object.entries(catalogue).filter(([, province]) => province.visited).map(([provinceName, province]) => {
    let firstMonth: string | undefined;
    const cities = Object.entries(province.cities).filter(([, city]) => city.visited);
    const original = originalCatalogue[provinceName];

    function record(date: string | null, cityName?: string, photo = false) {
      const month = recordedMonth(date);
      if (!month) return;
      if (!firstMonth || month < firstMonth) firstMonth = month;
      const year = month.slice(0, 4);
      let provinces = byYear.get(year);
      if (!provinces) byYear.set(year, provinces = new Map());
      let stop = provinces.get(provinceName);
      if (!stop) {
        stop = { provinceName, months: new Set(), cities: new Set(), photoCount: 0 };
        provinces.set(provinceName, stop);
      }
      stop.months.add(Number(month.slice(5)));
      if (cityName) stop.cities.add(cityName);
      if (photo) stop.photoCount += 1;
    }

    record(province.lastVisit);
    // Local imports advance lastVisit while the seed remains evidence of an earlier visit.
    if (original?.visited && original.lastVisit !== province.lastVisit) record(original.lastVisit);
    for (const [cityName, city] of cities) {
      record(city.lastVisit, cityName);
      const originalCity = original?.cities[cityName];
      if (originalCity?.visited && originalCity.lastVisit !== city.lastVisit) record(originalCity.lastVisit, cityName);
      for (const photo of city.photos) record(photo.date, cityName, true);
    }
    return {
      provinceName,
      firstMonth,
      adcode: province.adcode,
      cover: cities.flatMap(([, city]) => city.photos).find(photo => photo.localId)?.url,
      lastVisit: province.lastVisit,
      cityCount: cities.length,
      photoCount: province.photoCount,
      locations: Object.keys(province.cities).join("、"),
    };
  }).sort((a, b) => (b.lastVisit ?? "").localeCompare(a.lastVisit ?? ""));

  const summary: TravelSummary = {
    visitCount: visits.length,
    cityCount: visits.reduce((count, visit) => count + visit.cityCount, 0),
    photoCount: visits.reduce((count, visit) => count + visit.photoCount, 0),
  };
  const route = [...visits]
    .sort((a, b) => (a.firstMonth ?? "9999-99").localeCompare(b.firstMonth ?? "9999-99"))
    .map(visit => visit.provinceName);

  const reviews: AnnualTravelReview[] = [...byYear].sort(([a], [b]) => b.localeCompare(a)).map(([year, provinces]) => {
    const stops = [...provinces.values()];
    return {
      year,
      summary: {
        visitCount: stops.length,
        cityCount: stops.reduce((count, stop) => count + stop.cities.size, 0),
        photoCount: stops.reduce((count, stop) => count + stop.photoCount, 0),
      },
      stops: stops.map(stop => ({
        provinceName: stop.provinceName,
        months: [...stop.months].sort((a, b) => a - b),
        cityCount: stop.cities.size,
      })).sort((a, b) => a.months[0] - b.months[0]),
      monthlyProvinceCounts: months.map(month => stops.filter(stop => stop.months.has(month)).length),
    };
  });
  return { summary, visits, route, reviews };
}
