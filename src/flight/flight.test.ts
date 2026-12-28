import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { keepAboveSurface, minDistanceFromCentreKm, type Ship, stepFlight } from "./flight";

const newShip = (positionKm: [number, number, number]): Ship => ({
  positionKm,
  orientation: new THREE.Quaternion(), // looking down −z
  throttle: 0,
  speedKmS: 0,
});

describe("stepFlight", () => {
  it("W raises throttle and moves the ship forward (−z) at game speed", () => {
    const ship = newShip([0, 0, 0]);
    stepFlight(ship, new Set(["KeyW"]), 0.1, 10_000);
    expect(ship.throttle).toBeCloseTo(0.06, 10);
    expect(ship.speedKmS).toBeCloseTo(0.06 * 10_000 * 0.8, 6);
    expect(ship.positionKm[2]).toBeLessThan(0);
  });

  it("moves at most 8% of the distance to the nearest surface in one clamped frame", () => {
    const ship = newShip([0, 0, 0]);
    ship.throttle = 1;
    stepFlight(ship, new Set(), 0.1, 1e9);
    expect(Math.hypot(...ship.positionKm)).toBeLessThanOrEqual(0.08 * 1e9 + 1e-6);
  });

  it("ignores keys the set doesn't hold (each explorer has its own key set)", () => {
    const ship = newShip([0, 0, 0]);
    stepFlight(ship, new Set(), 0.1, 10_000);
    expect(ship.positionKm).toEqual([0, 0, 0]);
  });
});

describe("keepAboveSurface", () => {
  const earthRadiusKm = 6_371;

  it("leaves a ship above the minimum altitude alone", () => {
    const ship = newShip([10_000, 0, 0]);
    expect(keepAboveSurface(ship, [0, 0, 0], earthRadiusKm)).toBe(false);
    expect(ship.positionKm).toEqual([10_000, 0, 0]);
  });

  it("moves a ship below the surface straight out to the minimum altitude and cuts throttle", () => {
    const ship = newShip([0, 3_000, 0]);
    ship.throttle = 0.5;
    expect(keepAboveSurface(ship, [0, 0, 0], earthRadiusKm)).toBe(true);
    expect(ship.positionKm[0]).toBeCloseTo(0, 9);
    expect(ship.positionKm[1]).toBeCloseTo(minDistanceFromCentreKm(earthRadiusKm), 6);
    expect(ship.throttle).toBe(0);
  });

  it("works relative to a body away from the origin, including at its exact centre", () => {
    const ship = newShip([1e8, 0, 0]);
    expect(keepAboveSurface(ship, [1e8, 0, 0], 1_737.4)).toBe(true);
    expect(Math.hypot(ship.positionKm[0] - 1e8, ship.positionKm[1], ship.positionKm[2])).toBeCloseTo(
      minDistanceFromCentreKm(1_737.4),
      6,
    );
  });

  it("minimum altitude is 0.2% of the radius, but at least 5 km", () => {
    expect(minDistanceFromCentreKm(69_911) - 69_911).toBeCloseTo(139.822, 6);
    expect(minDistanceFromCentreKm(1_821.6) - 1_821.6).toBe(5);
  });
});
