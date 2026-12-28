/**
 * Missions kept by hand, for scripts/make-missions.ts: every spacecraft sent to a planet, an asteroid, a
 * comet or into orbit around the Sun, the space stations, a few firsts, and what is planned.
 *
 * Columns: name | launch (UTC) | who | places | status | what it was for, and what came of it | name in NASA's catalogue, if different.
 * Status: F still working, E ended, L lost or fell short of its goal. A launch date is checked against
 * NASA's catalogue by the script, which stops if they disagree; "-" as the last column: not in that catalogue.
 * Outcomes: Wikipedia, List of Solar System probes, and the agencies' own pages, read 2026-12-28.
 */
export const WORLDS = `
Pioneer 5 | 1960-03-11 | NASA | sun | E | Studied the space between Earth and Venus, and was the first to measure the magnetic field there.
Mars 1M No.1 | 1960-10-10 | Soviet Union | mars | L | Meant to fly past Mars: the first attempt to reach another planet. Lost at launch. | Mars 1960A
Mars 1M No.2 | 1960-10-14 | Soviet Union | mars | L | Meant to fly past Mars, like its twin four days earlier. Lost at launch. | Mars 1960B
Tyazhely Sputnik | 1961-02-04 | Soviet Union | venus | L | Meant to reach Venus, the first try by anyone. Its last rocket stage never fired, so it stayed in Earth orbit. | Sputnik 7
Venera 1 | 1961-02-12 | Soviet Union | venus | L | Meant to reach Venus. It became the first craft to fly past another planet, but its radio had already failed.
Mariner 1 | 1962-07-22 | NASA | venus | L | Meant to be the first American flight past Venus. Destroyed after veering off course at launch.
Sputnik 19 | 1962-08-25 | Soviet Union | venus | L | Meant to land on Venus. It never left Earth orbit.
Mariner 2 | 1962-08-27 | NASA | venus | E | First to study another planet up close. It flew past Venus on 14 December 1962 and found it searingly hot.
Sputnik 20 | 1962-09-01 | Soviet Union | venus | L | Meant to land on Venus. It never left Earth orbit.
Sputnik 21 | 1962-09-12 | Soviet Union | venus | L | Meant to fly past Venus. It never left Earth orbit.
Sputnik 22 | 1962-10-24 | Soviet Union | mars | L | Meant to fly past Mars. It broke up in Earth orbit.
Mars 1 | 1962-11-01 | Soviet Union | mars | L | Meant to photograph Mars while flying past. Contact was lost on the way.
Sputnik 24 | 1962-11-04 | Soviet Union | mars | L | Meant to land on Mars. It never left Earth orbit.
Kosmos 21 | 1963-11-11 | Soviet Union | venus | L | Probably a test of the craft being built for Venus. It never left Earth orbit. | Cosmos 21
Venera 1964A | 1964-02-19 | Soviet Union | venus | L | Meant to fly past Venus. Lost at launch.
Venera 1964B | 1964-03-01 | Soviet Union | venus | L | Meant to fly past Venus. Lost at launch. | -
Kosmos 27 | 1964-03-27 | Soviet Union | venus | L | Meant to drop a probe into the air of Venus. It never left Earth orbit. | Cosmos 27
Zond 1 | 1964-04-02 | Soviet Union | venus | L | Meant to drop a probe into the air of Venus. Contact was lost on the way.
Mariner 3 | 1964-11-05 | NASA | mars | L | Meant to take pictures of Mars while flying past. Its launch cover never came off.
Mariner 4 | 1964-11-28 | NASA | mars | E | Took the first close pictures of Mars, on 15 July 1965, and showed a cratered desert.
Zond 2 | 1964-11-30 | Soviet Union | mars | L | Meant to study Mars up close. Contact was lost on the way.
Venera 2 | 1965-11-12 | Soviet Union | venus | L | Meant to photograph Venus while flying past. Contact was lost around its flyby.
Venera 3 | 1965-11-16 | Soviet Union | venus | L | Meant to land on Venus. It was the first craft to hit another planet, though its radio had failed.
Kosmos 96 | 1965-11-23 | Soviet Union | venus | L | Meant to land on Venus. It never left Earth orbit. | Cosmos 96
Venera 1965A | 1965-11-26 | Soviet Union | venus | L | Meant to fly past Venus. Lost at launch.
Pioneer 6 | 1965-12-16 | NASA | sun | E | Watched the solar wind from an orbit around the Sun, to help forecast solar storms. It still answered in 2000.
Pioneer 7 | 1966-08-17 | NASA | sun | E | Watched the solar wind from an orbit around the Sun, to help forecast solar storms.
Venera 4 | 1967-06-12 | Soviet Union | venus | E | First to measure the air of another planet: on Venus it is nearly all carbon dioxide.
Mariner 5 | 1967-06-14 | NASA | venus | E | Flew past Venus on 19 October 1967 to measure its air and its lack of a magnetic field.
Kosmos 167 | 1967-06-17 | Soviet Union | venus | L | Meant to enter the air of Venus, like Venera 4 five days earlier. It never left Earth orbit. | Cosmos 167
Pioneer 8 | 1967-12-13 | NASA | sun | E | Watched the solar wind from an orbit around the Sun, to help forecast solar storms.
Pioneer 9 | 1968-11-08 | NASA | sun | E | Watched the solar wind from an orbit around the Sun, to help forecast solar storms.
Venera 5 | 1969-01-05 | Soviet Union | venus | E | Measured the air of Venus on the way down, until the pressure crushed it.
Venera 6 | 1969-01-10 | Soviet Union | venus | E | Measured the air of Venus on the way down, until the pressure crushed it, a day after its twin.
Mariner 6 | 1969-02-25 | NASA | mars | E | Photographed Mars and studied its air while flying past, on 31 July 1969.
Mariner 7 | 1969-03-27 | NASA | mars | E | Photographed Mars and its southern ice cap while flying past, on 5 August 1969.
Mars 2M No.521 | 1969-03-27 | Soviet Union | mars | L | Meant to orbit Mars and photograph it. Lost at launch. | Mars 1969A
Mars 2M No.522 | 1969-04-02 | Soviet Union | mars | L | Meant to orbit Mars and photograph it. Lost at launch. | Mars 1969B
Pioneer E | 1969-08-27 | NASA | sun | L | Meant to join four other Pioneers watching the solar wind. Lost at launch. | Pioneer-E
Venera 7 | 1970-08-17 | Soviet Union | venus | E | Landed on Venus and sent the first data from the surface of another planet: 475 °C.
Kosmos 359 | 1970-08-22 | Soviet Union | venus | L | Meant to land on Venus, like Venera 7. It never left Earth orbit. | Cosmos 359
Mariner 8 | 1971-05-09 | NASA | mars | L | Meant to map Mars from orbit, together with Mariner 9. Lost at launch. | Mariner-H
Kosmos 419 | 1971-05-10 | Soviet Union | mars | L | Meant to orbit Mars. It never left Earth orbit. | Cosmos 419
Mars 2 | 1971-05-19 | Soviet Union | mars | E | Studied Mars from orbit. Its lander crashed: the first thing we made to reach the ground there.
Mars 3 | 1971-05-28 | Soviet Union | mars | E | First soft landing on Mars. The lander fell silent within two minutes.
Mariner 9 | 1971-05-30 | NASA | mars | E | First to orbit another planet; mapped its volcanoes and canyons.
Pioneer 10 | 1972-03-03 | NASA | jupiter,beyond | E | First to cross the asteroid belt and to fly past Jupiter, in December 1973.
Venera 8 | 1972-03-27 | Soviet Union | venus | E | Landed on Venus, sent data for about 50 minutes, and found enough daylight there to take pictures.
Kosmos 482 | 1972-03-31 | Soviet Union | venus | L | Meant to land on Venus. It never left Earth orbit, and its lander fell back to Earth in May 2025. | Cosmos 482
Pioneer 11 | 1973-04-06 | NASA | jupiter,saturn,beyond | E | Followed Pioneer 10 past Jupiter, then became the first to fly past Saturn, on 1 September 1979.
Mars 4 | 1973-07-21 | Soviet Union | mars | L | Meant to study Mars from orbit. It failed to brake, and took some pictures as it flew past.
Mars 5 | 1973-07-25 | Soviet Union | mars | E | Photographed Mars and studied its air from orbit, for about two weeks.
Mars 6 | 1973-08-05 | Soviet Union | mars | L | Meant to land on Mars. It sent data on the way down, then lost contact at landing.
Mars 7 | 1973-08-09 | Soviet Union | mars | L | Meant to land on Mars. The lander missed the planet.
Mariner 10 | 1973-11-03 | NASA | venus,mercury | E | The first to visit Mercury. It flew past three times and photographed almost half of it.
Helios A | 1974-12-10 | West Germany, NASA | sun | E | Studied the Sun and its wind from closer than Mercury. | Helios-A
Venera 9 | 1975-06-08 | Soviet Union | venus | E | Orbited Venus and landed there, and sent the first picture from the surface of another planet.
Venera 10 | 1975-06-14 | Soviet Union | venus | E | Photographed the surface of Venus and measured it for 65 minutes, three days after its twin.
Viking 1 | 1975-08-20 | NASA | mars | E | Photographed Mars, watched its weather and tested its soil for life. It worked on the surface for more than six years. | Viking 1 Lander
Viking 2 | 1975-09-09 | NASA | mars | E | Tested Martian soil for life, and listened for marsquakes. It worked on the surface until 1980. | Viking 2 Lander
Helios B | 1976-01-15 | West Germany, NASA | sun | E | Studied the Sun and its wind from closer than any craft before 2018. | Helios-B
Voyager 2 | 1977-08-20 | NASA | jupiter,saturn,outer,beyond | F | The only craft to have visited Uranus and Neptune, after Jupiter and Saturn. Now between the stars.
Voyager 1 | 1977-09-05 | NASA | jupiter,saturn,beyond | F | Flew past Jupiter and Saturn. Now between the stars, it is the farthest thing we have ever made.
Pioneer Venus Orbiter | 1978-05-20 | NASA | venus | E | Mapped Venus by radar through its clouds and studied its air, until 1992.
Pioneer Venus Multiprobe | 1978-08-08 | NASA | venus | E | Dropped four probes into the clouds of Venus, to measure its air in four places at once. | Pioneer Venus Probe Bus
ISEE-3 / ICE | 1978-08-12 | NASA, ESA | sun,small | E | Watched the solar wind, then became the first to pass through a comet’s tail, in 1985. | ISEE 3
Venera 11 | 1978-09-09 | Soviet Union | venus | E | Landed on Venus, measured its air and recorded signs of lightning. Some instruments failed.
Venera 12 | 1978-09-14 | Soviet Union | venus | E | Landed on Venus, measured its air and sent data for 110 minutes. Some instruments failed.
Venera 13 | 1981-10-30 | Soviet Union | venus | E | Took the first colour pictures on the surface of Venus and tested its soil.
Venera 14 | 1981-11-04 | Soviet Union | venus | E | Photographed the surface of Venus and tested its rock, on 5 March 1982.
Venera 15 | 1983-06-02 | Soviet Union | venus | E | Mapped the north of Venus by radar, through the clouds.
Venera 16 | 1983-06-07 | Soviet Union | venus | E | Mapped the north of Venus by radar, through the clouds, together with Venera 15.
Vega 1 | 1984-12-15 | Soviet Union | venus,small | E | Left a balloon in the clouds of Venus, then met Halley’s Comet.
Vega 2 | 1984-12-21 | Soviet Union | venus,small | E | Left a balloon and a lander at Venus, then met Halley’s Comet.
Sakigake | 1985-01-07 | Japan | small | E | Japan’s first craft beyond Earth orbit. It measured the solar wind near Halley’s Comet.
Giotto | 1985-07-02 | ESA | small | E | Passed within 600 km of the heart of Halley’s Comet and took the first close pictures of one.
Suisei | 1985-08-18 | Japan | small | E | Watched the hydrogen cloud around Halley’s Comet in ultraviolet.
Phobos 1 | 1988-07-07 | Soviet Union | mars | L | Meant to study Mars and its moon Phobos. A wrong command shut it down on the way.
Phobos 2 | 1988-07-12 | Soviet Union | mars | L | Studied Mars from orbit, then lost contact just before dropping landers on its moon Phobos.
Magellan | 1989-05-04 | NASA | venus | E | Mapped 98% of Venus by radar, and showed a surface made by volcanoes.
Galileo | 1989-10-18 | NASA | jupiter,small | E | The first to orbit Jupiter. It found signs of an ocean under the ice of Europa. | Galileo Orbiter
Ulysses | 1990-10-06 | ESA, NASA | sun | E | Studied the solar wind above the Sun’s poles, which no craft had flown over before.
Mars Observer | 1992-09-25 | NASA | mars | L | Meant to map Mars from orbit. Contact was lost three days before arrival.
Wind | 1994-11-01 | NASA | sun | F | Measures the solar wind before it reaches Earth, to understand space weather. | -
SOHO | 1995-12-02 | ESA, NASA | sun | F | Watches the Sun day and night, for storms and for what lies inside. It has also found thousands of comets. | -
NEAR Shoemaker | 1996-02-17 | NASA | small | E | The first to orbit an asteroid, Eros, and to land on one, to learn what they are made of.
Mars Global Surveyor | 1996-11-07 | NASA | mars | E | Mapped the heights, rocks and magnetism of Mars for nine years.
Mars 96 | 1996-11-16 | Russia | mars | L | Meant to study Mars with an orbiter, two landers and two probes that dig in. Lost at launch. | Mars 96 Orbiter
Mars Pathfinder | 1996-12-04 | NASA | mars | E | Tested a cheap landing on airbags, and carried Sojourner, the first rover to drive on another planet.
ACE | 1997-08-25 | NASA | sun | F | Measures particles from the Sun and from beyond, and warns of solar storms about an hour ahead. | -
Cassini–Huygens | 1997-10-15 | NASA, ESA, Italy | saturn | E | Studied Saturn, its rings and its moons for thirteen years, and landed a probe on Titan. | Cassini
Nozomi | 1998-07-03 | Japan | mars | L | Meant to study how the solar wind strips the air of Mars. It never reached orbit there.
Deep Space 1 | 1998-10-24 | NASA | small | E | Tested an ion engine and other new technology, then visited comet Borrelly.
Mars Climate Orbiter | 1998-12-11 | NASA | mars | L | Meant to watch the weather of Mars. Lost on arrival, after one team worked in imperial units and another in metric.
Mars Polar Lander | 1999-01-03 | NASA | mars | L | Meant to look for ice near the south pole of Mars. Lost during landing.
Stardust | 1999-02-07 | NASA | small | E | Brought home dust from comet Wild 2, made when the planets were forming. | Stardust/NExT
Mars Odyssey | 2001-04-07 | NASA | mars | E | Found ice under the ground of Mars and relayed calls from the rovers, for 25 years. Ended December 2026. | 2001 Mars Odyssey
Genesis | 2001-08-08 | NASA | sun | E | Collected particles of the solar wind and brought them home, to learn what the Sun is made of.
CONTOUR | 2002-07-03 | NASA | small | L | Meant to visit at least two comets. It broke up leaving Earth.
Hayabusa | 2003-05-09 | Japan | small | E | The first to bring home grains of an asteroid, Itokawa.
Mars Express | 2003-06-02 | ESA | mars | F | Maps Mars and looks for water under the ground. Its lander, Beagle 2, reached the surface but never called.
Spirit | 2003-06-10 | NASA | mars | E | A rover that looked for signs of past water on Mars. Built for 90 days, it worked for six years.
Opportunity | 2003-07-08 | NASA | mars | E | A rover that found rocks formed in water on Mars. Built for 90 days, it worked for more than 14 years.
Rosetta | 2004-03-02 | ESA | small | E | The first to orbit a comet and to put a lander on one, to learn what the young solar system was made of.
MESSENGER | 2004-08-03 | NASA | mercury,venus | E | First to orbit Mercury, 2011 to 2015. It mapped the whole planet and found ice in dark craters.
Deep Impact | 2005-01-12 | NASA | small | E | Fired a projectile into comet Tempel 1, to see what lies under its surface. | Deep Impact/EPOXI
Mars Reconnaissance Orbiter | 2005-08-12 | NASA | mars | F | Photographs Mars in enough detail to see the rovers, looks for past water and relays calls.
Venus Express | 2005-11-09 | ESA | venus | E | Studied the air and the weather of Venus from orbit until 2015.
New Horizons | 2006-01-19 | NASA | beyond | F | The first to visit Pluto, on 14 July 2015, and then Arrokoth, the farthest world seen up close. | New Horizons Pluto Kuiper Belt Flyby
STEREO | 2006-10-26 | NASA | sun | F | Two craft that saw the Sun from both sides at once, to follow its storms. One still works. | -
Phoenix | 2007-08-04 | NASA | mars | E | Dug up ice in the Martian Arctic, and tested whether life could have lived there. | Phoenix Mars Lander
Dawn | 2007-09-27 | NASA | small | E | The first to orbit two worlds, Vesta and Ceres, to learn how small planets formed.
Akatsuki | 2010-05-20 | Japan | venus | E | Studied the weather of Venus. It missed the planet in 2010, tried again five years later, and made it.
IKAROS | 2010-05-20 | Japan | venus | E | First to sail between planets on sunlight. | -
Juno | 2011-08-05 | NASA | jupiter | F | Orbits over Jupiter’s poles to learn what lies deep inside the planet.
Fobos-Grunt | 2011-11-08 | Russia | mars | L | Meant to bring soil home from Mars’s moon Phobos. It never left Earth orbit, nor did China’s Yinghuo-1 on board. | Phobos-Grunt
Curiosity | 2011-11-26 | NASA | mars | F | A rover that asks whether Mars could once have hosted life. It has been climbing a mountain in Gale crater since 2014. | Mars Science Laboratory (MSL)
Mangalyaan | 2013-11-05 | India | mars | E | India’s first Mars craft, built to prove the technology. It reached orbit at the first attempt.
MAVEN | 2013-11-18 | NASA | mars | E | Showed how Mars loses its air to the solar wind. Contact ended December 2025. | Mars Atmosphere and Volatile EvolutioN (MAVEN)
Hayabusa2 | 2014-12-03 | Japan | small | F | Brought home pieces of Ryugu. On its way to another asteroid, for 2031.
DSCOVR | 2015-02-11 | NOAA, NASA | sun | F | Warns of solar storms, and photographs the whole sunlit side of Earth. | -
ExoMars Trace Gas Orbiter | 2016-03-14 | ESA, Russia | mars | F | Searches the air of Mars for rare gases such as methane. Its test lander crashed. | ExoMars 2016
OSIRIS-REx / APEX | 2016-09-08 | NASA | small | F | Brought home pieces of Bennu. Next: Apophis, 2029. | OSIRIS-REx
InSight | 2018-05-05 | NASA | mars | E | Listened to marsquakes until December 2022, to learn what the inside of Mars is like.
Parker Solar Probe | 2018-08-12 | NASA | sun,venus | F | Flies through the Sun’s outer air to learn why it is so hot. The fastest thing we have ever made. | -
BepiColombo | 2018-10-20 | ESA, Japan | mercury,venus | F | Two craft to study Mercury’s surface and magnetic field. In orbit there since November 2026.
Solar Orbiter | 2020-02-10 | ESA, NASA | sun,venus | F | Watches the Sun from close by, and took the first pictures of its south pole. | -
Hope | 2020-07-19 | United Arab Emirates | mars | F | The first Arab craft at another planet. It watches the weather of all of Mars, day and night. | Emirates Mars Mission (Hope)
Tianwen-1 | 2020-07-23 | China | mars | F | Studies Mars with an orbiter. It also landed a rover, Zhurong, at the first attempt. | Tianwen 1
Perseverance | 2020-07-30 | NASA | mars | F | Collects rocks for a later trip home. Carried Ingenuity, the first helicopter on another planet. | MARS 2020
Lucy | 2021-10-16 | NASA | small | F | On its way to the asteroids that share Jupiter’s orbit: leftovers from when the planets formed.
DART | 2021-11-24 | NASA | small | E | Hit an asteroid on purpose, to test whether we could push a dangerous one aside. Its orbit changed. | Double Asteroid Redirection Test
Juice | 2023-04-14 | ESA | jupiter | F | Due at Jupiter in July 2031, then into orbit around Ganymede. | JUpiter ICy moons Explorer
Aditya-L1 | 2023-09-02 | India | sun | F | India’s first watch on the Sun: its outer air, its wind and its storms. | -
Psyche | 2023-10-13 | NASA | small | F | Due in August 2029 at an asteroid rich in metal, perhaps the core of a broken small planet.
Hera | 2024-10-07 | ESA | small | F | At Didymos since November 2026, to see what DART did.
Europa Clipper | 2024-10-14 | NASA | jupiter | F | Due at Jupiter in April 2030, to study Europa’s hidden ocean.
Tianwen-2 | 2025-05-28 | China | small | F | Took a sample of the asteroid Kamoʻoalewa in December 2026, due home in 2027. | TIANWEN-2
IMAP | 2025-09-24 | NASA | sun | F | Maps the edge of the Sun’s realm, where its wind meets the gas between the stars. | -
SWFO-L1 | 2025-09-24 | NOAA | sun | F | Watches the Sun for storms, to warn power grids, satellites and astronauts. | -
ESCAPADE | 2025-11-13 | NASA | mars | F | Two small orbiters on their way to see how the solar wind strips the air of Mars. | EscaPADE
Martian Moons eXploration | 2026-10-20 | Japan | mars | F | On its way to bring home a piece of Phobos. | -
`;

