import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const geo = "public/assets/geo";
const centres = new Map();
function collect(path, capital) {
  const { features } = JSON.parse(readFileSync(path, "utf8"));
  for (const { properties } of features) {
    if (!properties?.name || !properties.center) continue;
    const [x, y] = properties.center.map(n => +n.toFixed(3));
    centres.set(x + "," + y, [x, y, capital ? 1 : 0]);
  }
}
for (const name of readdirSync(geo + "/provinces").sort()) {
  if (name.endsWith("_full.json")) collect(geo + "/provinces/" + name, false);
}
collect(geo + "/china-provinces.geojson", true);
writeFileSync("src/data/cityCentres.json", "[\n" + [...centres.values()].map(p => "  " + JSON.stringify(p)).join(",\n") + "\n]\n");
console.log(centres.size, "atlas light centres");
