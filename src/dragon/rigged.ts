import {
  AnimationMixer, AnimationUtils, Bone, BufferAttribute, Color, FrontSide, DoubleSide, Group, Matrix4, Mesh, ShaderMaterial, SkinnedMesh,
  Vector2, Vector3, type AnimationAction, type AnimationClip, type BufferGeometry, type IUniform, type MeshStandardMaterial, type Object3D, type Texture,
} from "three";
import { NOISE, SHADE, STUDIO } from "@/gl/glsl";
import { BODY } from "./girth";
import { GLASS } from "./glsl";
import type { Life } from "./life";
import type { Spine } from "./spine";
import { TOPICS, type DragonActor, type DragonOptions, type Shared } from "./types";

/*
 * A dragon made in Blender. The contract is in docs/DRAGON.md; in short:
 *   bones      spine_00, spine_01 … from neck to tail. The page's spine moves them, so every camera shot works.
 *   materials  Glass, Horn, Silver, Fin, Eye. Replaced by the site's own shaders.
 *   clips      idle loops; breath and blink are scrubbed; focus_systems, focus_ai … fade in with the visitor's interest.
 */

const LOOKS: Record<string, { clear: number; rough: number; tint: string; double?: boolean }> = {
  glass: { clear: 0.72, rough: 0.3, tint: "#7d8b98" },
  horn: { clear: 0.7, rough: 0.28, tint: "#aeb9c3" },
  silver: { clear: 0.12, rough: 0.2, tint: "#e2eaf0" },
  fin: { clear: 0.55, rough: 0.28, tint: "#93a6b5", double: true },
  eye: { clear: 0, rough: 0.05, tint: "#203040" },
};

const VERT = /* glsl */ `
attribute float aS; // place along the body, 0 at the neck
varying vec3 vN, vP, vL; varying vec2 vUv; varying float vS, vZ, vAo;
uniform float uBreath;
#include <skinning_pars_vertex>
void main(){
  vec3 objectNormal = normal, transformed = position;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vN = normalize(mat3(modelMatrix) * objectNormal);
  vec4 w = modelMatrix * vec4(transformed, 1.);
  w.xyz += vN * uBreath * .05 * smoothstep(1.2, 5.5, aS) * (1. - smoothstep(8., 16., aS));
  vP = w.xyz; vL = position; vS = aS;
  #ifdef USE_UV
    vUv = uv;
  #endif
  #ifdef USE_COLOR
    vAo = color.r;
  #else
    vAo = 1.;
  #endif
  vec4 mv = viewMatrix * w; vZ = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
varying vec3 vN, vP, vL; varying vec2 vUv; varying float vS, vZ, vAo;
uniform float uForm, uClear, uRough, uEye, uBlink; uniform vec3 uTint; uniform vec2 uGaze;
#ifdef NORMAL_TEX
uniform sampler2D uNormal; uniform vec2 uNormalScale;
#endif
${NOISE}${STUDIO}${SHADE}${GLASS}
void main(){
  float f = clamp(uForm * 1.75 - clamp(vS / ${BODY}., 0., 1.) * .8, 0., .8) / .8;
  float edge = f * 1.12 - vnoise(vP * 5.) * .65 - vnoise(vP * 17.) * .35;
  if (edge < 0.) discard;
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN);
#ifdef NORMAL_TEX
  vec3 px = dFdx(vP), py = dFdy(vP), m = texture2D(uNormal, vUv).xyz * 2. - 1.;
  vec2 tx = dFdx(vUv), ty = dFdy(vUv);
  vec3 a = cross(py, n), b = cross(n, px), T = a * tx.x + b * ty.x, B = a * tx.y + b * ty.y;
  float det = max(dot(T, T), dot(B, B));
  n = normalize(mat3(T, B, n) * vec3(m.xy * uNormalScale * (det > 0. ? inversesqrt(det) : 0.), m.z));
#endif
  if (dot(n, v) < 0.) n = normalize(n - 1.02 * dot(n, v) * v);
#ifdef EYE
  float ndv = clamp(dot(n, v), 0., 1.);
  vec2 e = vUv * 2. - 1.; float lid = abs(e.y); e -= uGaze; float r = length(e), wide = .035 + .05 * uFocus.z;
  float fib = .6 + .4 * vnoise(vec3(atan(e.y, e.x) * 9., r * 5., 1.));
  vec3 c = mix(vec3(.42, .78, .95), vec3(.02, .16, .36), smoothstep(.12, .66, r)) * fib * fib;
  c *= smoothstep(wide, wide + .075, abs(e.x) + e.y * e.y * .30) * smoothstep(.86, .5, r) * uEye * (1. + .9 * uFocus.z);
  c = c * step(lid, 1. - uBlink * 1.1) + studio(reflect(-v, n), .02) * (.05 + pow(1. - ndv, 4.));
#else
  n = liquid(n, vP, .18);
  float ndv = clamp(dot(n, v), 0., 1.), ao = mix(.2, 1., vAo) * mix(.62, 1., smoothstep(-.9, .3, n.y));
  vec3 c = metal(n, v, vP, ao, uTint * uTint, uRough);
  c = mix(c, glass(n, v, vP, mix(1., .3, ndv)) * ao, uClear);
  float rim = pow(1. - ndv, 2.), run = pow(.5 + .5 * sin(vS * 1.5 - uTime * 3.2), 6.);
  c += ICE * uFocus.y * pow(.5 + .5 * sin(uTime * 2.1 - vS * 1.15), 2.) * (.06 + .5 * rim) * ao;
  c += ICE * uFocus.x * (.05 + run) * (LINE + .2 * rim) * ao;
  c += pulseLight(vS) * (.08 + .6 * rim) * ao;
#endif
  c += ICE * 2.6 * smoothstep(.09, 0., edge) * step(f, .999);
  gl_FragColor = vec4(fog(c, vZ), 1.);
}`;

