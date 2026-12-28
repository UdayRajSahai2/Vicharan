import { BODIES } from "./bodies";
import { moonPeriodDays, moonSpinHours } from "./moons";

/**
 * Figures shown on a body's card, as printed in NASA's NSSDC fact sheets (read 2026-12-06):
 * - Planets and the Moon: Planetary Fact Sheet, metric (https://nssdc.gsfc.nasa.gov/planetary/factsheet/,
 *   updated 13 November 2026). The Moon's orbital period is sidereal (27.3 days, around Earth).
 * - Sun: Sun Fact Sheet (https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html): sidereal
 *   rotation 609.12 h, the adopted period at 16° latitude; effective temperature 5,772 K.
 * - Galilean moons: Jovian Satellite Fact Sheet
 *   (https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html): synchronous rotation, so
 *   the rotation period equals the orbital period around Jupiter.
 * - Pluto: Pluto Fact Sheet (https://nssdc.gsfc.nasa.gov/planetary/factsheet/plutofact.html), read 2026-12-28.
 */
export interface BodyFacts {
  /** Sidereal rotation period, hours; negative = retrograde (Venus, Uranus). Absent where it isn't known or never settles. */
  rotationHours?: number;
  /** Solar day (noon to noon), hours. Absent for the Sun and the Galilean moons. */
  dayHours?: number;
  /** Orbital period, days: around the Sun, or around the parent for moons. Absent for the Sun. */
  orbitDays?: number;
  /** Mean temperature, °C. */
  meanTempC?: number;
  /** Effective (surface) temperature, K; the Sun only. */
  effectiveTempK?: number;
  /** Known moons: those JPL has orbits for (https://ssd.jpl.nasa.gov/sats/elem/, read 2026-12-28), unnamed ones included. */
  moons?: number;
}

/** Figures of the moons whose orbits are fitted: the period comes from the orbit, the spin from moonSpinHours. */
const fittedMoonFacts = Object.fromEntries(
  BODIES.flatMap(({ name, ephemeris }) => {
    if (ephemeris.kind !== "fitted") return [];
    const spin = moonSpinHours(ephemeris.elements);
    return [[name, { orbitDays: moonPeriodDays(ephemeris.elements), ...(spin !== null && { rotationHours: spin }) }]];
  }),
);

export const BODY_FACTS: Readonly<Record<string, BodyFacts>> = {
  ...fittedMoonFacts,
  Sun: { rotationHours: 609.12, effectiveTempK: 5_772 },
  Mercury: { rotationHours: 1_407.6, dayHours: 4_222.6, orbitDays: 88.0, meanTempC: 167, moons: 0 },
  Venus: { rotationHours: -5_832.5, dayHours: 2_802.0, orbitDays: 224.7, meanTempC: 464, moons: 0 },
  Earth: { rotationHours: 23.9, dayHours: 24.0, orbitDays: 365.2, meanTempC: 15, moons: 1 },
  Moon: { rotationHours: 655.7, dayHours: 708.7, orbitDays: 27.3, meanTempC: -20 },
  Mars: { rotationHours: 24.6, dayHours: 24.7, orbitDays: 687.0, meanTempC: -65, moons: 2 },
  Jupiter: { rotationHours: 9.9, dayHours: 9.9, orbitDays: 4_331, meanTempC: -110, moons: 115 },
  Io: { rotationHours: 1.769138 * 24, orbitDays: 1.769138 },
  Europa: { rotationHours: 3.551181 * 24, orbitDays: 3.551181 },
  Ganymede: { rotationHours: 7.154553 * 24, orbitDays: 7.154553 },
  Callisto: { rotationHours: 16.689017 * 24, orbitDays: 16.689017 },
  Saturn: { rotationHours: 10.7, dayHours: 10.7, orbitDays: 10_747, meanTempC: -140, moons: 292 },
  Uranus: { rotationHours: -17.2, dayHours: 17.2, orbitDays: 30_589, meanTempC: -195, moons: 30 },
  Neptune: { rotationHours: 16.1, dayHours: 16.1, orbitDays: 59_800, meanTempC: -200, moons: 16 },
  Pluto: { rotationHours: -153.2928, dayHours: 153.282, orbitDays: 90_560, moons: 5 },
};
