import { describe, expect, it } from "vitest";
import stars from "../../public/data/stars.json";
import {
  classFromTemperature,
  colourTemperatureK,
  isStarCatalogue,
  reduceHygCsv,
  resolveClassCode,
  SPECTRAL_CLASSES,
  splitCsvLine,
  temperatureFromBvK,
} from "./star-catalogue";

/** A two-entry colour table, enough for format checks. */
const colours = { minK: 2_000, maxK: 40_000, rgb: [1, 0.5, 0.2, 0.4, 0.5, 1] };

const code = (c: (typeof SPECTRAL_CLASSES)[number]) => SPECTRAL_CLASSES.indexOf(c);

describe("splitCsvLine", () => {
  it("handles quoted fields, empty fields and escaped quotes", () => {
    expect(splitCsvLine('1,"a,b",,"say ""hi"""')).toEqual(["1", "a,b", "", 'say "hi"']);
  });
});

describe("temperatureFromBvK", () => {
  // The Sun: B−V 0.656 (HYG row 0); effective temperature 5,772 K (IAU 2015 Resolution B3).
  it("gives the Sun's temperature within 1%", () => {
    expect(Math.abs(temperatureFromBvK(0.656) - 5772) / 5772).toBeLessThan(0.01);
  });
});

describe("resolveClassCode", () => {
  it("keeps the listed class when B−V roughly agrees", () => {
    expect(resolveClassCode("G2V", 0.656)).toEqual({ code: code("G"), overridden: false });
  });

  // HYG v4.1 lists Capella (B−V 0.795, really G-type) as "M1: comp".
  it("uses B−V when the listed class is two or more classes off", () => {
    expect(resolveClassCode("M1: comp", 0.795)).toEqual({ code: code("G"), overridden: true });
  });

  it("uses the listed class when B−V is missing", () => {
    expect(resolveClassCode("K3V", undefined).code).toBe(code("K"));
  });

  it("classes temperatures at the boundaries", () => {
    expect(classFromTemperature(30_000)).toBe(code("O"));
    expect(classFromTemperature(5_772)).toBe(code("G"));
    expect(classFromTemperature(1_000)).toBe(code("M"));
  });
});

describe("colourTemperatureK", () => {
  it("keeps a temperature that fits the class", () => {
    expect(colourTemperatureK(5_600, code("G"))).toBe(5_600);
    expect(colourTemperatureK(60_000, code("O"))).toBe(60_000);
  });

  // Betelgeuse (M2Ib): its B−V gives a K star's temperature, but it is an M star.
  it("holds a temperature outside the class at the class's edge", () => {
    expect(colourTemperatureK(3_790, code("M"))).toBe(3_700);
    expect(colourTemperatureK(9_000, code("B"))).toBe(10_000);
  });

  it("falls back to the class, then to the temperature alone, then to nothing", () => {
    expect(colourTemperatureK(0, code("A"))).toBe(8_750);
    expect(colourTemperatureK(8_000, SPECTRAL_CLASSES.length)).toBe(8_000);
    expect(colourTemperatureK(0, SPECTRAL_CLASSES.length)).toBeUndefined();
  });
});

describe("reduceHygCsv", () => {
  const csv = [
    '"id","proper","ra","dec","dist","mag","spect","ci","lum","con"',
    "0,Sol,0.0,0.0,0.0,-26.7,G2V,0.656,1,",
    "1,Sirius,6.75248,-16.7161,2.6371,-1.44,A0m...,0.009,22.824433,CMa",
    "2,,1.0,2.0,50,9.1,F5,0.482,3,Psc",
    "3,Capella,5.27815,45.998,13.1234,0.08,M1: comp,0.795,150.8,Aur",
    "4,,,1.0,10,3.0,K0,,1,Ori",
    "5,Nowhere,2.0,3.0,100000,5.0,B3,,,",
  ].join("\n");

  it("skips the Sun, faint stars and rows without a position; sorts brightest first", () => {
    const { catalogue, classOverrides } = reduceHygCsv(csv, 6.5, "test", colours);
    expect(catalogue.count).toBe(3);
    expect(catalogue.stars).toEqual([
      6.75248, -16.7161, -1.44, code("A"), 10010, 5.27815, 45.998, 0.08, code("G"), 5300, 2.0, 3.0, 5.0, code("B"), 0,
    ]);
    expect(classOverrides).toBe(1);
    expect(isStarCatalogue(catalogue)).toBe(true);
  });

  it("keeps proper names with distance in light-years, sorted by name", () => {
    const { catalogue } = reduceHygCsv(csv, 6.5, "test", colours);
    expect(catalogue.named.map((n) => n.name)).toEqual(["Capella", "Nowhere", "Sirius"]);
    const sirius = catalogue.named.find((n) => n.name === "Sirius");
    expect(sirius?.index).toBe(0);
    // 2.6371 pc × 3.26156 ly/pc = 8.601 ly
    expect(sirius?.distanceLy).toBe(8.601);
    expect(sirius?.luminositySun).toBe(22.8);
    expect(sirius?.constellation).toBe("CMa");
    expect(catalogue.named.find((n) => n.name === "Nowhere")?.distanceLy).toBeNull();
  });
});

describe("isStarCatalogue", () => {
  it("accepts the committed public/data/stars.json", () => {
    expect(isStarCatalogue(stars)).toBe(true);
  });

  it("rejects malformed data", () => {
    const good = {
      format: "vicharan-stars-3",
      source: "s",
      licence: "l",
      magLimit: 6.5,
      count: 1,
      stars: [1, 2, 3, 0, 5800],
      named: [],
      colours,
    };
    expect(isStarCatalogue(good)).toBe(true);
    expect(isStarCatalogue(null)).toBe(false);
    expect(isStarCatalogue({ ...good, format: "other" })).toBe(false);
    expect(isStarCatalogue({ ...good, count: 2 })).toBe(false);
    expect(isStarCatalogue({ ...good, stars: [24, 2, 3, 0, 5800] })).toBe(false);
    expect(isStarCatalogue({ ...good, stars: [1, 91, 3, 0, 5800] })).toBe(false);
    expect(isStarCatalogue({ ...good, stars: [1, 2, "3", 0, 5800] })).toBe(false);
    expect(isStarCatalogue({ ...good, stars: [1, 2, 3, 9, 5800] })).toBe(false);
    expect(isStarCatalogue({ ...good, stars: [1, 2, 3, 0, -1] })).toBe(false);
    expect(isStarCatalogue({ ...good, colours: { ...colours, rgb: [1, 2, 0, 0, 0, 0] } })).toBe(false);
    const named = { index: 0, name: "Vega", constellation: "Lyr", distanceLy: 25, spect: "A0V", luminositySun: 50, temperatureK: 9600 };
    expect(isStarCatalogue({ ...good, named: [named] })).toBe(true);
    expect(isStarCatalogue({ ...good, named: [{ ...named, index: 1 }] })).toBe(false);
    expect(isStarCatalogue({ ...good, named: [{ ...named, name: "" }] })).toBe(false);
    expect(isStarCatalogue({ ...good, named: [{ ...named, distanceLy: -1 }] })).toBe(false);
    expect(isStarCatalogue({ ...good, named: undefined })).toBe(false);
    expect(isStarCatalogue({ ...good, named: [{ ...named, constellation: "<b>" }] })).toBe(false);
  });
});
