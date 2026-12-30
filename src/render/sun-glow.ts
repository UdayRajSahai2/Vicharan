import * as THREE from "three";

/**
 * A soft glow around the Sun, the glare an eye or camera sees around a bright light. Stylised:
 * space has no air to scatter sunlight, and the size and falloff are chosen to read on screen
 * (docs/known-limits.md, "Sun glow"). A sprite, not a bloom pass (AGENTS.md: no post-processing).
 */

/** Near the Sun the glow reaches this many solar radii from its centre. */
const GLOW_RADII = 5;
/** Far from the Sun the glow never looks smaller than this (angular radius), so it marks the Sun. */
const MIN_GLOW_ANGLE_RAD = (7 * Math.PI) / 180;
/** Glow colour: warm white (sRGB). The Sun is white in space; the warmth is stylised. */
const GLOW_COLOR = 0xffdca8;

export interface SunGlow {
  /** Places and sizes the glow; `sunScene` is the Sun's ship-relative position (scene units, km), `magnify` how many times a telescope enlarges the view. */
  update(sunScene: THREE.Vector3, sunRadiusKm: number, magnify: number): void;
  dispose(): void;
}

/** Radial falloff, drawn once into a small canvas: bright core, long faint tail. */
function glowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    // Alpha stops: steep near the Sun, then a long tail, like the glare in an eye or a lens.
    for (const [at, alpha] of [
      [0, 1],
      [0.06, 0.8],
      [0.12, 0.5],
      [0.2, 0.42],
      [0.26, 0.24],
      [0.36, 0.11],
      [0.55, 0.035],
      [0.78, 0.008],
      [1, 0],
    ] as const) {
      g.addColorStop(at, `rgba(255, 255, 255, ${alpha})`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Adds the glow to `scene`. Drawn at the Sun's centre, so the Sun and any planet in front hide it. */
export function createSunGlow(scene: THREE.Scene): SunGlow {
  const texture = glowTexture();
  // https://threejs.org/docs/pages/SpriteMaterial.html
  const material = new THREE.SpriteMaterial({
    map: texture,
    color: GLOW_COLOR,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  scene.add(sprite);
  return {
    update(sunScene, sunRadiusKm, magnify) {
      sprite.position.copy(sunScene);
      const radiusKm = Math.max(GLOW_RADII * sunRadiusKm, sunScene.length() * Math.tan(MIN_GLOW_ANGLE_RAD / magnify));
      sprite.scale.setScalar(2 * radiusKm);
    },
    dispose() {
      sprite.removeFromParent();
      material.dispose();
      texture.dispose();
    },
  };
}
