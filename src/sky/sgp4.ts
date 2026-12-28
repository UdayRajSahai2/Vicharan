/**
 * SGP4, the standard model for satellites near Earth: it is what the published orbit elements are made for.
 * Written from the equations in D. A. Vallado, P. Crawford, R. Hujsak and T. S. Kelso, "Revisiting
 * Spacetrack Report #3" (AIAA 2006-6753), near-Earth part only (periods under 225 minutes, perigee above 220 km).
 *
 * Pure: no DOM, no network.
 */

/** Mean elements as CelesTrak and Space-Track publish them (CCSDS OMM field names in comments). */
export interface GpElements {
  /** EPOCH, UTC ms. */
  epochUtcMs: number;
  /** MEAN_MOTION, revolutions per day. */
  revPerDay: number;
  /** ECCENTRICITY. */
  eccentricity: number;
  /** INCLINATION, RA_OF_ASC_NODE, ARG_OF_PERICENTER, MEAN_ANOMALY, degrees. */
  inclinationDeg: number;
  nodeDeg: number;
  argPerigeeDeg: number;
  meanAnomalyDeg: number;
  /** BSTAR, drag term, per Earth radius. */
  bstar: number;
}

/** Position and velocity in km and km/s: true equator, mean equinox of date (TEME). */
export type Propagator = (utcMs: number, outPosKm: [number, number, number], outVelKmS: [number, number, number]) => void;

// WGS 72, the constants the elements are fitted with.
const EARTH_RADIUS_KM = 6378.135;
const MU_KM3_S2 = 398600.8;
const J2 = 0.001082616;
const J3 = -0.00000253881;
const J4 = -0.00000165597;
const XKE = 60 / Math.sqrt(EARTH_RADIUS_KM ** 3 / MU_KM3_S2);
const VEL_KM_S = (EARTH_RADIUS_KM * XKE) / 60;
const J3_OVER_J2 = J3 / J2;
const TAU = 2 * Math.PI;
const DEG = Math.PI / 180;