/** Earth orbit: the firsts, and the places people have lived. Same columns. */
export const EARTH_ORBIT = `
Sputnik 1 | 1957-10-04 | Soviet Union | earth | E | The first thing we ever put in orbit. Its radio beeps were used to study the upper air.
Sputnik 2 | 1957-11-03 | Soviet Union | earth | E | Carried Laika, the first animal in orbit. She did not survive.
Explorer 1 | 1958-02-01 | United States | earth | E | The first American satellite. It measured radiation, and led to the discovery of the belts around Earth.
Vanguard 1 | 1958-03-17 | United States | earth | E | Tested solar cells and helped measure Earth’s shape. Silent since 1964, it is the oldest thing still in orbit.
Salyut 1 | 1971-04-19 | Soviet Union | stations | E | The first space station, built to see how people could live and work in orbit.
Salyut 2 | 1973-04-03 | Soviet Union | stations | L | Meant as a military station for watching the ground. It failed before anyone could board. | -
Skylab | 1973-05-14 | NASA | stations | E | The first American station: three crews studied the Sun, Earth and their own bodies.
Salyut 3 | 1974-06-25 | Soviet Union | stations | E | A military station for photographing the ground. One crew lived here.
Salyut 4 | 1974-12-26 | Soviet Union | stations | E | A station for studying the Sun, the stars and long stays. Two crews lived here.
Salyut 5 | 1976-06-22 | Soviet Union | stations | E | A military station that also did experiments. Two crews lived here.
Salyut 6 | 1977-09-29 | Soviet Union | stations | E | The first station refuelled in orbit, which made stays of half a year possible.
Salyut 7 | 1982-04-19 | Soviet Union | stations | E | A laboratory for long stays. Two men revived it by hand in 1985, after it had frozen.
Mir | 1986-02-19 | Soviet Union, Russia | stations | E | The first station built in orbit piece by piece, for research and very long stays. Came down in 2001.
International Space Station | 1998-11-20 | NASA, Russia, ESA, Japan, Canada | stations | F | A laboratory shared by 15 countries. People have lived here without a break since 2 November 2000.
Tiangong-1 | 2011-09-29 | China | stations | E | China’s first station, to practise docking. Two crews visited. | -
Tiangong-2 | 2016-09-15 | China | stations | E | China’s second small station, to test longer stays and refuelling. One crew lived here, for a month. | -
Tiangong space station | 2021-04-29 | China | stations | F | China’s permanent station: a home for three, and a laboratory. | -
`;

