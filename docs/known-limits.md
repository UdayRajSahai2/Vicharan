# Known limits

What Vicharan simplifies, ignores or stylises. Keep this honest: every approximation or stylisation added to the code gets a line here. The app's Help panel sums it up.

## Positions

- **Geometric positions.** Bodies are drawn where they are at the simulated time, as computed by astronomy-engine `HelioVector` and `JupiterMoons`. Light-time and aberration are not applied, so this is not exactly what a telescope on the ship would see. At Neptune the difference is about four hours of motion.
- **Measured error against JPL Horizons** (DE441, 2026-01-01 and 2026-11-21; `src/sky/bodies.test.ts`):

  | Body | Error | As an angle |
  | --- | --- | --- |
  | Mercury (from the Sun) | 1,800 to 2,300 km | 7″ |
  | Venus (from the Sun) | 2,700 to 3,600 km | 5 to 7″ |
  | Earth (from the Sun) | 450 to 600 km | under 1″ |
  | Mars (from the Sun) | 970 to 1,130 km | 1″ |
  | Jupiter (from the Sun) | 15,600 to 17,400 km (about 0.25 Jupiter radii) | 4 to 5″ |
  | Saturn (from the Sun) | 64,000 to 68,000 km (about 1.1 Saturn radii) | 9 to 10″ |
  | Uranus (from the Sun) | 75,000 to 85,000 km (about 3 Uranus radii) | 5 to 6″ |
  | Neptune (from the Sun) | about 335,000 km (about 14 Neptune radii) | 16″ |
  | Pluto (from the Sun) | 135,000 to 139,000 km (about 115 Pluto radii) | 5″ |
  | Moon (from Earth) | 13 km | 7″ |
  | Io, Europa, Ganymede, Callisto (from Jupiter) | 35 to 590 km | 16 to 64″ |

  Everything in the scene uses the same ephemeris, so bodies are consistent with each other; the error is against the real sky. Tests fail if planets or the Moon drift past 1 arcminute, or a Galilean moon past 1% of its orbit radius.
- **Time scale.** The simulated clock is UTC; astronomy-engine handles the conversion to TT internally. Sub-second differences are below anything visible.
- **Frame.** Heliocentric J2000 ecliptic. Precession since J2000 is not applied to the scene axes. astronomy-engine's J2000 obliquity differs from Horizons' IAU 1976 value by 0.04″.
- **AU.** Positions are converted with the IAU 2012 AU (149,597,870.7 km). astronomy-engine's own `KM_PER_AU` differs by 9 m per AU.
- **Bodies so far.** The Sun, eight planets, Pluto and 31 moons you can visit, 35 small inner moons and 347 small outer ones shown as dots, 14 deep-space spacecraft, two space stations and Hubble. Not here: other dwarf planets, asteroids and comets (see [ROADMAP.md](ROADMAP.md)).
- **Moons fitted to JPL.** astronomy-engine has positions only for our Moon and Jupiter's four large ones. The rest follow orbits we fitted to JPL Horizons positions from 2000 to 2050 (`scripts/make-moon-elements.ts`). Largest error found against Horizons positions kept out of the fit: Titan 957 km (0.08% of its orbit), Charon 1 km, Triton 25 km, Enceladus 49 km, Mimas 941 km (0.5%), Phobos 2 km, Uranus's large moons 0.08% or less, Iapetus 0.14%, Hyperion 0.6%, Phoebe 1.0%, Nereid 1.1%, Styx 2.8%; worst of the small inner moons Atlas, 4.8%. Outside 2000 to 2050 the errors grow and are not measured.
- **The small outer moons are approximate.** 347 of the 391 are shown, each within 10% of its orbit's size (half of them within 2.9%). The other 44, and Daphnis, which has no ephemeris, are left out, and the card says how many. Their dots are far larger than the moons. Blue for backwards orbits is our choice of colour; "probably captured" is the usual explanation, not a measurement.
- **Which way small moons face.** Moons that keep one face to their planet are turned that way, within 5° of the IAU's own angles. Hyperion tumbles, and Nereid's and Pluto's small moons' facing isn't known, so theirs is not real; their cards say so.

