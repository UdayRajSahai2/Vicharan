/** Map file in public/data/ of every body that has one (Earth has several: see main.ts). */
export const BODY_MAP_FILES: Readonly<Record<string, string>> = {
  // Solar System Scope 2k maps, fetched by scripts/fetch-planet-textures.ts.
  Sun: "2k_sun.jpg",
  Mercury: "2k_mercury.jpg",
  Venus: "2k_venus_atmosphere.jpg",
  Moon: "2k_moon.jpg",
  Mars: "2k_mars.jpg",
  Jupiter: "2k_jupiter.jpg",
  Saturn: "2k_saturn.jpg",
  Uranus: "2k_uranus.jpg",
  Neptune: "2k_neptune.jpg",
  // USGS and NASA/JPL mosaics, fetched by scripts/fetch-moon-maps.ts.
  Io: "io.jpg",
  Europa: "europa.jpg",
  Ganymede: "ganymede.jpg",
  Callisto: "callisto.jpg",
  Pluto: "pluto.jpg",
  Phobos: "phobos.jpg",
  Mimas: "mimas.jpg",
  Enceladus: "enceladus.jpg",
  Tethys: "tethys.jpg",
  Dione: "dione.jpg",
  Rhea: "rhea.jpg",
  Iapetus: "iapetus.jpg",
  Triton: "triton.jpg",
  Charon: "charon.jpg",
};