/**
 * Planned, as announced by 28 December 2026: name | when | who | places | what for.
 * Sources: The Planetary Society's mission pages, ESA, NASA, and Wikipedia's 2027 in spaceflight, List of
 * missions to the Moon and List of proposed Solar System probes, all read that day. Where they disagree, the later date.
 */
export const PLANNED = `
Griffin Mission One | January 2027 | Astrobotic | moon | Lands rovers near the Moon’s south pole.
Aspera | 2027 | NASA | telescopes | Looks for the hot gas around galaxies.
Blue Moon Pathfinder 1 | early 2027 | Blue Origin | moon | Meant to test a large cargo lander on the Moon.
Mengzhou 1 | early 2027 | China | people | First full flight, without a crew, of the ship meant to take Chinese crews to the Moon.
Xuntian | early 2027 | China | telescopes | A survey telescope that will share an orbit with Tiangong.
PLATO | early 2027 | ESA | telescopes | Looks for Earth-like planets around Sun-like stars.
Artemis III | 2027 | NASA | people | A crew practises docking with a lunar lander, in Earth orbit.
Gaganyaan-4 | 2027 | India | people | India’s first own crewed flight, after uncrewed tests.
Haven-1 | 2027 | Vast | stations | Meant to be the first commercial space station, for short visits by four people.
Chang'e 7 | 2027 | China | moon | Looks for ice at the Moon’s south pole with an orbiter, a lander, a rover and a hopper.
Blue Ghost Mission 2 | 2027 | Firefly Aerospace | moon | Lands on the Moon’s far side, and brings the relay satellite Lunar Pathfinder.
IM-3 | 2027 | Intuitive Machines | moon | Lands at Reiner Gamma, a bright magnetic swirl on the Moon.
VIPER | late 2027 | NASA | moon | A rover to look for ice at the Moon’s south pole, carried by a Blue Moon lander.
NEO Surveyor | 2028 | NASA | telescopes | Looks for asteroids that could hit Earth.
Artemis IV | early 2028 | NASA | people,moon | Meant to put the first people on the Moon since 1972.
Ramses | 2028 | ESA | small | Meets the asteroid Apophis before it passes Earth on 13 April 2029.
DESTINY+ | 2028 | Japan | small | Flies past the asteroids Apophis and Phaethon, the source of December’s shooting stars.
MBR Explorer | 2028 | United Arab Emirates | small | Visits seven asteroids, and lands on the last.
Dragonfly | July 2028 | NASA | saturn | A car-sized drone to fly from place to place on Titan.
Rosalind Franklin | 2028 | ESA | mars | A rover that drills two metres down, looking for signs of past life.
Venus Orbiter Mission | 2028 | India | venus | India’s first mission to Venus, to study its surface and its air.
Chandrayaan-4 | 2028 | India | moon | Meant to bring home rock from the Moon, a first for India.
LUPEX | 2028 or later | Japan, India | moon | A rover to look for ice at the Moon’s south pole.
Luna 26 | 2028 or later | Russia | moon | An orbiter to map the Moon and to choose places to land near the south pole.
Tianwen-3 | 2028 to 2030 | China | mars | Aims to be the first to bring rocks home from Mars.
Chang'e 8 | 2029 | China | moon | Tests using lunar soil as a building material.
Solar Polar Orbit Observatory | 2029 | China | sun | Flies over the poles of the Sun, to learn what drives its eleven-year cycle.
Comet Interceptor | 2029 | ESA, Japan | small | Waits in space for a comet that has never been near the Sun.
Ariel | 2029 | ESA | telescopes | Studies the air of about a thousand planets of other stars.
Tianwen-4 | 2029 or later | China | jupiter | An orbiter to study Jupiter and its moon Callisto.
First Chinese crewed landing | by 2030 | China | people,moon | Two astronauts are to walk on the Moon, collect rock and do experiments.
UVEX | 2030 | NASA | telescopes | Surveys the whole sky in ultraviolet, and catches exploding stars early.
DAVINCI | 2030 or later | NASA | venus | Drops a probe through the clouds of Venus.
Mangalyaan-2 | 2031 | India | mars | India’s return to Mars, meant to include its first landing there.
VERITAS | 2031 or later | NASA | venus | Maps Venus by radar, to learn whether its volcanoes are still at work.
EnVision | 2031 or later | ESA | venus | Studies Venus from its deep inside to its upper air.
LISA | 2035 or later | ESA | telescopes | Three craft, 2.5 million km apart, that listen for gravitational waves.
NewAthena | 2037 or later | ESA | telescopes | A large X-ray telescope, to study hot gas and the growth of black holes.
`;
