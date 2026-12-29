/**
 * Distances across an expanding universe. Pure.
 *
 * Flat ΛCDM with the Planck 2018 results (Planck Collaboration VI 2020, A&A 641, A6, table 2, last column:
 * TT,TE,EE+lowE+lensing+BAO), plus the radiation today's 2.7255 K background and three neutrinos carry.
 */
const HUBBLE_KM_S_MPC = 67.66;
const MATTER = 0.3111;
const RADIATION = 4.18e-5 / (HUBBLE_KM_S_MPC / 100) ** 2;
const DARK_ENERGY = 1 - MATTER - RADIATION;

/** Speed of light, km/s (exact). */
export const LIGHT_KM_S = 299_792.458;
/** One light-year, km: Julian year × speed of light (IAU). */
export const LY_KM = LIGHT_KM_S * 365.25 * 86_400;
/** One parsec, km (IAU 2015 Resolution B2). */
export const PC_KM = 3.0856775814913673e13;
export const MPC_KM = PC_KM * 1e6;

/** Redshift of the oldest light, let go when the first atoms formed (Planck 2018, z*). */
export const OLDEST_LIGHT_Z = 1089.8;

/**
 * Distance today to something seen at redshift `z`, megaparsecs (comoving). Infinity gives the
 * edge of the observable universe.
 */
export function comovingMpc(z: number): number {
  // ∫ da / √(Ωr + Ωm·a + ΩΛ·a⁴) from a = 1/(1+z) to 1, with a = u² so the start is smooth. Simpson's rule.
  const from = Math.sqrt(1 / (1 + z));
  const steps = 400;
  const h = (1 - from) / steps;
  let sum = 0;
  for (let i = 0; i <= steps; i++) {
    const u = from + i * h;
    const a = u * u;
    const weight = i === 0 || i === steps ? 1 : i % 2 === 1 ? 4 : 2;
    sum += (weight * 2 * u) / Math.sqrt(RADIATION + MATTER * a + DARK_ENERGY * a ** 4);
  }
  return ((sum * h) / 3) * (LIGHT_KM_S / HUBBLE_KM_S_MPC);
}
