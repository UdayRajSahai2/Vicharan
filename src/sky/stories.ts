/**
 * One or two sentences about each world: why it is worth the trip. Every claim is from a NASA page or
 * fact sheet, read 2026-12-28 (sources beside each), or follows from numbers on the body's card.
 */
export const STORIES: Readonly<Record<string, string>> = {
  // science.nasa.gov/sun/facts: 99.8% of the solar system's mass.
  Sun: "Nearly everything there is here. The Sun holds 99.8% of the solar system’s mass; every planet, moon and person is in the remainder.",
  // Mercury Fact Sheet: day 4,222.6 h (176 days), year 88 days.
  Mercury: "From one sunrise to the next takes 176 Earth days. Mercury goes around the Sun twice in that time, so a day here is two years long.",
  // science.nasa.gov/venus/venus-facts: hottest planet, hot enough to melt lead, spins the other way.
  Venus: "The hottest planet, though not the closest to the Sun. Its thick air traps heat until the ground could melt lead.",
  // The day–night line is computed (sky/rotation.ts).
  Earth: "Home. The line between day and night is where it is at this moment, and somewhere along it people are watching the Sun come up.",
  // science.nasa.gov/moon: twelve people walked here, Apollo 11 (1969) to Apollo 17 (1972).
  Moon: "Between 1969 and 1972, twelve people walked here. Their footprints have no wind or rain to wear them away.",
  // science.nasa.gov/mars/facts: largest volcano; ancient river valleys, deltas and lakebeds.
  Mars: "Dry riverbeds, deltas and lakebeds say that water once ran here. It also has the largest volcano in the solar system, Olympus Mons.",
  // science.nasa.gov/jupiter/jupiter-facts: more than twice the material of the other bodies combined.
  Jupiter: "Put every other planet, moon, asteroid and comet together, and Jupiter still holds more than twice as much.",
  // science.nasa.gov/jupiter/jupiter-moons/io/facts: most volcanically active, hundreds of volcanoes.
  Io: "The most volcanically active world we know. Hundreds of volcanoes, some throwing lava fountains dozens of kilometres high.",
  // science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts: ocean may hold twice Earth's water.
  Europa: "Under this cracked ice there is probably an ocean, with perhaps twice as much water as all of Earth’s.",
  // science.nasa.gov/jupiter/jupiter-moons/ganymede/facts: largest moon, only moon with its own field.
  Ganymede: "The largest moon in the solar system, bigger than Mercury, and the only moon with a magnetic field of its own.",
  // science.nasa.gov/jupiter/jupiter-moons/callisto/facts: oldest, most heavily cratered surface.
  Callisto: "The oldest and most heavily cratered surface in the solar system: a record of nearly everything that ever hit it.",
  // science.nasa.gov/saturn/facts: main rings typically about 10 m thick. Width: A ring outer edge 136,780 km.
  Saturn: "The bright rings are some 270,000 km across, yet typically only about 10 metres thick. They are billions of separate pieces of ice and rock.",
  // Uranus Fact Sheet: obliquity 97.77°. science.nasa.gov/uranus/facts.
  Uranus: "It rolls around the Sun on its side. Each pole in turn faces the Sun while the other sits through a 21-year winter night.",
  // science.nasa.gov/neptune/neptune-facts: found 1846 where Le Verrier's sums said; first orbit since, 2011; 900 times.
  Neptune: "Found in 1846 with arithmetic: its pull on Uranus gave it away before anyone knew where to look. Sunlight here is about 900 times dimmer than at home.",
  // science.nasa.gov/dwarf-planets/pluto/facts: heart photographed by New Horizons, July 2015. South: never lit during the flyby.
  Pluto: "Until New Horizons flew past in July 2015, this was a blur in our best telescopes. It turned out to have a heart. The far south is still unmapped.",
  // Moons below: science.nasa.gov/<path>/, read 2026-12-28.
  // mars/moons/phobos: gaining 1.8 m a century; crash in 50 million years or break into a ring
  Phobos: "Falling, very slowly. Phobos drops 1.8 metres closer to Mars every century, and in about 50 million years it will hit the planet or break up into a ring.",
  // mars/moons/deimos; radius: JPL
  Deimos: "The smaller and farther of Mars’s two moons, only about 12 km across. Loose dust has half filled its craters, so it looks smoother than Phobos.",
  // jupiter/jupiter-moons/amalthea
  Amalthea: "The reddest object in the solar system, and too small to have pulled itself round. It laps Jupiter twice a day.",
  // saturn/moons/mimas; map: PIA17214
  Mimas: "One crater, Herschel, stretches a third of the way across this little moon. It turned Mimas into an eye.",
  // saturn/moons/enceladus
  Enceladus: "It sprays its hidden ocean into space. Cassini flew through the spray and found most of the ingredients life needs.",
  // saturn/moons/tethys
  Tethys: "Lighter than water: Tethys is almost pure ice. The canyon across it, Ithaca Chasma, runs roughly from pole to pole, 100 km wide.",
  // saturn/moons/dione
  Dione: "The bright streaks across one side are cliffs of clean ice, bared where darker material fell away. To Voyager they were only mysterious wisps.",
  // saturn/moons/rhea
  Rhea: "Saturn’s second largest moon, and a quiet one: cold, airless, and so frozen that its ice behaves like rock.",
  // saturn/moons/titan and /facts
  Titan: "The only moon with thick air, and the only other world known to have rain, rivers and seas. They are liquid methane. The Dragonfly rotorcraft is due to launch here in 2028.",
  // saturn/moons/hyperion
  Hyperion: "A battered sponge of ice, full of deep holes. It tumbles as it goes, so nobody can say long in advance which way it will be facing.",
  // saturn/moons/iapetus
  Iapetus: "Two-faced: one half is as dark as coal, the other as bright as snow.",
  // saturn/moons/phoebe
  Phoebe: "It orbits Saturn backwards, nearly four times farther out than Iapetus. It was probably captured, not born here.",
  // uranus/moons/puck
  Puck: "Found in 1985 as Voyager 2 closed in on Uranus. It is as dark as it looks, and named for the mischievous sprite in A Midsummer Night’s Dream.",
  // uranus/moons/miranda
  Miranda: "It looks put together from pieces of other moons. A rock dropped from its highest cliff would fall for ten minutes.",
  // uranus/moons/ariel
  Ariel: "The brightest of Uranus’s large moons, with the youngest surface, cut by long valleys where the crust pulled apart.",
  // uranus/moons/umbriel
  Umbriel: "The darkest of the large moons of Uranus. Why it is so dark, and what made the one bright ring on it, nobody knows for sure.",
  // uranus/moons/titania
  Titania: "Uranus’s largest moon, split by valleys up to 1,600 km long. Only one spacecraft, Voyager 2, has ever seen it up close, in 1986.",
  // uranus/moons/oberon
  Oberon: "Discovered in 1787, and a speck until Voyager 2 flew by 199 years later. At least one mountain stands about 6 km high.",
  // neptune/moons/proteus
  Proteus: "Box-shaped, and about as big as a moon can be without pulling itself round. It is one of the darkest objects in the solar system.",
  // neptune/moons/triton
  Triton: "The only large moon that orbits backwards. It is probably a world like Pluto that Neptune caught.",
  // neptune/moons/nereid
  Nereid: "Its orbit is so stretched that it takes 360 days and swings from close in to far out. Triton’s arrival may have thrown it there.",
  // dwarf-planets/pluto/moons/charon
  Charon: "Half as wide as Pluto. The two keep the same faces turned to each other for ever, circling a point in the space between them.",
  // dwarf-planets/pluto/moons/styx
  Styx: "Found by Hubble in 2012, in a search for anything that might hit New Horizons on its way in.",
  // dwarf-planets/pluto/moons/nix
  Nix: "Found by Hubble in 2005: a speck of ice thousands of times fainter than Pluto, named for the goddess of the night.",
  // dwarf-planets/pluto/moons/kerberos
  Kerberos: "Two lumps stuck together, probably from a gentle collision, and coated in clean water ice.",
  // dwarf-planets/pluto/moons/hydra
  Hydra: "The outermost of Pluto’s five known moons, discovered with Hubble in 2005 and named for the serpent with nine heads.",
};

