/**
 * The dragon, as a module of its own. It depends on three and the shared studio lighting, never on React,
 * the page or the camera. The scene calls loadDragon(), adds `root`, and calls update() once a frame.
 */
import { ProceduralDragon } from "./procedural";
import type { DragonActor, DragonOptions } from "./types";

export { Life } from "./life";
export { Spine } from "./spine";
export type * from "./types";

/** A rigged model to use instead of the built-in dragon, e.g. NEXT_PUBLIC_DRAGON_GLB=/models/dragon.glb */
const GLB = process.env.NEXT_PUBLIC_DRAGON_GLB ?? "";

export async function loadDragon(options: DragonOptions): Promise<DragonActor> {
  const url = GLB || (new URLSearchParams(location.search).get("dragon") === "glb" ? "/models/dragon.glb" : "");
  if (url) {
    try {
      const { RiggedDragon } = await import("./rigged");
      return await RiggedDragon.load(url, options);
    } catch (e) {
      console.warn(`Could not use ${url}; showing the built-in dragon.`, e);
    }
  }
  return ProceduralDragon.load(options);
}
