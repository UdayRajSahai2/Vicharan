/**
 * Downloads global mosaics of the moons that have been photographed all over, and of Pluto, into public/data/,
 * unmodified: USGS Astrogeology's 1024 px versions, and NASA/JPL's of Mimas. Made from NASA Viking, Voyager,
 * Galileo, Cassini and New Horizons images; public domain
 * (docs/data-sources.md). Black areas were never photographed well; render/moon-map.ts fills them.
 *
 * Run by hand (Node 24 runs TypeScript directly):
 *   node scripts/fetch-moon-maps.ts
 *
 * Polite: one request at a time, a pause between requests, fourteen requests in total. Skips files that
 * already exist. Optional: set VICHARAN_CONTACT (an email or URL) for the User-Agent.
 */
import { existsSync, writeFileSync } from "node:fs";

/** Product pages: https://astrogeology.usgs.gov/search/map/<page> */
const FILES = [
  {
    name: "io.jpg",
    page: "io_galileo_ssi_voyager_color_merged_global_mosaic_1km",
    url: "https://astrogeology.usgs.gov/ckan/dataset/f6924861-ce9c-490d-8a4b-7812a20f2de5/resource/a9fab679-8081-4144-9f58-45848836c8f5/download/full.jpg",
  },
  {
    name: "europa.jpg",
    page: "europa_voyager_galileo_ssi_global_mosaic_500m",
    url: "https://astrogeology.usgs.gov/ckan/dataset/4080036f-afc5-422e-abe9-1c0c8e4f98ea/resource/3647e7b3-425e-4dcf-951b-cc4a22fb0129/download/europa_voyager_galileossi_global_mosaic_500m_1024.jpg",
  },
  {
    name: "ganymede.jpg",
    page: "ganymede_voyager_galileo_simple_cylindrical",
    url: "https://astrogeology.usgs.gov/ckan/dataset/b2d0bf2c-1335-424b-a952-da3d8374723b/resource/19e807a2-9eee-4f24-9965-5e25f0bcb9fc/download/full.jpg",
  },
  {
    name: "callisto.jpg",
    page: "callisto_galileo_voyager_simple_cylindrical_global_map",
    url: "https://astrogeology.usgs.gov/ckan/dataset/842a3a75-af37-40ff-bf83-78ee5c76afb2/resource/b16c6dfd-199e-449e-9875-1361c1858af3/download/full.jpg",
  },
  {
    name: "pluto.jpg",
    page: "pluto_new_horizons_lorri_mvic_global_mosaic_300m",
    url: "https://astrogeology.usgs.gov/ckan/dataset/a5f1b7f4-9822-4697-a201-e23ef4bd3e16/resource/96be2aa1-f384-4a9f-9458-a8431a0e7956/download/pluto_newhorizons_global_mosaic_300m_jul2017_1024.jpg",
  },
  {
    name: "phobos.jpg",
    page: "phobos_viking_global_mosaic_5m",
    url: "https://astrogeology.usgs.gov/ckan/dataset/85290c2c-7524-44ba-9251-61ea69fcd9dd/resource/876ae3aa-ac7b-434c-86f4-a2e50cc9826d/download/phobos_viking_mosaic_dlrcontrol_1024.jpg",
  },
  {
    name: "enceladus.jpg",
    page: "enceladus_cassini_global_mosaic_110m",
    url: "https://astrogeology.usgs.gov/ckan/dataset/30bff65e-56bb-4fd1-bd04-edd9bc2e77d0/resource/19ba2e14-9ceb-45e6-8cc8-e784e36ed4f0/download/full.jpg",
  },
  {
    name: "tethys.jpg",
    page: "tethys_cassini_global_mosaic_293m",
    url: "https://astrogeology.usgs.gov/ckan/dataset/e40296c1-b4bf-46d8-86af-4b6cf0301b0c/resource/36d40203-d9b3-447e-9004-c3dc100bde04/download/full.jpg",
  },
  {
    name: "dione.jpg",
    page: "dione_cassini_voyager_global_mosaic_154m",
    url: "https://astrogeology.usgs.gov/ckan/dataset/acb98ae6-ec50-42df-9a74-142d177bbe6d/resource/8a6a8ada-42e1-4b92-b13e-c63493133efc/download/full.jpg",
  },
  {
    name: "rhea.jpg",
    page: "rhea_cassini_voyager_global_mosaic_417m",
    url: "https://astrogeology.usgs.gov/ckan/dataset/22bc1015-d9c9-4212-86c3-e42061b204d4/resource/77fa77f8-6d6b-4072-9360-17138caa6e7d/download/full.jpg",
  },
  {
    name: "iapetus.jpg",
    page: "iapetus_cassini_voyager_global_mosaic_803m",
    url: "https://astrogeology.usgs.gov/ckan/dataset/6ac8ecfb-36e7-4113-8d16-c92ba857c3d7/resource/141c2d1e-aa01-4e2f-969a-e46a581db4b9/download/full.jpg",
  },
  {
    name: "triton.jpg",
    page: "triton_voyager_2_global_color_mosaic_600m",
    url: "https://astrogeology.usgs.gov/ckan/dataset/445b4c39-e87a-4e4d-88a8-e48d8e755c5c/resource/de0ba9f1-303e-4e5f-a99a-3201fba9a764/download/triton_voyager2_clrmosaic_1024.jpg",
  },
  {
    name: "charon.jpg",
    page: "charon_new_horizons_global_mosaic_300m",
    url: "https://astrogeology.usgs.gov/ckan/dataset/93827f6c-8feb-42b6-98e6-b0ce57c7d2c8/resource/1abf318c-3290-4aa0-932e-a34f32d7f6ad/download/charon_newhorizons_global_mosaic_300m_jul2017_1024.jpg",
  },
  {
    // Not from USGS: NASA/JPL-Caltech/Space Science Institute, https://photojournal.jpl.nasa.gov/catalog/PIA17214
    name: "mimas.jpg",
    page: "PIA17214",
    url: "https://images-assets.nasa.gov/image/PIA17214/PIA17214~large.jpg",
  },
] as const;

const contact = process.env.VICHARAN_CONTACT;
const userAgent = contact ? `vicharan-data-script (${contact})` : "vicharan-data-script";

for (const { name, url } of FILES) {
  const dst = new URL(`../public/data/${name}`, import.meta.url);
  if (existsSync(dst)) {
    console.log(`${name}: already there`);
    continue;
  }
  const res = await fetch(url, { headers: { "User-Agent": userAgent } });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/")) throw new Error(`${name}: HTTP ${res.status}, ${type}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  writeFileSync(dst, bytes);
  console.log(`${name}: ${Math.round(bytes.length / 1024)} KB`);
  await new Promise((r) => setTimeout(r, 1000));
}