/** The same for spacecraft and stations. From the mission pages listed in scripts/mission-list.ts unless noted. */
export const CRAFT_STORIES: Readonly<Record<string, string>> = {
  // nasa.gov/international-space-station/space-station-facts-and-figures: 109 m, 16 orbits a day
  "International Space Station": "People have lived here without a break since 2 November 2000. It is as long as a football field, and its crew sees sixteen sunrises a day.",
  // science.nasa.gov/mission/hubble: launched 1990, five servicing missions
  "Hubble Space Telescope": "Looking out from above the air since 1990. Shuttle crews came back five times to repair and improve it, and it is still at work.",
  // english.www.gov.cn and news.cgtn.com (links in docs/data-sources.md): three modules, joined April 2021 to October 2022
  "Tiangong space station": "China’s station, whose name means Heavenly Palace. Its three modules were joined between April 2021 and October 2022.",
  // science.nasa.gov/webb: 6.5 m mirror, 18 segments, 1.5 million km
  "James Webb Space Telescope": "Eighteen gold-coated mirrors, 6.5 metres across together, kept in the cold shade of a sunshield. It sees infrared light that left the first galaxies.",
  "Voyager 1": "The farthest thing we have ever made, now between the stars. It left Earth in 1977 and still calls home.",
  "Voyager 2": "The only visitor to Uranus and Neptune. It left Earth in 1977 and is now between the stars.",
  "New Horizons": "First to Pluto, on 14 July 2015, and then to Arrokoth, a world of ice beyond it.",
  "Parker Solar Probe": "The closest any craft has been to the Sun, and the fastest thing we have ever made.",
  "Solar Orbiter": "It took the first pictures of the Sun’s south pole.",
  BepiColombo: "Two craft that travelled together for eight years and arrived in orbit around Mercury in November 2026.",
  Juno: "It loops over Jupiter’s poles, places no telescope on Earth can see.",
  JUICE: "On its way to Jupiter, due in July 2031, and then into orbit around Ganymede: the first craft to circle a moon other than ours.",
  "Europa Clipper": "Due at Jupiter in April 2030, to find out whether Europa’s hidden ocean could support life.",
  Lucy: "On its way to the asteroids that share Jupiter’s orbit. No craft has seen them up close.",
  Psyche: "Due in August 2029 at an asteroid that may be rich in metal.",
  "OSIRIS-APEX": "It brought home pieces of the asteroid Bennu in 2023. Next it meets Apophis, just after that asteroid passes close to Earth in April 2029.",
  Hayabusa2: "It brought home pieces of the asteroid Ryugu in 2020, and is on its way to another, for 2031.",
};
