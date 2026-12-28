import { sculptUrls } from "./sculpt";

/** A rigged model to use instead of the built-in dragon, e.g. NEXT_PUBLIC_DRAGON_GLB=/models/dragon.glb */
const GLB = process.env.NEXT_PUBLIC_DRAGON_GLB ?? "";
export const riggedUrl = () => GLB || (new URLSearchParams(location.search).get("dragon") === "glb" ? "/models/dragon.glb" : "");

/** Starts the model downloads now, side by side with the 3D code. loadSculpt() then picks them up. */
export function preloadModels(light: boolean) {
  if (riggedUrl()) return;
  for (const href of sculptUrls(light)) {
    if (document.head.querySelector(`link[href="${href}"]`)) continue;
    document.head.append(Object.assign(document.createElement("link"), { rel: "preload", as: "fetch", crossOrigin: "anonymous", href }));
  }
}
