/** What this device can carry. Decided before any 3D code is downloaded; imports nothing, so it costs nothing. */

const TOO_SLOW = "ryuka-3d-too-slow";

export type Tier = "full" | "light" | "image";

/**
 * full: everything. light: phones and small machines, with simpler geometry and shaders.
 * image: no usable WebGL 2, data saver on, or the scene already proved too slow during this visit.
 * `?gl=off` shows the image version; `?gl=on` keeps the 3D scene however slow it is.
 */
export function deviceTier(): Tier {
  const asked = new URLSearchParams(location.search).get("gl");
  if (asked === "off" || !canRender()) return "image";
  if (asked !== "on" && (savesData() || wasTooSlow())) return "image";
  const small = matchMedia("(pointer: coarse)").matches || innerWidth < 768;
  return small || (navigator.hardwareConcurrency ?? 8) <= 4 ? "light" : "full";
}

/** Whether a slow scene may be replaced by the image. */
export const mayGiveUp = () => new URLSearchParams(location.search).get("gl") !== "on";

export function rememberTooSlow() {
  try { sessionStorage.setItem(TOO_SLOW, "1"); } catch { /* storage blocked */ }
}

function wasTooSlow() {
  try { return sessionStorage.getItem(TOO_SLOW) === "1"; } catch { return false; }
}

function savesData() {
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
}

/** WebGL 2 that can draw into floating-point targets, which the pipeline needs. */
function canRender() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    const able = !!(gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float"));
    gl.getExtension("WEBGL_lose_context")?.loseContext(); // browsers allow only a few contexts at a time
    return able;
  } catch { return false; }
}
