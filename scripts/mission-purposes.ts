/**
 * What each mission was for, and what came of it, in our own words: name | text, for the missions that
 * scripts/make-missions.ts reads from Wikipedia's lists. Those in scripts/mission-list.ts have theirs there.
 * At most 200 characters. Written 2026-12-28 from those lists and NASA's catalogue (the same cached pages) and from
 * the general record of these flights; the script stops if a name here is no longer in the lists, or a mission has no text.
 */
export const PURPOSES = `
Pioneer 0 | Meant to orbit the Moon and take pictures: the first attempt to go beyond Earth orbit. Lost at launch.
Luna E-1 No.1 | Meant to be the first craft to hit the Moon. Lost at launch.
Pioneer 1 | Meant to orbit the Moon. It fell short, but measured radiation up to 113,800 km from Earth.
Luna E-1 No.2 | Meant to hit the Moon. Lost at launch.
Pioneer 2 | Meant to orbit the Moon. Its rocket cut out early and it fell back within the hour.
Luna E-1 No.3 | Meant to hit the Moon. Lost at launch.
Pioneer 3 | Meant to fly past the Moon. It fell short, but helped find a second radiation belt around Earth.
Luna 1 | Meant to hit the Moon. It missed, and became the first craft to fly past it and to orbit the Sun.
Pioneer 4 | The first American craft to escape Earth. It measured radiation on the way past the Moon.
E-1A No.1 | Meant to hit the Moon. Lost at launch.
Luna 2 | The first thing we made to touch another world. It found that the Moon has almost no magnetic field.
Luna 3 | Took the first pictures of the far side of the Moon.
Pioneer P-3 Able IVB | Meant to orbit the Moon. Its cover tore off during launch.
Luna E-3 No.1 | Meant to photograph the far side of the Moon, better than Luna 3 had. Lost at launch.
Luna E-3 No.2 | Meant to photograph the far side of the Moon, better than Luna 3 had. Lost at launch.
Pioneer P-30 | Meant to orbit the Moon and measure the space around it. Lost at launch.
Pioneer P-31 | Meant to orbit the Moon and measure the space around it. Exploded 68 seconds after launch.
Ranger 3 | Meant to take close pictures and drop a moonquake detector. It missed the Moon.
Ranger 4 | Meant to take close pictures and drop a moonquake detector. Its computer failed, and it hit the far side.
Ranger 5 | Meant to take close pictures and drop a moonquake detector. It lost power and missed the Moon.
Luna E-6 No.2 | Meant to make the first soft landing on the Moon. It never left Earth orbit.
Luna E-6 No.3 | Meant to make the first soft landing on the Moon. Lost at launch.
Luna 4 | Meant to make the first soft landing on the Moon. It couldn’t correct its course and missed.
Ranger 6 | Meant to send close pictures before hitting the Moon. It arrived, but its cameras never came on.
Luna E-6 No.6 | Meant to make the first soft landing on the Moon. Lost at launch.
Luna E-6 No.5 | Meant to make the first soft landing on the Moon. Lost at launch.
Ranger 7 | Sent the first close pictures of the Moon, more than 4,000, before hitting it as planned.
Ranger 8 | Sent more than 7,000 pictures before hitting the Sea of Tranquility, where Apollo 11 would land.
Kosmos 60 | Meant to make the first soft landing on the Moon. It never left Earth orbit.
Ranger 9 | Sent its pictures live to television before hitting the crater Alphonsus.
Luna E-6 No.8 | Meant to make the first soft landing on the Moon. Lost at launch.
Luna 5 | Meant to make the first soft landing on the Moon. It failed to brake and crashed.
Luna 6 | Meant to make the first soft landing on the Moon. Its engine wouldn’t stop, and it flew past.
Proton-1 | Measured cosmic rays, the fastest particles in space.
Zond 3 | Photographed the far side of the Moon while testing a craft built for Mars.
Luna 7 | Meant to make the first soft landing on the Moon. It lost its aim just before landing and crashed.
Proton-2 | Measured cosmic rays, the fastest particles in space, like Proton-1.
Luna 8 | Meant to make the first soft landing on the Moon. An airbag burst just before landing and it crashed.
Luna 9 | Made the first soft landing on the Moon, and sent the first pictures from its surface.
Kosmos 111 | Meant to be the first craft to orbit the Moon. It never left Earth orbit.
Luna 10 | The first craft to orbit the Moon. It measured radiation, magnetism and the make-up of the ground.
Surveyor 1 | The first American soft landing. It showed that the ground could bear the weight of a lander.
Explorer 33 | Meant to study the solar wind from the Moon. It missed lunar orbit and did the work around Earth.
Lunar Orbiter 1 | Photographed possible landing places for Apollo, and took the first picture of Earth from the Moon.
Luna 11 | Studied the Moon’s gravity, radiation and make-up from orbit. Its camera sent nothing useful.
Surveyor 2 | Meant to test the ground for Apollo. One thruster failed, and it crashed.
Luna 12 | Photographed the Moon from orbit, the task Luna 11 had failed.
Lunar Orbiter 2 | Photographed possible landing places for Apollo, and gave a famous slanted view into the crater Copernicus.
Luna 13 | Landed, took pictures, and tested how firm the soil is.
Lunar Orbiter 3 | Photographed the best landing places for Apollo in detail.
Surveyor 3 | Dug into the soil with a small scoop. Apollo 12 landed beside it in 1969 and brought parts of it home.
Lunar Orbiter 4 | Mapped nearly the whole near side of the Moon.
Surveyor 4 | Meant to dig into the soil near the Moon’s centre. Contact was lost minutes before landing.
Explorer 35 | Studied how the solar wind flows past the Moon, for six years.
Lunar Orbiter 5 | Completed the map of the far side and photographed places of special interest.
Surveyor 5 | Landed in the Sea of Tranquility and made the first chemical test of lunar soil.
Soyuz 7K-L1 No.4L | A test, without a crew, of a Soviet ship meant to carry people around the Moon. Lost at launch.
Surveyor 6 | Tested the soil for Apollo, then lifted off and hopped 2.4 metres: the first launch from the Moon.
Soyuz 7K-L1 No.5L | A test, without a crew, of a Soviet ship meant to carry people around the Moon. Lost at launch.
Surveyor 7 | Landed among the rough hills near the crater Tycho, to study the highlands.
Luna E-6LS No.112 | Meant to test radio links for a crewed landing, from orbit around the Moon. Lost at launch.
Luna 14 | Tested radio links for crewed flights and measured the Moon’s uneven gravity.
Soyuz 7K-L1 No.7L | A test, without a crew, of a Soviet ship meant to carry people around the Moon. Lost at launch.
Zond 5 | Tested a ship for crews by carrying two tortoises around the Moon and home: the first living things to go there.
Zond 6 | Tested a ship for crews by flying around the Moon. It lost its air on the way back and crashed.
Proton-4 | Measured cosmic rays with a far heavier detector than the earlier Protons.
OAO-2 | The first space telescope to work well. It saw hot young stars in ultraviolet.
Soyuz 7K-L1 No.13L | A test, without a crew, of a Soviet ship meant to carry people around the Moon. Lost at launch.
Luna E-8 No.201 | Meant to land the first rover on the Moon. Lost at launch.
Soyuz 7K-L1S No.3 | First flight of the N1, the Soviet Moon rocket, with an empty ship. It failed 70 seconds after launch.
Luna E-8-5 No.402 | Meant to bring lunar soil home before Apollo 11 could. Lost at launch.
Soyuz 7K-L1S No.5 | Second flight of the N1, the Soviet Moon rocket. It fell back and destroyed its launch pad.
Luna 15 | Meant to bring lunar soil home before Apollo 11. It crashed while Armstrong and Aldrin were on the Moon.
Zond 7 | Tested a ship for crews: around the Moon and safely home, with tortoises on board.
Kosmos 300 | Meant to bring lunar soil home. It never left Earth orbit.
Kosmos 305 | Meant to bring lunar soil home. It never left Earth orbit.
Luna E-8-5 No.405 | Meant to bring lunar soil home. Lost at launch.
Luna 16 | The first robot to bring home soil from the Moon, about 100 grams.
Zond 8 | The last test of a Soviet ship for flying crews around the Moon. It returned safely, but no crew ever flew it.
Luna 17 | Carried Lunokhod 1, the first rover on another world. It drove about 10 km in ten months.
Uhuru | The first satellite made for X-ray astronomy. It mapped more than 300 sources, some of them likely black holes.
PFS-1 | A small satellite released by Apollo 15, to measure the Moon’s gravity and the particles around it.
Luna 18 | Meant to bring soil home from the lunar highlands. It crashed on landing.
Luna 19 | Mapped the Moon’s gravity and photographed it from orbit, for about a year.
Luna 20 | Brought home soil from the lunar highlands.
PFS-2 | A small satellite released by Apollo 16. The Moon’s uneven gravity pulled it down after 35 days.
OAO-3 Copernicus | Studied the thin gas between the stars in ultraviolet.
SAS-B | Made the first detailed map of the sky in gamma rays.
Soyuz 7K-LOK No.1 | Last flight of the N1, the Soviet Moon rocket, with a ship meant for crews. Lost at launch.
Luna 21 | Carried the rover Lunokhod 2, which drove 39 km, a record off Earth until 2014.
Explorer 49 | Listened to radio waves from space behind the Moon, where Earth’s noise can’t reach.
Luna 22 | Photographed the Moon and measured its gravity from orbit.
Astronomical Netherlands Satellite | The first Dutch satellite. It watched stars in ultraviolet and discovered sudden bursts of X-rays.
Ariel V | A British satellite that watched the sky for X-rays.
Luna 23 | Meant to bring home soil from two metres down. It was damaged on landing and couldn’t.
Aryabhata | India’s first satellite, built to study X-rays and the Sun. Its power failed after a few days.
SAS-C | Pinned down where X-ray sources are, so that other telescopes could find them.
Cos-B | Mapped the Milky Way in gamma rays and found about 25 sources.
Luna E-8-5M No.412 | Meant to bring home soil from two metres down. Lost at launch.
Cosmic Radiation Satellite | Meant to be Japan’s first X-ray astronomy satellite. Lost at launch.
Luna 24 | Brought home 170 grams of soil from two metres down: the last from the Moon until 2020.
HEAO 1 | Surveyed the whole sky in X-rays and listed hundreds of sources.
International Ultraviolet Explorer | An ultraviolet telescope that astronomers steered live, like one on the ground, for 18 years.
Einstein Observatory | The first telescope to take real pictures of the sky in X-rays.
Hakucho | Japan’s first X-ray astronomy satellite. It studied sudden X-ray bursts.
High Energy Astronomy Observatory 3 | Studied gamma rays and the make-up of cosmic rays.
IRAS | Made the first map of the whole sky in infrared: about 350,000 sources in ten months.
Tenma | Studied the X-rays of neutron stars and hot gas.
Astron | A Soviet ultraviolet telescope. It watched Halley’s Comet and the supernova of 1987.
EXOSAT | Followed the flicker of X-rays from black holes and neutron stars, for days at a time.
Ginga | Studied X-rays from black holes, neutron stars and exploded stars.
Hipparcos | Measured the distances of the stars you see here.
COBE | Measured the afterglow of the Big Bang, and found the faint ripples that grew into galaxies.
Granat | Took long looks at the centre of the Milky Way in X-rays and gamma rays.
Hiten | Japan’s first Moon craft. It tested ways to steer by the Moon’s gravity and Earth’s air.
Hubble Space Telescope | Sees the universe in visible and ultraviolet light, above the blur of the air. Five Shuttle crews repaired it.
ROSAT | Surveyed the whole sky in X-rays and found more than 100,000 sources.
Gamma | Meant to map gamma rays. A fault blurred its view, but it still studied the Sun and a few bright sources.
Compton Gamma Ray Observatory | Showed that gamma-ray bursts, the strongest explosions known, come from every direction in the sky.
EUVE | Made the first survey of the sky in extreme ultraviolet.
SAMPEX | Measured fast particles from the Sun, from Earth’s belts and from the stars.
ASCA | Split X-rays finely by energy, to see what hot gas around stars and galaxies is made of.
Alexis | A small satellite that watched the sky in the softest X-rays.
Clementine | Mapped the whole Moon in many colours, and found the first hints of ice at its south pole.
Infrared Telescope in Space | Japan’s first infrared telescope. It surveyed part of the sky for a few weeks.
Infrared Space Observatory | Studied cool dust, newborn stars and water between the stars in infrared.
RXTE | Timed the rapid flicker of X-rays near black holes and neutron stars.
Midcourse Space Experiment | Built to track missiles. It also mapped the Milky Way in infrared.
BeppoSAX | Found where gamma-ray bursts come from: galaxies very far away.
HALCA | A radio telescope that worked together with dishes on Earth as one far larger than the planet.
Lunar Prospector | Mapped what the Moon is made of, and found signs of ice near both poles.
SWAS | Looked for water and oxygen in the clouds where stars are born.
Wide Field Infrared Explorer | Meant to look for galaxies full of newborn stars. Its coolant boiled away within days.
ABRIXAS | Meant to survey the sky in X-rays. Its battery failed within days.
FUSE | Studied the gas in and around galaxies in far ultraviolet.
Chandra X-ray Observatory | Takes the sharpest X-ray pictures there are, of black holes and exploded stars.
XMM-Newton | Collects X-rays from black holes, exploded stars and clusters of galaxies.
HETE 2 | Spotted gamma-ray bursts and told telescopes on the ground within seconds.
Odin | Split its time between the ozone in our own air and the gas between the stars.
WMAP | Mapped the afterglow of the Big Bang, which gave the age of the universe: 13.8 billion years.
INTEGRAL | Saw exploding stars, black holes and vanishing antimatter in gamma rays.
CHIPS | A small craft that looked for the glow of very hot gas near the Sun.
GALEX | Surveyed galaxies in ultraviolet, to see how they have made stars over 10 billion years.
MOST | A telescope the size of a suitcase that timed tiny flickers of stars.
Spitzer Space Telescope | Saw cool stars, dust and distant galaxies in infrared, for 16 years.
SMART-1 | Europe’s first Moon craft. It tested a solar-electric engine, then mapped the Moon in X-rays.
Kaistsat 4 | A Korean satellite that mapped hot gas in the Milky Way in far ultraviolet.
Neil Gehrels Swift Observatory | Turned within about a minute to catch gamma-ray bursts, the strongest explosions known.
Suzaku | Studied hot gas in clusters of galaxies and around black holes, in X-rays.
Akari | Mapped the whole sky in infrared, more sharply than IRAS had.
PAMELA | Looked for antimatter among cosmic rays, for hints of dark matter.
COROT | The first space telescope made to find planets of other stars. It found one of the first known to be rocky.
THEMIS-ARTEMIS | Two craft that study how the solar wind flows around the Moon.
AGILE | Watched the sky for gamma-ray flashes, on Earth as well as in space.
Kaguya | Mapped the Moon’s heights and gravity, and filmed it in high definition.
Chang'e 1 | China’s first Moon craft. It made a map of the whole surface in three dimensions.
Fermi Gamma-ray Space Telescope | Maps the whole sky in gamma rays every three hours.
IBEX | Maps the edge of the Sun’s realm, where its wind meets the gas between the stars.
Chandrayaan-1 | India’s first Moon craft. It found signs of water across the surface.
Kepler | Watched one patch of sky for planets, and found more than 2,600 around other stars.
Herschel Space Observatory | Saw the coldest dust, where stars are born, in far infrared, with a 3.5-metre mirror.
Planck | Made the finest map yet of the afterglow of the Big Bang.
Lunar Reconnaissance Orbiter | Has mapped the Moon since 2009, in enough detail to see the Apollo tracks.
Wide-field Infrared Survey Explorer | Mapped the whole sky in infrared, then hunted asteroids as NEOWISE until 2024.
Chang'e 2 | Mapped the Moon more finely, to choose a landing place, then flew past the asteroid Toutatis.
Spektr-R | A radio telescope that joined with dishes on Earth to see details finer than any other could.
GRAIL | Two craft, one after the other, that mapped the Moon’s gravity to learn what lies inside.
NuSTAR | The first to focus high-energy X-rays, to see black holes hidden behind dust.
BRITE constellation | Tiny satellites that watch the brightest stars tremble, to learn what is inside them.
NEOSSat | Looks for asteroids close to the Sun, and keeps track of satellites.
IRIS | Watches the Sun’s lower air, to learn how the outer air gets so hot.
LADEE | Studied the Moon’s dust and its trace of an atmosphere, then hit the far side as planned.
Hisaki | Watched the air of Venus, Mars and Jupiter in ultraviolet.
Chang'e 3 | China’s first landing, with the rover Yutu. A small telescope on the lander watches the stars.
Gaia | Measured the places and motions of nearly two billion stars, for a map of the Milky Way.
Chang'e 5-T1 | Tested bringing a capsule home from the Moon, before Chang’e 5 did it with rock.
AstroSat | India’s first observatory in space. It sees ultraviolet and X-rays at the same time.
DAMPE | Measures fast particles from space, looking for signs of dark matter.
Hitomi | Meant to study hot gas and black holes in X-rays. It spun apart after five weeks, but had seen one cluster of galaxies.
Mikhailo Lomonosov | Looked for the most energetic cosmic rays and for gamma-ray bursts.
HXMT | China’s first X-ray telescope, also called Insight. It watches black holes and neutron stars.
Transiting Exoplanet Survey Satellite | Looks for planets around the nearest bright stars, by the dimming as they pass in front.
Queqiao | Relays calls between Earth and Chang’e 4 on the Moon’s far side, which never sees Earth.
Chang'e 4 | The first landing on the Moon’s far side, with the rover Yutu-2, to study its older crust.
Beresheet | Israel’s first Moon craft and the first paid for privately. Its engine failed and it crashed.
Chandrayaan-2 | Maps the Moon and looks for ice from orbit. Its lander crashed.
CHEOPS | Measures the sizes of planets already found around other stars.
Chang'e 5 | Brought home the first Moon rocks since 1976, from one of its youngest plains.
CUTE | A craft the size of a cereal box that watches hot planets lose their air.
IXPE | Measures which way X-rays vibrate, to see how matter behaves near black holes.
James Webb Space Telescope | Sees infrared light from the first galaxies and the air of other stars’ planets, from 1.5 million km away.
CAPSTONE | A craft the size of a microwave oven, testing an unusual orbit planned for a station near the Moon.
Danuri | South Korea’s first Moon craft. It maps the surface and peers into craters that never see the Sun.
Artemis I | Orion’s first flight around the Moon, with no one on board, to prove it safe for a crew.
Hakuto-R Mission 1 | Meant to be the first commercial landing on the Moon, with a rover from the Emirates. It ran out of fuel and fell.
Euclid | Maps billions of galaxies, to trace dark matter and dark energy.
Chandrayaan-3 | India’s first landing on the Moon, and the first near its south pole. The rover tested the soil for two weeks.
Luna 25 | Meant to look for ice near the Moon’s south pole. A wrong engine burn sent it into the Moon.
SLIM | Tested landing at an exact spot: it came down 55 metres from its target, on its nose.
XRISM | Measures the heat and motion of gas in clusters of galaxies, in X-rays.
XPoSat | India’s satellite for measuring which way X-rays vibrate near black holes and neutron stars.
Peregrine Mission One | Meant to carry instruments for NASA and others. A fuel leak ended the trip before the Moon.
Einstein Probe | Catches sudden X-ray flashes across the sky, with optics modelled on a lobster’s eye.
IM-1 Odysseus | The first commercial landing on the Moon, with instruments for NASA. It tipped over and still sent data.
DRO A/B | Two craft that test finding one’s way between Earth and the Moon without help from the ground.
Queqiao-2 | Relays calls from the far side and the south pole of the Moon.
Chang'e 6 | Brought home the first rocks from the Moon’s far side, to learn why it differs from the near side.
SVOM | A Chinese and French hunt for gamma-ray bursts, some from the first stars.
Blue Ghost Mission 1 | Carried ten instruments for NASA. The first commercial lander to stand upright on the Moon and finish its work.
Hakuto-R Mission 2 | Meant to land a small European rover on the Moon. It came down too fast and crashed.
Lunar Trailblazer | Meant to map where the Moon’s water is. Contact was lost the day after launch.
IM-2 Athena | Meant to drill for ice near the Moon’s south pole. It landed on its side in a crater and worked for half a day.
SPHEREx | Maps the whole sky in 102 colours of infrared, to learn how the universe began and where water lies.
Carruthers Geocorona Observatory | Watches the faint glow of hydrogen that surrounds Earth, from far outside it.
BlackCAT | A small satellite that watches for X-ray flashes from distant explosions.
SPARCS | A small satellite that watches small stars flare, to learn whether their planets could hold life.
Pandora | Studies the air of planets around other stars, and tells it apart from the spots on the star.
Nancy Grace Roman Space Telescope | Studies dark energy and looks for planets. As sharp as Hubble, with a view a hundred times wider.
Vostok 1 | The first person in space: once around Earth in 108 minutes, to show that a human could survive it.
Mercury-Redstone 3 | The first American in space: a 15-minute hop to test the Mercury capsule with a pilot.
Mercury-Redstone 4 | Repeated the 15-minute hop. The capsule sank after splashdown; the pilot was rescued.
Vostok 2 | A whole day in orbit, to see how the body copes. Titov was the first to sleep in space, and to be sick there.
Mercury-Atlas 6 | The first American in orbit: three times around Earth.
Mercury-Atlas 7 | Three times around Earth for experiments. The pilot steered the return by hand and landed 400 km off.
Vostok 3 | Flew at the same time as Vostok 4, the first two crewed ships in orbit together.
Vostok 4 | Launched a day after Vostok 3 to test two ships in orbit at once. They passed within about 6 km.
Mercury-Atlas 8 | Six times around Earth, to test the ship’s systems before a full day in space.
Mercury-Atlas 9 | The last Mercury flight: more than a day in orbit, to study longer stays.
Vostok 5 | Nearly five days alone in orbit, still the longest solo flight, to study long stays.
Vostok 6 | The first woman in space. She circled Earth 48 times, to compare how men and women cope.
X-15 flight 90 | A rocket plane reached 106 km, to study very high and very fast flight.
X-15 flight 91 | A rocket plane reached 108 km. Its pilot was the first person to go to space twice.
Voskhod 1 | The first ship with more than one person: a pilot, an engineer and a doctor, without spacesuits to save room.
Voskhod 2 | The first spacewalk: Leonov floated outside for 12 minutes.
Gemini 3 | First Gemini flight with a crew, and the first crewed ship to change its orbit.
Gemini 4 | The first American spacewalk, during four days in orbit.
Gemini 5 | Eight days in orbit, as long as a trip to the Moon and back would take.
Gemini 7 | Two weeks in orbit, to show that a crew could last the longest Moon trip. Gemini 6A came to meet it.
Gemini 6A | The first meeting of two crewed ships in orbit: it closed to within a metre of Gemini 7.
Gemini 8 | The first docking in space. A stuck thruster then spun the ship, and Armstrong brought it home early.
Gemini 9A | Practised meeting another craft and working outside, which proved exhausting.
Gemini 10 | Met two target craft in one flight, and fetched an experiment from one on a spacewalk.
Gemini 11 | Docked on its first time around Earth, then rose to 1,374 km, a record until the Moon flights.
Gemini 12 | The last Gemini flight. It showed how to work outside without wearing out, ready for Apollo.
Soyuz 1 | First flight of the Soyuz ship. The parachute failed, and Vladimir Komarov became the first person to die on a spaceflight.
Apollo 7 | The first Apollo flight with a crew: eleven days testing the ship in Earth orbit.
Soyuz 3 | Meant to dock with the empty Soyuz 2. They met but couldn’t join.
Apollo 8 | The first people to leave Earth orbit. They circled the Moon ten times and saw Earth rise over it.
Soyuz 4 | Docked with Soyuz 5; two men crossed over by spacewalk, as a Moon crew would have had to.
Soyuz 5 | Docked with Soyuz 4 and sent two of its crew across. Its pilot came home alone.
Apollo 9 | Tested the Moon lander in Earth orbit, flown by a crew for the first time.
Apollo 10 | Rehearsed the landing: the lander came down to 15 km above the Moon and climbed back.
Apollo 11 | The first people on the Moon. Armstrong and Aldrin spent two and a half hours outside and brought back 21.5 kg of rock.
Soyuz 6 | Flew together with Soyuz 7 and 8, and tried welding in space for the first time.
Soyuz 7 | Meant to dock with Soyuz 8 while Soyuz 6 watched. The meeting system failed.
Soyuz 8 | Meant to dock with Soyuz 7. The meeting system failed, but seven people were in orbit at once.
Apollo 12 | The second landing, within walking distance of the robot Surveyor 3, to show Apollo could land exactly.
Apollo 13 | Meant to land on the Moon. An oxygen tank burst on the way, and the crew came home using the lander as a lifeboat.
Soyuz 9 | Eighteen days in orbit, to learn what long weightlessness does to the body.
Apollo 14 | The third landing, to collect old rock thrown out by a giant impact.
Soyuz 10 | Meant to be the first crew of a space station. It reached Salyut 1 but couldn’t lock on.
Soyuz 11 | First crew of a space station, for 23 days. All three died when their cabin lost its air on the way home.
Apollo 15 | The fourth landing and the first with a car, to explore mountains and a long valley.
Apollo 16 | The fifth landing, the first in the Moon’s highlands, to learn how they formed.
Apollo 17 | The last landing so far, and the first with a scientist, a geologist. They stayed three days.
Skylab 2 | First crew of Skylab, for 28 days. They repaired the damaged station and studied the Sun.
Skylab 3 | Second crew of Skylab: 59 days of studying the Sun, Earth and their own bodies.
Soyuz 12 | A two-day test of the safer Soyuz, redesigned after three men died in Soyuz 11.
Skylab 4 | Last crew of Skylab: 84 days, a record then, watching the Sun and a comet.
Soyuz 13 | Studied stars in ultraviolet with a telescope on board.
Soyuz 14 | First crew of the military station Salyut 3, for two weeks of watching the ground.
Soyuz 15 | Meant to be the second crew of Salyut 3. It couldn’t dock.
Soyuz 16 | Rehearsed the meeting with an American Apollo planned for 1975.
Soyuz 17 | First crew of Salyut 4: a month of studying the Sun and stars.
Soyuz 18a | Meant for Salyut 4. The rocket failed, and the crew survived a crushing fall into the mountains.
Soyuz 18 | Two months on Salyut 4, studying the Sun and the effects of long stays.
Soyuz 19 | Met an American Apollo in orbit: the first flight shared by two nations. The crews shook hands on 17 July 1975.
Apollo–Soyuz | Met a Soviet Soyuz in orbit, to show two rivals could work together. The last flight of an Apollo ship.
Soyuz 21 | First crew of the military station Salyut 5, to watch the ground. They came home early.
Soyuz 22 | Photographed Earth with a new East German camera, for mapping and farming.
Soyuz 23 | Meant for Salyut 5. It couldn’t dock, and came down at night in a frozen lake.
Soyuz 24 | Last crew of Salyut 5. They checked its air, which was feared to be bad, and worked for two weeks.
Soyuz 25 | Meant to be the first crew of Salyut 6. It couldn’t dock.
Soyuz 26 | First crew of Salyut 6. Their 96 days beat the American record.
Soyuz 27 | Brought the first visitors to Salyut 6, and left a fresh ship for the crew.
Soyuz 28 | Took the first person from neither the USA nor the USSR to space: Vladimír Remek of Czechoslovakia.
Soyuz 29 | A long stay on Salyut 6: 140 days, a record then.
Soyuz 30 | Took the first Polish person to space, for a week of experiments on Salyut 6.
Soyuz 31 | Took the first German to space, Sigmund Jähn, and left a fresh ship for the crew of Salyut 6.
Soyuz 32 | A long stay on Salyut 6: 175 days, a record then, with many repairs.
Soyuz 33 | Meant to take the first Bulgarian to Salyut 6. Its engine failed, and it came home without docking.
Soyuz 35 | A long stay on Salyut 6: 185 days, a record then.
Soyuz 36 | Took the first Hungarian to space, for a week of experiments on Salyut 6.
Soyuz T-2 | First crewed test of the improved Soyuz T, with a computer to steer it.
Soyuz 37 | Took the first Vietnamese person, who was also the first Asian, to space, for a week on Salyut 6.
Soyuz 38 | Took the first Cuban to space, also the first person of African descent there.
Soyuz T-3 | A repair crew, who made Salyut 6 fit for more visitors.
Soyuz T-4 | The last long stay on Salyut 6: 75 days.
Soyuz 39 | Took the first Mongolian to space, for a week on Salyut 6.
STS-1 | First flight of the Space Shuttle, the first ship made to fly again and again.
Soyuz 40 | Took the first Romanian to space: the last flight of the first kind of Soyuz.
STS-2 | The first time a spaceship went back to orbit. It tested the Shuttle’s Canadian robot arm.
STS-3 | The third test of the Shuttle, tipped to and from the Sun to see how it takes heat and cold.
Soyuz T-5 | First crew of Salyut 7: 211 days, a record then.
Soyuz T-6 | Took the first French person to space, for a week on Salyut 7.
STS-4 | The last test flight of the Shuttle. It also carried a secret military load.
Soyuz T-7 | Took the second woman to space, 19 years after the first, for a week on Salyut 7.
STS-5 | The first Shuttle flight to do a paid job: it launched two communications satellites.
STS-6 | First flight of Challenger. It launched a relay satellite and made the first Shuttle spacewalk.
Soyuz T-8 | Meant for Salyut 7. Its radar broke, and it couldn’t dock.
STS-7 | Took the first American woman to space, Sally Ride, and launched two satellites.
Soyuz T-9 | A stay of 149 days on Salyut 7, with two spacewalks to add solar panels.
STS-8 | Took the first African American to space, Guion Bluford, and launched a satellite for India.
STS-9 | First flight of Spacelab, a European laboratory in the Shuttle’s hold, with 70 experiments.
STS-41-B | The first free flight without a line: astronauts moved with jet backpacks up to 98 metres from the Shuttle.
Soyuz T-10 | A stay of 237 days on Salyut 7, a record then, with a doctor on board and a fuel line to repair.
Soyuz T-11 | Took the first Indian to space, Rakesh Sharma, for a week on Salyut 7.
STS-41-C | The first repair of a satellite in orbit: the Sun watcher Solar Max.
Soyuz T-12 | The first spacewalk by a woman, Svetlana Savitskaya, who tested a welding tool outside Salyut 7.
STS-41-D | First flight of Discovery. It launched three satellites and unfolded a tall solar panel as a test.
STS-41-G | The first crew of seven. It launched a satellite that measured Earth’s heat, and imaged Earth by radar.
STS-51-A | Launched two satellites and, for the first time, brought two lost ones home for repair.
STS-51-C | The first secret flight for the American military.
STS-51-D | Launched two communications satellites. One failed, and the crew tried to wake it with a home-made tool.
STS-51-B | A week in the Spacelab laboratory, growing crystals and studying animals without weight.
Soyuz T-13 | A rescue: two men docked by hand with the dead, frozen Salyut 7 and brought it back to life.
STS-51-G | Launched three communications satellites. The first Arab in space, a Saudi prince, was on board.
STS-51-F | Studied the Sun and stars with telescopes in the hold, after an engine shut down on the way up.
STS-51-I | Launched three satellites, and repaired a fourth by hand that had failed months before.
Soyuz T-14 | The first partial change of crew on a station, Salyut 7. It ended early when the commander fell ill.
STS-51-J | A secret flight for the American military, and the first of Atlantis.
STS-61-A | A West German laboratory flight with a crew of eight, the most ever launched in one ship.
STS-61-B | Launched three satellites, and practised building tall frames by hand in space.
STS-61-C | Launched a communications satellite. A member of Congress, later head of NASA, was on board.
STS-51-L | Meant to launch a relay satellite, with a teacher on board. Challenger broke apart 73 seconds after launch. All seven died.
Soyuz T-15 | First crew of Mir. They also visited Salyut 7: the only flight ever between two stations.
Soyuz TM-2 | A long stay on Mir. Yuri Romanenko spent 326 days in space, a record then.
Soyuz TM-3 | Took the first Syrian to space, to Mir, and a new flight engineer for the crew.
Soyuz TM-4 | The first year in space: Titov and Manarov stayed on Mir for 365 days.
Soyuz TM-5 | Took the second Bulgarian to space, for a week of experiments on Mir.
Soyuz TM-6 | Took the first Afghan to space, and a doctor who stayed on Mir to watch over the year-long crew.
STS-26 | The first Shuttle flight after the loss of Challenger, to prove it safe again. It launched a relay satellite.
Soyuz TM-7 | A French and Soviet flight to Mir. Jean-Loup Chrétien made the first spacewalk by a western European.
STS-27 | A secret flight for the American military. Its heat tiles were badly damaged, but it came home.
STS-29 | Launched a relay satellite, which keeps ships and telescopes in touch with the ground.
STS-30 | Launched Magellan towards Venus: the first planetary craft to leave from a Shuttle.
STS-28 | A secret flight for the American military.
Soyuz TM-8 | Brought people back to Mir after four empty months, and tested a jet backpack.
STS-34 | Launched Galileo, the first craft to orbit Jupiter.
STS-33 | A secret flight for the American military.
STS-32 | Brought home LDEF, a craft that had tested materials in space for nearly six years.
Soyuz TM-9 | A stay of 179 days on Mir. The crew had to go outside to repair their own ship.
STS-36 | A secret flight for the American military.
STS-31 | Launched the Hubble Space Telescope, above the blur of Earth’s air.
Soyuz TM-10 | A stay of 131 days on Mir, for experiments and repairs.
STS-41 | Launched Ulysses, to fly over the poles of the Sun.
STS-38 | A secret flight for the American military.
STS-35 | Studied hot stars and galaxies in ultraviolet and X-rays, with telescopes in the hold.
Soyuz TM-11 | Took the first Japanese person to space: Toyohiro Akiyama, a journalist who reported from Mir.
STS-37 | Launched the Compton Gamma Ray Observatory. Two astronauts freed its stuck antenna by hand.
STS-39 | Tested sensors for the American military on aurora, gas and the Shuttle’s own exhaust.
Soyuz TM-12 | Took the first British person to space, Helen Sharman. Sergei Krikalev stayed on Mir while the Soviet Union ended.
STS-40 | Studied how weightlessness changes the heart, muscles and balance of people, rats and jellyfish.
STS-43 | Launched a relay satellite, which keeps ships and telescopes in touch with the ground.
STS-48 | Launched a satellite that studied the ozone layer and the upper air.
Soyuz TM-13 | Took the first Austrian to space, and a Kazakh cosmonaut, to Mir.
STS-44 | Launched a military satellite that warns of missile launches.
STS-42 | Studied plants, animals and crystals without weight, with scientists from many countries.
Soyuz TM-14 | The first crew sent by Russia after the Soviet Union ended, with a German guest, to Mir.
STS-45 | Studied Earth’s air and the Sun, to follow the ozone layer.
STS-49 | First flight of Endeavour. Three astronauts at once caught a stranded satellite by hand and sent it on.
STS-50 | Two weeks of experiments with crystals, fluids and flames, the longest Shuttle flight until then.
Soyuz TM-15 | A stay of 189 days on Mir, with a French guest for the first two weeks.
STS-46 | Launched a European craft for experiments, and tried to fly a satellite on a 20 km line. It jammed.
STS-47 | A Japanese laboratory flight. It took the first Japanese astronaut to fly on a Shuttle, and the first African American woman.
STS-52 | Launched LAGEOS-2, a mirrored ball that shows how the continents drift.
STS-53 | The last flight mostly for the American military, with a secret satellite.
STS-54 | Launched a relay satellite, and studied X-rays from hot gas in the Milky Way.
Soyuz TM-16 | A stay of 179 days on Mir. It tested the docking port meant for visiting shuttles.
STS-56 | Studied the ozone layer and the Sun, and launched a small craft to watch the Sun’s wind.
STS-55 | A German laboratory flight with about 90 experiments in medicine, materials and physics.
STS-57 | First flight of Spacehab, a rented laboratory. It also brought home a European craft.
Soyuz TM-17 | A stay of 196 days on Mir, with a French guest for the first three weeks.
STS-51 | Launched a test communications satellite and a small ultraviolet telescope.
STS-58 | Two weeks studying how bones, muscles and blood change without weight.
STS-61 | Repaired Hubble’s blurred sight, with five spacewalks in a row.
Soyuz TM-18 | Took Valeri Polyakov to Mir for 437 days, still the longest single stay in space.
STS-60 | The first Russian on a Shuttle, Sergei Krikalev, with experiments in materials and biology.
STS-62 | Two weeks of experiments with crystals, metals and new technology.
STS-59 | Mapped Earth by radar, to study forests, water, volcanoes and deserts.
Soyuz TM-19 | A stay of 126 days on Mir, with experiments in medicine and materials.
STS-65 | Two weeks of experiments on animals, plants and materials, with the first Japanese woman in space.
STS-64 | Measured clouds and dust with a laser, and tested a jet backpack without a line.
STS-68 | Mapped Earth by radar a second time, to see how it had changed since spring.
Soyuz TM-20 | Took a German astronaut to Mir for a month, and Yelena Kondakova for the first long stay by a woman.
STS-66 | Studied the ozone layer, its hole over Antarctica, and the Sun.
STS-63 | Flew to within 11 metres of Mir, to rehearse docking. Eileen Collins was the first woman to pilot a Shuttle.
STS-67 | More than 16 days of studying stars and galaxies in ultraviolet.
Soyuz TM-21 | Took the first American to live on Mir, Norman Thagard, for 115 days.
STS-71 | The first docking of a Shuttle with Mir. It swapped the station’s crew.
STS-70 | Launched a relay satellite, which keeps ships and telescopes in touch with the ground.
Soyuz TM-22 | A stay of 179 days on Mir. Thomas Reiter made the first long European stay.
STS-69 | Released and caught two craft: one studied the Sun, the other grew thin films for electronics.
STS-73 | Sixteen days of experiments with fluids, crystals and flames.
STS-74 | Brought Mir a docking port, so that later Shuttles could reach it easily.
STS-72 | Brought home a Japanese craft with experiments, and practised building work for the space station.
Soyuz TM-23 | A stay of 193 days on Mir, hosting the American Shannon Lucid.
STS-75 | Flew a satellite on a 20 km line to make electricity. It worked until the line snapped.
STS-76 | Left Shannon Lucid on Mir: the first American woman to live on a station.
STS-77 | Inflated a large antenna in orbit as a test, and ran experiments in Spacehab.
STS-78 | Seventeen days studying how the body changes without weight, to prepare for the space station.
Soyuz TM-24 | A stay of 196 days on Mir. It took the first French woman to space, Claudie Haigneré.
STS-79 | Swapped the American on Mir: Shannon Lucid came home after 188 days, and John Blaha stayed.
STS-80 | The longest Shuttle flight, nearly 18 days. It studied stars in ultraviolet; a stuck hatch cancelled its spacewalks.
STS-81 | Swapped the American on Mir and brought supplies.
Soyuz TM-25 | A stay of 184 days on Mir, during which the crew fought a fire and survived a collision with a cargo ship.
STS-82 | Gave Hubble two new instruments, which let it see in infrared and split light more finely.
STS-83 | Meant for 16 days of experiments on flames and materials. A faulty power supply cut it to four.
STS-84 | Swapped the American on Mir and brought supplies.
STS-94 | Repeated the flight cut short in April, with the same crew, to finish its experiments on flames and materials.
Soyuz TM-26 | A repair crew for Mir, after a cargo ship had crashed into it. They stayed 197 days.
STS-85 | Studied Earth’s middle air, and tested a small Japanese robot arm for the space station.
STS-86 | Swapped the American on Mir and brought supplies, after the summer’s collision.
STS-87 | Studied materials and the Sun. Two astronauts caught a tumbling satellite by hand.
STS-89 | Swapped the American on Mir for the last time. Andrew Thomas stayed.
Soyuz TM-27 | A stay of 207 days on Mir, with a French guest for the first three weeks.
STS-90 | Studied how the brain and nerves adapt without weight.
STS-91 | The last Shuttle to Mir. It brought home the seventh and last American to live there.
Soyuz TM-28 | A stay on Mir. Sergei Avdeyev spent 379 days there, over a change of crew.
STS-95 | Took John Glenn back to space at 77, to study ageing, and tested parts for Hubble.
STS-88 | Joined the first two pieces of the International Space Station.
Soyuz TM-29 | A stay on Mir with the first Slovak in space and a French astronaut. They left the station empty behind them.
STS-96 | Brought the first supplies to the International Space Station, still without a crew.
STS-93 | Launched the Chandra X-ray Observatory. Eileen Collins was the first woman to command a Shuttle.
STS-103 | Repaired Hubble, which had stopped working when four of its six gyroscopes failed.
STS-99 | Measured the heights of most of Earth’s land by radar, for the best map of its day.
Soyuz TM-30 | The last crew of Mir, paid for privately. They woke the station for 73 days.
STS-101 | Repaired the young space station and lifted its orbit.
STS-106 | Unpacked supplies and prepared the space station for its first crew.
STS-92 | Added the first piece of the space station’s long frame, and a docking port.
Soyuz TM-31 | The first crew to live on the International Space Station, from 2 November 2000. It has never been empty since.
STS-97 | Gave the space station its first large solar wings.
STS-98 | Brought the space station its American laboratory, Destiny.
STS-102 | Brought the space station’s second crew and took the first one home.
STS-100 | Brought the space station its Canadian robot arm, Canadarm2.
Soyuz TM-32 | Brought the station a fresh ship, and the first person to pay for a trip to space, Dennis Tito.
STS-104 | Brought the space station Quest, a door for spacewalks.
STS-105 | Brought the space station’s third crew and took the second one home.
Soyuz TM-33 | Brought the space station a fresh ship to come home in, with the first French woman to visit it.
STS-108 | Brought the space station’s fourth crew and took the third one home.
STS-109 | Gave Hubble a new camera and new solar panels, and revived its infrared instrument.
STS-110 | Added the centre of the space station’s long frame.
Soyuz TM-34 | Brought the station a fresh ship, and the first South African in space, Mark Shuttleworth, who paid for his trip.
STS-111 | Brought the space station’s fifth crew, and a base on rails for its robot arm.
STS-112 | Added a piece to the right side of the space station’s frame.
Soyuz TMA-1 | First flight of the roomier Soyuz TMA. It brought the space station a fresh ship to come home in.
STS-113 | Added a piece to the left side of the space station’s frame, and brought its sixth crew.
STS-107 | Sixteen days of research in many sciences. Columbia broke apart on the way home, and all seven died.
Soyuz TMA-2 | Two people to keep the space station running while the Shuttles were grounded after the loss of Columbia.
Shenzhou 5 | The first person sent to space by China, Yang Liwei: 14 times around Earth.
Soyuz TMA-3 | Two people to keep the space station running, and a Spanish astronaut for a week of experiments.
Soyuz TMA-4 | Two people to keep the space station running, and a Dutch astronaut for a week of experiments.
SpaceShipOne flight 15P | The first person to reach space in a ship built without government money.
SpaceShipOne flight 16P | The first of two flights needed to win the ten-million-dollar Ansari X Prize for private spaceships.
SpaceShipOne flight 17P | Won the Ansari X Prize by reaching space again within a week.
Soyuz TMA-5 | Two people to keep the space station running, for about six months.
Soyuz TMA-6 | Two people to keep the space station running, and an Italian astronaut for a week of experiments.
STS-114 | The first Shuttle flight after the loss of Columbia. It tested ways to check and repair the heat shield.
Soyuz TMA-7 | Two people to keep the space station running, and Gregory Olsen, who paid for his trip.
Shenzhou 6 | China’s first crew of two: five days in orbit, to live and work in the whole ship.
Soyuz TMA-8 | A new crew for the space station, and the first Brazilian in space, Marcos Pontes.
STS-121 | Tested repairs to the heat shield, and brought the space station’s crew back to three.
STS-115 | Took up building the space station again, with new solar wings.
Soyuz TMA-9 | A new crew for the space station, and Anousheh Ansari, the first woman to pay for her own trip.
STS-116 | Rewired the space station’s power, and took the first Swede to space.
Soyuz TMA-10 | A new crew for the space station, and Charles Simonyi, who paid for his trip.
STS-117 | Gave the space station another pair of solar wings.
STS-118 | Added to the space station’s frame. Barbara Morgan, once the backup teacher for Challenger, flew at last.
Soyuz TMA-11 | Took Peggy Whitson, the first woman to command the space station, and the first Malaysian in space.
STS-120 | Brought the space station Harmony, the piece that joins its laboratories, and saved a torn solar wing.
STS-122 | Brought the space station its European laboratory, Columbus.
STS-123 | Brought the first piece of the Japanese laboratory, Kibo, and a two-armed Canadian robot.
Soyuz TMA-12 | A new crew for the space station, and the first Korean in space, Yi So-yeon.
STS-124 | Brought the main part of the Japanese laboratory, Kibo, the station’s largest room.
Shenzhou 7 | China’s first spacewalk, by Zhai Zhigang, for about 20 minutes.
Soyuz TMA-13 | A new crew for the space station, and Richard Garriott, an astronaut’s son, who paid for his trip.
STS-126 | Brought bedrooms, a kitchen and a machine that recycles water, so that six could live on the station.
STS-119 | Gave the space station its last pair of large solar wings.
Soyuz TMA-14 | A new crew for the space station, and Charles Simonyi, the first to pay for a second trip.
STS-125 | The last visit to Hubble: two new instruments, two repaired ones, and fresh batteries.
Soyuz TMA-15 | Brought the space station’s crew to six for the first time.
STS-127 | Finished the Japanese laboratory with a porch for experiments in open space.
STS-128 | Brought the space station supplies and equipment for experiments.
Soyuz TMA-16 | A new crew for the space station, and Guy Laliberté, founder of a circus, who paid for his trip.
STS-129 | Brought the space station large spare parts, to last after the Shuttles retired.
STS-130 | Brought the space station Tranquility and its Cupola, the window with seven panes.
STS-131 | Brought the space station supplies and equipment for experiments.
STS-132 | Brought the space station Rassvet, a small Russian piece with a docking port.
Soyuz TMA-01M | A new crew for the space station, in the first Soyuz with digital controls.
STS-133 | Last flight of Discovery. It left the space station a storage room and a robot with human-like hands.
STS-134 | Last flight of Endeavour. It brought the space station AMS, which looks for antimatter among cosmic rays.
STS-135 | The last Shuttle flight. It stocked the space station for a year.
Shenzhou 9 | China’s first crew on a station, Tiangong-1, with the first Chinese woman in space, Liu Yang.
Soyuz TMA-08M | A new crew for the space station, the first to get there in six hours instead of two days.
Shenzhou 10 | The last crew of Tiangong-1. Wang Yaping taught a lesson from orbit to 60 million schoolchildren.
Soyuz TMA-11M | A new crew for the space station. They carried the torch of the Sochi Olympics.
Soyuz TMA-14M | A new crew for the space station, with the first Russian woman to live there, Yelena Serova.
Soyuz TMA-16M | Took Scott Kelly and Mikhail Kornienko for almost a year on the space station, to study the body for a trip to Mars.
Soyuz TMA-18M | Brought the space station a fresh ship, and the first Dane in space.
Soyuz MS-01 | A new crew for the space station, in the first Soyuz MS, the kind still flying.
Shenzhou 11 | A month on Tiangong-2, to test the life support a permanent station would need.
Soyuz MS-12 | A new crew for the space station. Christina Koch stayed 328 days, the longest single flight by a woman.
Soyuz MS-15 | A new crew for the space station, and the first Emirati in space, Hazzaa Al Mansoori.
Crew Dragon Demo-2 | Tested SpaceX’s Crew Dragon: the first crew ever sent to orbit by a private company.
SpaceX Crew-1 | The first regular crew sent to the space station by a private company, for six months.
Soyuz MS-18 | A new crew for the space station. Pyotr Dubrov and Mark Vande Hei stayed for 355 days.
Shenzhou 12 | The first crew of China’s Tiangong station, for three months.
Inspiration4 | Three days in orbit with no professional astronaut on board, to raise money for a children’s hospital.
Soyuz MS-19 | Took an actress and a director to the space station to shoot scenes for a film.
Shenzhou 13 | Second crew of Tiangong, and the first Chinese stay of six months.
Soyuz MS-20 | Twelve days on the space station for a Japanese businessman and his assistant, who paid for the trip.
Axiom Mission 1 | The first visit to the space station by an all-private crew, for 17 days of experiments.
Shenzhou 14 | Third crew of Tiangong. They saw its two laboratories arrive, which completed the station.
Soyuz MS-22 | A new crew for the space station. Their ship sprang a leak, so they stayed for 371 days until another came.
SpaceX Crew-5 | A new crew for the space station. Anna Kikina was the first Russian to fly with SpaceX.
Shenzhou 15 | Fourth crew of Tiangong, and the first to take over from a crew still on board.
SpaceX Crew-6 | A new crew for the space station. Sultan Al Neyadi was the first Arab to make a long stay.
Axiom Mission 2 | A private visit to the space station, with the first Saudi woman in space, Rayyanah Barnawi.
Shenzhou 16 | Fifth crew of Tiangong, with the first Chinese civilian in space, a professor.
Shenzhou 17 | Sixth crew of Tiangong. They repaired a damaged solar panel on spacewalks.
Axiom Mission 3 | A private visit to the space station, with the first Turkish person in space.
Soyuz MS-25 | A new crew for the space station, and the first woman from Belarus in space for a short visit.
Shenzhou 18 | Seventh crew of Tiangong, for six months of experiments and spacewalks.
Boeing CFT | The first crewed test of Boeing’s Starliner. After thruster trouble it came home empty, and its crew stayed nine months.
Polaris Dawn | A private flight to 1,400 km, the highest since Apollo, with the first private spacewalk.
SpaceX Crew-9 | A new crew for the space station. Two seats flew empty, to bring home the crew of Boeing’s Starliner.
Shenzhou 19 | Eighth crew of Tiangong. Two of them made a spacewalk of nine hours, the longest ever.
Fram2 | A private flight, the first with a crew to pass over both poles of Earth.
Shenzhou 20 | Ninth crew of Tiangong. A crack in their ship’s window delayed them, and they came home in the next one.
Axiom Mission 4 | A private visit to the space station, with the first people from India, Poland and Hungary to stay there.
Artemis II | Four people flew around the Moon and home: the first to go there since 1972, to test the ship Orion.
`;

/** For flights that did the same job many times over, by how their names start. */
export const SHARED_PURPOSES: readonly (readonly [RegExp, string])[] = [
  [/^New Shepard /, "A ten-minute trip for passengers: just above 100 km, a few minutes without weight, and back by parachute."],
  [/^Soyuz (TMA|MS)-/, "A new crew for the space station, for months of research and upkeep. Their ship stayed docked as the way home."],
  [/^SpaceX Crew-/, "A new crew for the space station, for months of research and upkeep, in a SpaceX ship hired by NASA."],
  [/^Shenzhou /, "A new crew for China’s Tiangong station, for about six months of experiments and upkeep."],
];