## Orbit lines

- Each planet's line (and Pluto's) is its real path for one orbital period from now (astronomy-engine `PlanetOrbitalPeriod`), sampled at 256 points. Between points the line is a straight chord, up to about 0.0075% of the orbit radius from the true path (about 11,000 km for Earth, between points, never at the planet). From close to Pluto the joins can be seen as slight bends.
- Moon orbits are drawn only with "Show all its moons", for the small moons, as the ellipse each is on at that time (redrawn every 200 days of simulated time).

## Stars

- **Catalogue.** HYG Database v4.1, the 8,920 stars of magnitude 6.5 and brighter (naked-eye limit under a dark sky). Positions are J2000; proper motion since 2000 is not applied (under 1″ per year for almost all of them).
- **No parallax.** Stars are directions, drawn on a sphere 100 billion km away, beyond every spacecraft. Flying across the solar system does not shift them; the real shift is at most about 30″ for the nearest star, seen from Neptune's distance (about 2′ from Voyager 1's).
- **Colours.** Each star is coloured by its spectral class: the blackbody colour of its own temperature, estimated from its measured B−V colour (Ballesteros 2012) and held inside its class's range, so an M star is always drawn as an M star (40 stars without a usable B−V use a typical temperature for their class). The colour is computed, not chosen; what is stylised: real stars are not perfect blackbodies, the colours are deepened (each linear channel raised to the power 2.2) so the classes can be told apart although the eye sees most stars as nearly white, the white point is the sRGB/D65 white (so a 6,500 K star looks white and the Sun slightly warm), and brightness is set by magnitude band. The legend swatches use a typical temperature per class (35,000; 20,000; 8,750; 6,750; 5,600; 4,450; 3,200 K), chosen within each class's range.
- **Class corrections.** For 144 stars, the listed spectral type disagrees by two classes or more with the measured B−V colour, or is missing; those use the class implied by B−V (Ballesteros 2012). Capella, listed in HYG v4.1 as M1, is the best-known example.
- **Sizes are stylised.** Stars are round dots. Their real brightness range is compressed (light raised to the power 0.42) and shared between a dot's size, 2.4 to 18 px, and its opacity, so the brighter star is always the bigger or brighter dot but by less than in the sky.
- **Temperatures in the legend** are typical main-sequence ranges (Habets & Heintze 1981); giants of the same class can be cooler.
- **Named stars.** The 357 stars brighter than magnitude 6.5 that HYG gives a proper name can be clicked or chosen from "Look at". Distances come from Hipparcos parallaxes: good to a few per cent within about 300 light-years, much less certain beyond (HYG puts Deneb at 1,412 light-years; other estimates run to about 2,600). Temperatures are estimated from B−V colour (Ballesteros 2012), rounded to 10 K, and run a little hot or cold for the reddest and bluest stars. "The light you see left it" is the time shown minus the distance in light-years. Two stars sharing a name (the pair p Eridani) get one card, for the brighter.
- **Constellations.** Stellarium's "modern" stick figures (one common way to draw them; the IAU defines only the boundaries, not the lines) and IAU names. Lines join the stars' J2000 directions on a faint sphere behind the stars; the line colour is stylised. Two line ends sit on stars fainter than the 6.5 drawn. Names sit at the average direction of each figure's line ends. A star's constellation comes from HYG's `con` field, which follows the IAU's 1930 boundaries (drawn along right ascension and declination for the equinox of 1875).
- **Milky Way.** A real map (NASA SVS Deep Star Maps 2020, from 1.7 billion Gaia DR2, Tycho-2 and Hipparcos-2 stars), placed in J2000 RA/Dec; a test checks the placement to 0.001°, and the map's brightest 8° patch lands 6.3° from the galactic centre, on the Sagittarius star cloud beside it. What is simplified:
  - **Brightness is stylised.** Scaled by 0.5 so the glow sits under the stars, then its darkest levels are pushed towards black and the rest raised by a quarter. It is brighter than the eye sees and dimmer than a long-exposure photo. Its colours are NASA's rendering of the catalogue colours.
  - **Smoothed where faint.** Faint parts are blurred (Gaussian, about 0.5° wide) to hide the grain of single stars too dim for the star catalogue; bright parts keep their detail.
  - **A gap in brightness.** The map leaves out every Hipparcos and Tycho star (down to about magnitude 11.5), and the HYG points stop at 6.5, so stars from 6.5 to 11.5 are missing in both. Hardly any of them can be seen by eye; together they would make the glow slightly brighter.
  - **Resolution.** 2048×1024, about 0.18° per pixel, so the glow is slightly soft up close. Gaia DR2 had two small holes (near RA 97.9°, Dec 57.5° and RA 34.2°, Dec 22.1°), which NASA filled from UCAC3.
  - **No parallax**, as for the stars: it is drawn as directions, 150 billion km away.

