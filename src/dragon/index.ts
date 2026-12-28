/**
 * The dragon, as a module of its own. It depends on three and the shared studio lighting, never on React,
 * the page or the camera. The scene calls loadDragon(), adds `root`, and calls update() once a frame.
 */
import { riggedUrl } from "./source";
import { ProceduralDragon } from "./procedural";
import type { DragonActor, DragonOptions } from "./types";

export { Life } from "./life";
export { Spine } from "./spine";
export type * from "./types";


export async function loadDragon(options: DragonOptions): Promise<DragonActor> {
  const url = riggedUrl();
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