export function sgp4(el: GpElements): Propagator {
  const { cos, sin, sqrt } = Math;
  const ecco = el.eccentricity;
  const inclo = el.inclinationDeg * DEG;
  const nodeo = el.nodeDeg * DEG;
  const argpo = el.argPerigeeDeg * DEG;
  const mo = el.meanAnomalyDeg * DEG;
  const bstar = el.bstar;
  const noKozai = (el.revPerDay * TAU) / 1440;

  // Undo Kozai's mean motion.
  const cosio = cos(inclo);
  const sinio = sin(inclo);
  const cosio2 = cosio * cosio;
  const omeosq = 1 - ecco * ecco;
  const rteosq = sqrt(omeosq);
  const con42 = 1 - 5 * cosio2;
  const con41 = -con42 - 2 * cosio2;
  const x1mth2 = 1 - cosio2;
  const x7thm1 = 7 * cosio2 - 1;
  const d1 = (0.75 * J2 * (3 * cosio2 - 1)) / (rteosq * omeosq);
  const ak = (XKE / noKozai) ** (2 / 3);
  let del = d1 / (ak * ak);
  const adel = ak * (1 - del * del - del * (1 / 3 + (134 * del * del) / 81));
  del = d1 / (adel * adel);
  const no = noKozai / (1 + del);
  const ao = (XKE / no) ** (2 / 3);
  const po = ao * omeosq;
  const posq = po * po;
  const rp = ao * (1 - ecco);

  // Drag through a power-law atmosphere; the fit height drops for low perigees.
  const perigeeKm = (rp - 1) * EARTH_RADIUS_KM;
  if (perigeeKm < 220 || no < TAU / 225) throw new Error("sgp4: only for near-Earth orbits above 220 km");
  const sfour = 78 / EARTH_RADIUS_KM + 1;
  const qzms24 = ((120 - 78) / EARTH_RADIUS_KM) ** 4;
  const pinvsq = 1 / posq;
  const tsi = 1 / (ao - sfour);
  const eta = ao * ecco * tsi;
  const etasq = eta * eta;
  const eeta = ecco * eta;
  const psisq = Math.abs(1 - etasq);
  const coef = qzms24 * tsi ** 4;
  const coef1 = coef / psisq ** 3.5;
  const cc2 = coef1 * no * (ao * (1 + 1.5 * etasq + eeta * (4 + etasq)) + ((0.375 * J2 * tsi) / psisq) * con41 * (8 + 3 * etasq * (8 + etasq)));
  const cc1 = bstar * cc2;
  const cc3 = ecco > 1e-4 ? (-2 * coef * tsi * J3_OVER_J2 * no * sinio) / ecco : 0;
  const cc4 =
    2 * no * coef1 * ao * omeosq *
    (eta * (2 + 0.5 * etasq) +
      ecco * (0.5 + 2 * etasq) -
      ((J2 * tsi) / (ao * psisq)) *
        (-3 * con41 * (1 - 2 * eeta + etasq * (1.5 - 0.5 * eeta)) + 0.75 * x1mth2 * (2 * etasq - eeta * (1 + etasq)) * cos(2 * argpo)));
  const cc5 = 2 * coef1 * ao * omeosq * (1 + 2.75 * (etasq + eeta) + eeta * etasq);

  // Steady turning of the orbit by Earth's bulge.
  const cosio4 = cosio2 * cosio2;
  const temp1 = 1.5 * J2 * pinvsq * no;
  const temp2 = 0.5 * temp1 * J2 * pinvsq;
  const temp3 = -0.46875 * J4 * pinvsq * pinvsq * no;
  const mdot = no + 0.5 * temp1 * rteosq * con41 + 0.0625 * temp2 * rteosq * (13 - 78 * cosio2 + 137 * cosio4);
  const argpdot = -0.5 * temp1 * con42 + 0.0625 * temp2 * (7 - 114 * cosio2 + 395 * cosio4) + temp3 * (3 - 36 * cosio2 + 49 * cosio4);
  const xhdot1 = -temp1 * cosio;
  const nodedot = xhdot1 + (0.5 * temp2 * (4 - 19 * cosio2) + 2 * temp3 * (3 - 7 * cosio2)) * cosio;
  const omgcof = bstar * cc3 * cos(argpo);
  const xmcof = ecco > 1e-4 ? (-(2 / 3) * coef * bstar) / eeta : 0;
  const nodecf = 3.5 * omeosq * xhdot1 * cc1;
  const t2cof = 1.5 * cc1;
  const xlcof = (-0.25 * J3_OVER_J2 * sinio * (3 + 5 * cosio)) / (1 + cosio);
  const aycof = -0.5 * J3_OVER_J2 * sinio;
  const delmo = (1 + eta * cos(mo)) ** 3;
  const sinmao = sin(mo);
  const cc1sq = cc1 * cc1;
  const d2 = 4 * ao * tsi * cc1sq;
  const dt = (d2 * tsi * cc1) / 3;
  const d3 = (17 * ao + sfour) * dt;
  const d4 = 0.5 * dt * ao * tsi * (221 * ao + 31 * sfour) * cc1;
  const t3cof = d2 + 2 * cc1sq;
  const t4cof = 0.25 * (3 * d3 + cc1 * (12 * d2 + 10 * cc1sq));
  const t5cof = 0.2 * (3 * d4 + 12 * cc1 * d3 + 6 * d2 * d2 + 15 * cc1sq * (2 * d2 + cc1sq));

  return (utcMs, r, v) => {
    const t = (utcMs - el.epochUtcMs) / 60_000;
    const t2 = t * t;
    const t3 = t2 * t;
    const t4 = t3 * t;
    const xmdf = mo + mdot * t;
    const wander = omgcof * t + xmcof * ((1 + eta * cos(xmdf)) ** 3 - delmo);
    const mp = xmdf + wander;
    const argpm = argpo + argpdot * t - wander;
    const nodem = nodeo + nodedot * t + nodecf * t2;
    const tempa = 1 - cc1 * t - d2 * t2 - d3 * t3 - d4 * t4;
    const tempe = bstar * cc4 * t + bstar * cc5 * (sin(mp) - sinmao);
    const templ = t2cof * t2 + t3cof * t3 + t4 * (t4cof + t * t5cof);
    const am = ao * tempa * tempa;
    const nm = XKE / am ** 1.5;
    const em = Math.min(Math.max(ecco - tempe, 1e-6), 0.9);
    const mm = mp + no * templ;

    // Long-period wobble, then Kepler's equation.
    const axnl = em * cos(argpm);
    const lt = 1 / (am * (1 - em * em));
    const aynl = em * sin(argpm) + lt * aycof;
    const u = (mm + argpm + lt * xlcof * axnl) % TAU;
    let eo1 = u;
    for (let k = 0; k < 10; k++) {
      const step = (u - aynl * cos(eo1) + axnl * sin(eo1) - eo1) / (1 - cos(eo1) * axnl - sin(eo1) * aynl);
      eo1 += Math.min(Math.max(step, -0.95), 0.95);
      if (Math.abs(step) < 1e-12) break;
    }
    const se = sin(eo1);
    const ce = cos(eo1);
    const ecose = axnl * ce + aynl * se;
    const esine = axnl * se - aynl * ce;
    const el2 = axnl * axnl + aynl * aynl;
    const pl = am * (1 - el2);
    const rl = am * (1 - ecose);
    const rdotl = (sqrt(am) * esine) / rl;
    const rvdotl = sqrt(pl) / rl;
    const betal = sqrt(1 - el2);
    const w = esine / (1 + betal);
    const sinu = (am / rl) * (se - aynl - axnl * w);
    const cosu = (am / rl) * (ce - axnl + aynl * w);
    const su0 = Math.atan2(sinu, cosu);
    const sin2u = 2 * cosu * sinu;
    const cos2u = 1 - 2 * sinu * sinu;

    // Short-period wobble from the bulge.
    const k1 = (0.5 * J2) / pl;
    const k2 = k1 / pl;
    const mrt = rl * (1 - 1.5 * k2 * betal * con41) + 0.5 * k1 * x1mth2 * cos2u;
    const su = su0 - 0.25 * k2 * x7thm1 * sin2u;
    const node = nodem + 1.5 * k2 * cosio * sin2u;
    const inc = inclo + 1.5 * k2 * cosio * sinio * cos2u;
    const mvt = rdotl - (nm * k1 * x1mth2 * sin2u) / XKE;
    const rvdot = rvdotl + (nm * k1 * (x1mth2 * cos2u + 1.5 * con41)) / XKE;

    const [ss, cs, sn, cn, si, ci] = [sin(su), cos(su), sin(node), cos(node), sin(inc), cos(inc)];
    const ux = -sn * ci * ss + cn * cs;
    const uy = cn * ci * ss + sn * cs;
    const uz = si * ss;
    const vx = -sn * ci * cs - cn * ss;
    const vy = cn * ci * cs - sn * ss;
    const vz = si * cs;
    const mr = mrt * EARTH_RADIUS_KM;
    r[0] = mr * ux;
    r[1] = mr * uy;
    r[2] = mr * uz;
    v[0] = (mvt * ux + rvdot * vx) * VEL_KM_S;
    v[1] = (mvt * uy + rvdot * vy) * VEL_KM_S;
    v[2] = (mvt * uz + rvdot * vz) * VEL_KM_S;
  };
}