## Sharpness

- If more than a third of the frames take longer than 1/50 of a second, the scene is drawn with fewer pixels, step by step, down to 60% of full sharpness. The next trip starts sharp again.

## Sizes and looks

- **True sizes.** Bodies use NASA mean radii. Jupiter, Saturn, Uranus and Neptune are drawn flattened, with NASA's equatorial and polar radii; the rest are spheres (Mars's 0.6% and Earth's 0.3% flattening are left out). No mountains stand out from any outline.
- **Moon and Pluto maps.** Io, Europa, Ganymede, Callisto and Pluto use USGS mosaics of spacecraft pictures, 1024 px wide (about 7 to 16 km per pixel). Io's colours come from its mosaic. The others are grey mosaics given one tint each, chosen to resemble NASA's colour pictures. Areas never photographed well (Pluto's far south, parts of the poles) show plain grey. Callisto's file is 1024×498 instead of 1024×512; it is stretched to fit, so its latitudes may be up to about 1.5° off. Venus shows its cloud tops, as it looks from space, not its surface.
- **Maps of the other moons.** Phobos, Mimas, Enceladus, Tethys, Dione, Rhea, Iapetus, Triton and Charon have maps from spacecraft pictures. Their brightness is stylised: the mosaics were stretched for detail, so Saturn's icy moons are brightened and Phobos darkened by eye to put them in their real order. Triton's strong printed colour is cut to about a third. The other moons are one plain colour with the real size, because there is no global map we can republish (Uranus's moons have been seen on one side only).
- **Titan** is drawn as its haze: smooth, in an approximate colour, with a stylised blue rim.
- **Earth's maps are fixed composites, not today's Earth.** Solar System Scope's maps, built from NASA imagery. At 2048×1024 one texel is about 20 km at the equator.
  - **Surface:** snow and ice are fixed rather than seasonal.
  - **Clouds:** one fixed cloud picture, not today's weather. It turns with Earth instead of drifting, sits as a thin shell 8 km up (real cloud tops range from about 1 to 12 km) and casts no shadows.
  - **City lights:** one fixed picture of night lights, not tonight's. They fade in across a band of about ±6° of Sun elevation around the day–night line (roughly civil twilight); the band is stylised. The map's faint blue base also lights the night side slightly.
  - **Shiny oceans:** water is drawn smoother (roughness 0.5) than land (0.9) so it catches a sun glint. Both values are chosen for looks, not measured.
  - **Air:** computed, not painted. Sunlight scattered once by air molecules and haze (coefficients of Hillaire 2020, scale heights 8 and 1.2 km), with Earth's shadow, from four samples along each line of sight to the ground and eight past the edge (about 5% and 11% off on average, against 1,500), gives the blue rim, the pale limb and the red dusk. Left out: light scattered more than once (so twilight is a little too dark), ozone, and weather. Seen from more than a few hundred km up; it is not a sky for the ground.
  - **Dusk colour on the ground and clouds** follows the same air, simplified to the Sun's height at that place.
- **Real clouds trial (`?clouds=live`).** One day of NASA VIIRS (NOAA-20) imagery, turned into cloud opacity by brightness and lack of colour, so snow and sea ice also count as cloud and ocean sun glint shows as thin haze. Each place is pictured once that day, around early afternoon local time, so neighbouring passes can be hours apart. Where the satellite saw no daylight (the Arctic in northern winter, the Antarctic in southern winter) there are no clouds at all. The HUD names the day and says when the time shown is more than 36 hours from it.
- **Real Sun trial (`?sun=live`).** One SDO/HMI picture of the visible surface, wrapped onto the Sun so sunspots sit at their real places; the rest of the Sun shows the fixed map. Accuracy: the picture's orientation comes from the IAU solar rotation model (checked against Horizons, within 0.002°) and its disc is measured in the picture (the script refuses a disc more than 3% from the size expected from SDO's distance); a sunspot checked by hand landed within 2 picture pixels (about 0.3° of solar longitude near disc centre) of where it was predicted. What is simplified:
  - The whole Sun turns at the IAU rate (Carrington, about 25.4 days). The real Sun turns faster at its equator than near its poles (differential rotation; surface rate 14.71 − 2.39 sin²φ − 1.78 sin⁴φ °/day, Snodgrass & Ulrich 1990, against the IAU's 14.18 °/day), so each day after the picture, spots near the equator drift about 0.5° east of where they are drawn and spots at 30° latitude about 0.2° west; and spots themselves grow, shrink and vanish. The HUD names the picture's time and says when the time shown is more than 24 hours from it.
  - SDO is treated as at Earth's centre (it orbits within about 42,000 km of it: 0.02° of parallax).
  - Limb darkening is removed by dividing by the median brightness at each distance from disc centre, so the Sun looks evenly bright from every side, as the fixed map does. Near the limb the picture is stretched and noisy, so it fades out between 81° and 70° from the centre of the visible disc, and the fixed map shows through.
  - Colour is stylised: HMI sees one wavelength (617 nm); the picture is tinted with the fixed map's mean colour so the two blend.
- **Earth's rotation and tilt are real.** Precession, nutation and Greenwich apparent sidereal time from astronomy-engine, applied every frame. Checked against JPL Horizons' sub-solar point on 2026-01-01 and 2026-11-21: within 0.002° (about 200 m at the equator); the test fails past 0.05°. UTC is treated as UT1 (under 0.004°) and polar motion is ignored (under 1″). Earth is drawn as a sphere, so latitudes on the map are geocentric, not geodetic (up to 0.19° apart).
- **The Sun, planets and Moon rotate and tilt for real.** IAU WGCCRE 2015 rotation models from astronomy-engine `RotationAxis`, applied every frame (Earth uses its own model, above). Checked against JPL Horizons' sub-Earth point on 2026-01-01 and 2026-11-21; the test fails past 0.1°:

  | Body | Longitude error | Latitude error |
  | --- | --- | --- |
  | Sun, Mercury, Venus, Moon | ≤ 0.002° | ≤ 0.0013° |
  | Mars | 0.024 to 0.026° | ≤ 0.0001° |
  | Jupiter, Saturn | 0.055 to 0.063° (about 70 km on Jupiter's equator) | ≤ 0.0013° |
  | Uranus, Neptune | 0.032 to 0.042° | ≤ 0.0014° |

  The larger errors on the fast spinners are all about 6 seconds of rotation: astronomy-engine estimates ΔT (TT − UT) for 2026 as 75.1 to 75.6 s, while the USNO's published value is about 69.2 s. It is left as is so Vicharan and Kaksha keep the same library settings.
- **Where a map's longitude means little.** The Mercury, Moon and Mars maps put longitude 0° in the centre, checked against landmarks (Kuiper, Copernicus, Aristarchus, Mare Crisium, Olympus Mons), so the face you see is the real one. The Sun, Venus's clouds and the giant planets have no fixed surface: their maps are not of any particular day, and the features you see (Jupiter's Great Red Spot, cloud bands, sunspots) are not where they are now. Their tilt and spin rate are real.
- **The Galilean moons and Pluto turn for real too.** Pluto uses astronomy-engine's model, the Galilean moons the IAU WGCCRE 2015 elements in `src/sky/rotation.ts`. Against Horizons' sub-Earth points on the two dates: Io within 0.021°, Europa 0.004°, Ganymede and Callisto 0.001°, Pluto 0.004°.
- **Saturn's rings.** Solar System Scope's ring map, placed by fitting two sharp edges to NASA's fact sheet radii (within about 1,000 km elsewhere), in Saturn's equator plane. How bright they look from each side is computed by single scattering through a thin layer of ice, so the unlit side glows faintly where the rings are thin. Stylised: the overall brightness (set so the B ring is nearly as bright as the planet), the neutral ice colour, and the faint light left where Saturn's shadow falls on them (1.5% of sunlight; really almost black). The shadow's sharp edge is real. Saturn's night side has the same faint fill light as every world's, darkened towards the edge so it looks round. The faint D, E, F and G rings, the opposition surge and light reflected from Saturn are left out.
- **Shadows are real.** Every planet and moon is shaded by the others in its own family, by how much of the Sun's disc they cover at that point, darkened towards the Sun's edge: eclipses on Earth, the Moon, Jupiter and its moons happen where and when they should. Saturn shades its rings and the rings shade Saturn. Casting bodies count as spheres, and shadows between different planets are ignored. The Moon goes dark red inside Earth's shadow: the colour is real, but its strength is chosen, and real eclipses vary with the weather around Earth.
- **Maps arrive when needed.** A body's maps download the first time its disc is 1 px across on screen, so until then (and for a moment after "Go to") it shows its plain display colour. Saturn's rings come with Saturn's map, so they appear then too.
- **Lighting is stylised in one way.** Sunlight is equally bright at every distance, as if a camera set its exposure at each stop. Really Neptune gets about 1/900 of Earth's sunlight. A faint fill light keeps night sides from being pure black.
- **The Moon's relief** comes from LRO's laser altimeter (LOLA), 1440×720, about 7.6 km per pixel at the equator. It changes how the ground catches the light, at its true steepness; craters don't cast shadows on each other.
- **The Sun close up.** Its edge is darker and redder, as measured (Allen's Astrophysical Quantities). Stylised: the golden tint (a filter's: the Sun is white in space, and turns white here when far), and the surface pattern, which is a fixed picture shown at low contrast.
- **The air of Venus and Mars is stylised.** A thin haze at the limb, on the day side only: a shape and a chosen colour, not computed scattering. It fades by a factor of e every 40 km (Venus) or 20 km (Mars) above the limb; the true scale heights are 15.9 and 11.1 km (NASA fact sheets). Below about 240 km (Venus) or 120 km (Mars) it isn't drawn and the sky stays black. The giant planets and Pluto have no haze drawn.
- **Sun glow is stylised.** The soft light around the Sun stands for the glare an eye or camera sees; space has no air to make it, and it is not the corona. Near the Sun it reaches 5 solar radii; from far away it always reaches at least 7° from the Sun's centre, so the Sun stays easy to find. Its warm tint is also stylised.

## Time

- **Time controls** run the clock from real time to 11.6 days per second and set any time from 1900 to 2100. Times are shown and entered in Indian Standard Time, UTC + 5:30 for every date, though India kept other times before 1945. Launch dates in Missions stay as NASA and Wikipedia list them, in UTC. The range is a choice: positions are checked against JPL Horizons only around 2026. At high speeds fast spinners strobe. At real speed the clock keeps up with the real one even if the tab was hidden; sped up, it pauses while the tab is hidden.
- **Events** are found from the time shown, 1900 to 2100, with astronomy-engine's searches or from the same positions the scene is drawn with. Measured in the tests:
  - Every solar and lunar eclipse from 2001 to 2100 is found, within 15 seconds of NASA's catalogues; transits of Mercury and Venus within 2 minutes. On 29 September 2042 the catalogue has the Moon just miss Earth's dark shadow and here it just touches it, so the kind differs.
  - Phases of the Moon, equinoxes and solstices on Earth: to the minute, against the US Naval Observatory. The Moon at its closest or farthest: within 15 minutes and 15 km of JPL Horizons. Earth closest to or farthest from the Sun: within an hour.
  - Oppositions of Mars and Jupiter: within 15 minutes of Horizons. Equinoxes on Mars within an hour, Saturn within a day, Neptune within 4 days. For the turning points of Uranus, Neptune and Pluto only the month is given.
- **What counts as an event.** Two planets are "side by side" within 1° of each other in Earth's sky and at least 12° from the Sun; only the five planets seen by eye are paired. Shadows and eclipses of other planets' moons are for moons of 500 km radius or more, and only from 2000 to 2050, where their orbits were fitted. Not covered: meteor showers, comets, asteroids, stars hidden by the Moon, and spacecraft flybys.
- **Dates of events are days in India.** An event at 01:00 IST belongs to that day, though in much of the world it is still the day before.
- **From space and from Earth differ a little.** From space, worlds are drawn where they are. From Earth, they are drawn where their light shows them, with aberration. So an eclipse looks up to about a minute different between the two, and a transit some minutes. The time given for the shadow of another planet's moon is for someone there; the view from Earth is set later by the light time (33 to 54 minutes for Jupiter).
- **The view from Earth** is through a telescope with no air, daylight, weather or ground in the way, north of the ecliptic up. If the Sun or planet sets at the place chosen, the view moves on to where it is still on the horizon. The Milky Way is dimmed as the view is magnified, and the Sun gets a filter's colour. The glow around the Sun in a total eclipse is the page's own glow, **not the corona**. Planets within 12° of the Sun aren't offered.
- **The line between worlds** in an event is an aid, not something in space.
- The HUD notes on live clouds and the live Sun ("not from the time shown") follow the time shown as it changes.

## Spacecraft

- **Where they come from.** 14 deep-space spacecraft from JPL Horizons: daily heliocentric states, geometric (no light-time or aberration), a year either side of when Horizons was asked (21 Nov 2026 for this copy). BepiColombo's data ends on 10 Apr 2027 and Hayabusa2's on 28 Jan 2027, where Horizons' published plans end. Outside its data a spacecraft and its path are hidden. Horizons' trajectories are the mission teams' own reconstructions and plans.
- **Past and planned.** Each path is solid up to the time Horizons was asked and dashed after it, where it is the mission's plan. The card says which applies at the time shown. The dashes are alternate days, so they stretch where a spacecraft moves fast.
- **Between daily states**, positions are cubic Hermite interpolations, the same maths as Kaksha. Kaksha's check against Horizons' hourly states (Kaksha `docs/validation/horizons-spacecraft.md`, 21 Nov 2026) found errors under 1 m for the Voyagers, 17 to 86 km for Europa Clipper and JUICE, and up to 605,000 km for Juno near Jupiter and 233,000 km for Parker Solar Probe at perihelion. The card estimates the error at the time shown from the states themselves (not a proven bound; 1.5 to 8.4 times the real error in Kaksha's check), and shows distances and speed only to the digits it allows, marked ≈.
- **The path lines** are straight between daily states, so where a spacecraft turns hard (Parker at perihelion, Juno at Jupiter) the marker can sit off the drawn line.
- **Time.** Horizons' TDB times are turned into UTC with TT − UTC = 69.184 s (no leap second since 2017) and TDB taken as TT (under 1.7 ms apart).
- **Frame.** Horizons' ICRF axes are treated as J2000 equatorial (EQJ); they differ by about 0.02″.
- **Models.** Webb, Hubble, the ISS and Tiangong are drawn at their true size, simplified: overall sizes, main parts and solar panels are right; small parts, colours and the number of docked ships are not. Their shaded sides get a little extra light so you can see them. They cast no shadows on themselves. Where Webb and Hubble are looking isn't known here, so they are drawn looking along the ecliptic at right angles to the Sun; the card says so. Every other spacecraft is a marker and a label.
- **Left out:** Mars Reconnaissance Orbiter, which circles Mars in about 2 hours, so daily states can't place it (Kaksha measured about 40,000 km of error against an orbit about 3,700 km across). Ordinary satellites around Earth: those belong to Kaksha.

## Stations and Hubble

- **Where they come from.** The ISS, Hubble and Tiangong follow their latest published orbit elements from CelesTrak, with the standard SGP4 model. Against JPL Horizons, the ISS and Hubble were within 15 km over two days.
- **They age.** The error grows roughly with the square of the time, and an engine burn can shift a station at any moment. The card calls the place good for 3 days either side of the elements' date, rough up to 14 days, and beyond that says only the orbit is right. After a year, or before launch, they are hidden. The site is redeployed with fresh elements once a day; if CelesTrak doesn't answer, the last ones that worked are used. `pnpm data:stations` refreshes them by hand.
- **"In Earth's shadow"** means the whole Sun is hidden behind a round Earth; light bent by the air is ignored.

## Missions

- **What is listed.** Every craft sent beyond Earth orbit, every crewed flight to orbit or above 100 km, and the main space telescopes and stations: 805 on 28 December 2026. Ordinary satellites, and crewed flights that didn't reach 100 km, are left out. A flight with several goals appears under each.
- **Descriptions.** Each says in a line or two what the mission was for, in our own words, from NASA's catalogue, Wikipedia's lists and the general record. Those for robots and crewed flights were not each checked against a second source. Long runs of similar flights share one text. Nothing links to NASA's catalogue: its pages gave errors in December 2026.
- **How it was checked.** Launch dates of the hand-made entries are within a day of NASA's catalogue. "At work now", "Finished" and "Lost" are ours, from mission pages: NASA's catalogue had several wrong. Crewed flights, Moon missions and telescopes come from Wikipedia's lists and share their mistakes.
- **Plans change.** Future dates are what the agencies said on the date shown in the panel.

## Labels

- **Overlapping labels are hidden, marker and all.** The nearest body's label is placed first, then the Sun and planets, then moons. From far away the inner planets' labels hide under the Sun's; use the line at the bottom, or Distances, to reach them. A body wide enough to recognise, or behind the nearest body, has no label, and names never run under the page's own text and buttons. A hidden body can still be clicked where its disc is drawn.
- **The line at the bottom** places worlds by their average distance from the Sun on a logarithmic scale: each doubling of distance is the same step. The dots are not to scale. The ship's pointer stops at the ends, so beyond Pluto it stays at Pluto.
- **The Distances panel** measures to each body's centre, like the cards; the free-flight line measures to the surface, so the two differ by the body's radius. It refreshes twice a second, and keeps its order while keyboard focus is inside it, so it can be briefly out of order then.
- **Without WebGL 2** the page shows a text version only: the Distances table measured from Earth's centre (there is no ship) and from the Sun, for the time the page opened (or `?t=`). It doesn't move on with the clock, lists the Sun, planets and moons but not spacecraft, and ignores the Kaksha embed's `setTime`.

## Body cards

- **Figures are rounded as NASA prints them** (for example Earth spins in 23.9 hours, Jupiter in 9.9). Moon counts change as new moons are confirmed; the card shows the fact sheet's count on 2026-12-06. The Sun's spin is the period at 16° latitude; its equator turns faster.
- **Light time** is the distance at the time shown divided by the speed of light. It ignores that the body and Earth move while the light travels (Earth at about 30 km/s: about 0.01% at most).
- **Distances** are centre to centre, live for the time shown.

## Flight

- **Game motion.** Trips between worlds take 2 to 9 seconds however far they are, starting and ending slowly and bowing north over the ecliptic so they pass through nothing. That is far faster than light: Neptune is really four hours away at light speed. In free flight, speed scales with distance to the nearest surface (`throttle × max(distance, 50 km) × 0.8` per second). Neither is a physical trajectory, and gravity is ignored.
- **Riding along.** The ship moves with the nearest body so it stays parked while bodies orbit, including across time jumps from Kaksha. When which body is nearest changes, the ship starts moving with the new one, which can feel like a small push at high time rates.
- **Surface stop.** The ship stops at 0.2% of a body's radius above its surface (at least 5 km), and the throttle is cut. There's no terrain.

## Sound

- **Space has no sound.** The optional hum is each world's real orbital period (for the Sun, its five-minute surface pulse) raised by whole octaves, 15 to 40 of them, until it can be heard. The note is real in that sense; the timbre, loudness and slow swell are chosen.

## How big?

- **The Milky Way from outside is a drawing.** Nobody has seen it from there. The arms follow Reid et al. 2019 where they were measured; beyond that, mostly on the far side, they are carried on at a 10° pitch. The bar and disc have measured sizes. The clumps, dust lanes, grains and colours are drawn from what other spirals look like.
- **Andromeda and Triangulum** are plain discs of light at their measured place, size and tilt, without their real detail. The other small galaxies are dots.
- **Brightness is turned up as the view widens.** Stars and galaxies would otherwise be too faint to see. Dots are also dimmed where they crowd together. The colours of the surveys (gold, orange, blue) and of the oldest light are chosen to tell things apart; star colours are deepened as in the main view.
- **The dots are a share of the surveys.** All of the 2MASS Redshift Survey, 1 in 10 of the nearer SDSS galaxies, 1 in 40 of the farther ones and 1 in 18 of the quasars, picked at random. Dark wedges are where the surveys didn't look, and distant galaxies thin out because only the brightest were measured.
- **Distances of galaxies come from their redshift** in a flat universe with Planck 2018 values, corrected for the Sun's motion. A galaxy's own motion isn't removed, so clusters look stretched along our line of sight, and the nearest are the most out: Virgo is drawn about 22 megaparsecs away and really is 16.5. Everything is placed at its distance today, though we see it as it was.
- **Stars** are those in the HYG catalogue within 600 parsecs, or bright. The catalogue thins out with distance, so the round shape of the cloud is the reach of the measurements, not of the stars.
- **The ground** is made of photographs from different years, seasons and cameras. Their colours are evened out, edges blended, and small shadowed holes in the Landsat picture filled with the colour around them. It is flat: no relief.
- **Earth is lit** as on the last mid-afternoon at the canyon, so its start is in daylight; the Moon and planets are placed for that same moment, and the page gives it. Clouds are a fixed picture.
- **Dots for worlds and the Sun are not to scale**; their places are. Orbit lines are one trip around from that moment.
- **The oldest light** is WMAP's nine-year map, contrast raised. Our view of it from outside is only a way to show it: it surrounds us, and every place in the universe has its own such sphere. Beyond it nothing is drawn, because nothing is known.
- **"From side to side"** is the width of the view at the distance of what is being looked at.

## The journey

- Its live lines (distances, light times) are worked out when each stop opens and don't tick. "Every world you have visited is inside that one point of light" is what the eye would see from Voyager 1; the glow and orbit lines drawn there are aids.
