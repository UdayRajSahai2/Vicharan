import * as THREE from "three";

/**
 * Loads every URL; keeps the ones that load and names the ones that don't, logging each failure.
 * The pictures are unpacked off the main thread, so a large map doesn't hold up a frame, and turned the
 * way three.js expects (its `flipY` can't do that for an ImageBitmap).
 * https://threejs.org/docs/pages/ImageBitmapLoader.html
 */
export async function loadTextures<K extends string>(
  urls: Record<K, string>,
): Promise<{ loaded: Partial<Record<K, THREE.Texture>>; failed: K[] }> {
  const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" });
  const keys = Object.keys(urls) as K[];
  const results = await Promise.allSettled(keys.map((k) => loader.loadAsync(urls[k])));
  const loaded: Partial<Record<K, THREE.Texture>> = {};
  const failed: K[] = [];
  results.forEach((r, i) => {
    const key = keys[i]!;
    if (r.status === "fulfilled") {
      const texture = new THREE.Texture(r.value);
      texture.flipY = false;
      texture.needsUpdate = true;
      loaded[key] = texture;
    } else {
      console.error(`Vicharan: couldn't load the ${key} map`, r.reason);
      failed.push(key);
    }
  });
  return { loaded, failed };
}