interface SpineBone { bone: Bone; s: number; rest: Matrix4 }

export class RiggedDragon implements DragonActor {
  static async load(url: string, options: DragonOptions) {
    // only fetched when a model is used
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import("three/examples/jsm/loaders/GLTFLoader.js"), import("three/examples/jsm/libs/meshopt_decoder.module.js"),
    ]);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url, (e) => { if (e.total) options.onProgress?.(Math.min(1, e.loaded / e.total)); });
    return new RiggedDragon(gltf.scene, gltf.animations, options);
  }

  readonly root = new Group();
  readonly eye = { value: 1.5 };
  readonly signal = { value: 0 };
  private blink = { value: 0 };
  private gaze = { value: new Vector2() };
  private mixer: AnimationMixer;
  private scrubbed: { action: AnimationAction; from: "breath" | "blink" }[] = [];
  private weighted: { action: AnimationAction; topic: number }[] = [];
  private bones: SpineBone[] = [];
  private scale = 1;
  private spine: Spine;
  private textures = new Set<Texture>();

  constructor(private model: Object3D, clips: AnimationClip[], { shared, spine, light }: DragonOptions) {
    this.spine = spine;
    this.root.add(model);
    model.updateWorldMatrix(true, true);
    this.findSpine();
    this.dress(shared, light);
    this.mixer = new AnimationMixer(model);
    this.wire(clips);
  }

  /** Reads the chain spine_00, spine_01 … and its rest pose. Bone roll does not matter. */
  private findSpine() {
    const found: Bone[] = [];
    this.model.traverse((o) => { if ((o as Bone).isBone && /^spine[_.]?\d+$/i.test(o.name)) found.push(o as Bone); });
    if (found.length < 6) { this.fit(); return; }
    found.sort((a, b) => Number(a.name.replace(/\D/g, "")) - Number(b.name.replace(/\D/g, "")));
    const at = found.map((b) => new Vector3().setFromMatrixPosition(b.matrixWorld));
    const run = [0];
    for (let i = 1; i < at.length; i++) run.push(run[i - 1] + at[i].distanceTo(at[i - 1]));
    this.scale = BODY / run[run.length - 1];
    this.bones = found.map((bone, i) => ({
      bone, s: run[i] * this.scale,
      // from the straight rest pose (facing +Z, up +Y) to this bone's own axes
      rest: new Matrix4().makeTranslation(-at[i].x, -at[i].y, -at[i].z).multiply(bone.matrixWorld),
    }));
  }

  /** No spine bones: the model keeps its own pose and is carried by the head of the line. */
  private fit() {
    const box = new Vector3(), centre = new Vector3();
    let size = 1;
    this.model.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.computeBoundingBox();
      o.geometry.boundingBox!.getSize(box); o.geometry.boundingBox!.getCenter(centre);
      size = Math.max(size === 1 ? 0 : size, box.length());
    });
    this.scale = 9 / (size || 1);
  }

  /** Swaps the exported materials for the site's glass, by name. */
  private dress(shared: Shared, light: boolean) {
    const along = new Map(this.bones.map((b) => [b.bone, b.s]));
    const placeOf = (b: Object3D | null): number => (!b ? 0 : along.get(b as Bone) ?? placeOf(b.parent));
    this.model.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.frustumCulled = false; // the bones leave the rest pose's bounds
      const old = o.material as MeshStandardMaterial;
      const key = Object.keys(LOOKS).find((k) => old.name.toLowerCase().includes(k)) ?? "glass", look = LOOKS[key];
      const g = o.geometry as BufferGeometry, n = g.getAttribute("position").count, s = new Float32Array(n);
      if (o instanceof SkinnedMesh) {
        const j = g.getAttribute("skinIndex"), w = g.getAttribute("skinWeight"), place = o.skeleton.bones.map(placeOf);
        for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) s[i] += place[j.getComponent(i, k)] * w.getComponent(i, k);
      }
      g.setAttribute("aS", new BufferAttribute(s, 1));
      const uniforms: Record<string, IUniform> = {
        ...shared, uClear: { value: look.clear }, uRough: { value: look.rough }, uTint: { value: new Color(look.tint) },
        uEye: this.eye, uBlink: this.blink, uGaze: this.gaze,
      };
      const defines: Record<string, string | number> = { LINE: key === "fin" ? "1." : ".06" };
      if (g.hasAttribute("uv")) defines.USE_UV = 1;
      if (g.hasAttribute("color")) defines.USE_COLOR = 1;
      if (key === "eye" && g.hasAttribute("uv")) defines.EYE = 1;
      if (!light) defines.DISPERSE = 1;
      if (old.normalMap && !light && g.hasAttribute("uv")) {
        defines.NORMAL_TEX = 1;
        uniforms.uNormal = { value: old.normalMap }; uniforms.uNormalScale = { value: old.normalScale };
      }
      for (const t of Object.values(old)) if ((t as Texture)?.isTexture) this.textures.add(t as Texture);
      old.dispose();
      o.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, defines, side: look.double || old.side === DoubleSide ? DoubleSide : FrontSide });
    });
  }

  private wire(clips: AnimationClip[]) {
    const driven = new Set(this.bones.map((b) => b.bone.name));
    for (const clip of clips) {
      // the page moves the spine; clips keep the jaw, lids, legs and everything else
      clip.tracks = clip.tracks.filter((t) => !driven.has(t.name.slice(0, t.name.lastIndexOf("."))));
    }
    const named = (n: string) => clips.find((c) => c.name.toLowerCase() === n);
    const special = new Set<AnimationClip>();
    const additive = (n: string) => {
      const clip = named(n);
      if (!clip) return null;
      special.add(clip);
      const action = this.mixer.clipAction(AnimationUtils.makeClipAdditive(clip));
      return action.play();
    };
    for (const from of ["breath", "blink"] as const) {
      const action = additive(from);
      if (action) { action.timeScale = 0; this.scrubbed.push({ action, from }); }
    }
    TOPICS.forEach((t, topic) => {
      const action = additive(`focus_${t}`);
      if (action) this.weighted.push({ action: action.setEffectiveWeight(0), topic });
    });
    const idle = named("idle") ?? clips.find((c) => !special.has(c) && !c.name.startsWith("focus_"));
    if (idle) this.mixer.clipAction(idle).play();
  }

  update(dt: number, life: Life) {
    this.blink.value = life.blink;
    this.gaze.value.set(life.gaze.x * 0.12, life.gaze.y * 0.09);
    for (const { action, from } of this.scrubbed) action.time = life[from] * action.getClip().duration * 0.999;
    for (const { action, topic } of this.weighted) action.setEffectiveWeight(life.focus.getComponent(topic));
    this.mixer.update(dt);

    if (!this.bones.length) {
      this.root.position.copy(this.spine.headPosition);
      this.root.quaternion.copy(this.spine.headQuaternion);
      this.root.scale.setScalar(this.scale);
      return;
    }
    // parents first: each bone is placed in the world, then expressed in its parent's space
    for (const { bone, s, rest } of this.bones) {
      this.spine.frame(s, _p, _d, _u);
      _b.crossVectors(_d, _u);
      _m.makeBasis(_b, _u, _d.negate()).scale(_s.setScalar(this.scale)).setPosition(_p).multiply(rest);
      bone.matrixAutoUpdate = false;
      bone.parent!.updateWorldMatrix(false, false);
      bone.matrix.copy(_inv.copy(bone.parent!.matrixWorld).invert()).multiply(_m);
      bone.matrixWorld.copy(_m);
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    this.model.traverse((o) => {
      if (o instanceof SkinnedMesh) o.skeleton.dispose();
      if (o instanceof Mesh) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); }
    });
    this.textures.forEach((t) => t.dispose());
  }
}

const _p = new Vector3(), _d = new Vector3(), _u = new Vector3(), _b = new Vector3(), _s = new Vector3(), _m = new Matrix4(), _inv = new Matrix4();
