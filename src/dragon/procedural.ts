import {
  BufferAttribute, BufferGeometry, DoubleSide, FrontSide, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  Matrix4, Mesh, Quaternion, ShaderMaterial, Vector2, Vector3, type IUniform,
} from "three";
import { NOISE, SHADE, STUDIO } from "@/gl/glsl";
import { girthAt } from "./girth";
import { GLASS, SPINE } from "./glsl";
import type { Life } from "./life";
import { loadSculpt, type Sculpt } from "./sculpt";
import { SPINE_N, type Spine } from "./spine";
import type { DragonActor, DragonOptions, Shared } from "./types";

const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/* ───────── sculpted parts: head and legs ───────── */

const SCULPT_VERT = /* glsl */ `
attribute vec4 aExtra;
varying vec3 vN, vP, vL; varying vec4 vE; varying float vZ; varying mat3 vToWorld;
void main(){
  vToWorld = mat3(modelMatrix);
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz; vL = position; vE = aExtra; vN = mat3(modelMatrix) * normal;
  vec4 mv = viewMatrix * w; vZ = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const SCULPT_FRAG = /* glsl */ `
varying vec3 vN, vP, vL; varying vec4 vE; varying float vZ;
uniform float uS, uEye, uBlink; uniform vec2 uGaze;
${NOISE}${STUDIO}${SHADE}${GLASS}
uniform float uForm;
varying mat3 vToWorld;
/** Overlapping scales, as height in sculpt space. */
float scaleHeight(vec3 p){
  vec2 q;
  if (uS < .5) { float x = abs(p.x); q = vec2((p.z * .9 + p.y * .35) * 9.5, (atan(p.y - .05, x) * .62 + p.z * .12) * 10.); }
  else q = vec2((p.z * .7 - p.y * .5 + p.x * .35) * 12., (p.x * .6 - p.y * .7 - p.z * .4) * 10.);
  float row = floor(q.x), fu = q.x - row, fv = fract(q.y + mod(row, 2.) * .5) - .5;
  float r = length(vec2(fv * 1.15, fu - .5)); // rounded tips, each row over the next
  return (1. - fu * .8) * smoothstep(.62, .40, r);
}
void main(){
  float f = clamp(uForm * 1.75 - clamp(uS / 28., 0., 1.) * .8, 0., .8) / .8;
  float grain = vnoise(vL * 7.) * .65 + vnoise(vL * 23.) * .35;
  float edge = f * 1.12 - grain;
  if (edge < 0.) discard;
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN);
  float ao = vE.x, cav = vE.y, m = vE.z, ndv = clamp(dot(n, v), 0., 1.);
  float coat = step(m, .1) * smoothstep(.35, .7, ao);
  coat *= uS < .5 ? smoothstep(.55, -.15, vL.z) * smoothstep(-1.5, -1.2, vL.z) : 1.;
  if (coat > .01){
    float e = .006, h = scaleHeight(vL);
    vec3 g = vec3(scaleHeight(vL + vec3(e,0.,0.)), scaleHeight(vL + vec3(0.,e,0.)), scaleHeight(vL + vec3(0.,0.,e))) - h;
    n = normalize(n - vToWorld * clamp(g / e, -14., 14.) * .055 * coat);
    ndv = clamp(dot(n, v), 0., 1.);
    ao *= mix(1., .45 + .55 * smoothstep(0., .35, h), coat);
  }
  n = liquid(n, vP, .16 * step(m, .7)); ndv = clamp(dot(n, v), 0., 1.);
  float bare = step(m, .1) * (1. - coat);
  if (bare > .01 && uS < .5){
    // the muzzle: small pebbled skin, tighter towards the nose
    vec3 k = vL * vec3(1., 1.15, .8) * 30.;
    float h = vnoise(k);
    vec3 g = vec3(vnoise(k + vec3(.25,0.,0.)), vnoise(k + vec3(0.,.25,0.)), vnoise(k + vec3(0.,0.,.25))) - h;
    vec3 k2 = vL * 9.; float h2 = vnoise(k2);
    g += .8 * (vec3(vnoise(k2 + vec3(.25,0.,0.)), vnoise(k2 + vec3(0.,.25,0.)), vnoise(k2 + vec3(0.,0.,.25))) - h2);
    n = normalize(n - vToWorld * g * .95 * bare);
    ndv = clamp(dot(n, v), 0., 1.);
    ao *= mix(1., .7 + .5 * h, bare);
  }
  float ridge = smoothstep(.5, .85, cav), groove = smoothstep(.5, .2, cav);
  vec3 tint = mix(vec3(.24, .28, .33), vec3(.74, .80, .86), ridge) * (1. - .75 * groove);
  float rough = mix(.36, .2, ridge);
  if (m > .12 && m < .4) { tint = vec3(.46, .51, .56) * mix(.6, 1., ridge); rough = .3; }
  if (m >= .4 && m < .7) { tint = vec3(.10, .17, .22); rough = .3; }
  vec3 c = metal(n, v, vP, ao, tint, rough);
  // glass between silver ridges; horns and talons (.12-.4) are the clearest part
  float clear = m < .1 ? .58 * (1. - ridge) : m < .4 ? .7 : m < .7 ? .4 : 0.;
  vec3 through = glass(n, v, vP, mix(.95, .35, ndv) + groove * .3) * mix(.35, 1., ao);
  c = mix(c, through, clear);
  if (m > .75){
    // a slit pupil in a lens of ice; local +x/+z axes, mirrored per side
    vec3 q = normalize(vL - vec3(sign(vL.x) * .325, .315, .2));
    vec3 ax = normalize(vec3(sign(vL.x) * .80, .04, .60));
    vec3 sx = normalize(cross(vec3(0., 1., 0.), ax)), sy = cross(ax, sx);
    vec2 e = vec2(dot(q, sx), dot(q, sy)), lid = e; e -= uGaze; float r = length(e);
    float wide = .035 + .05 * uFocus.z; // interest opens the pupil
    float slit = smoothstep(wide, wide + .075, abs(e.x) + e.y * e.y * .30);
    float fib = .6 + .4 * vnoise(vec3(atan(e.y, e.x) * 9., r * 5., 1.));
    vec3 iris = mix(vec3(.42, .78, .95), vec3(.02, .16, .36), smoothstep(.12, .66, r)) * fib * fib;
    iris *= slit * smoothstep(.86, .5, r) * step(0., dot(q, ax));
    vec3 skin = c;
    c = iris * uEye * (1. + .9 * uFocus.z) * (.35 + .65 * ao) + studio(reflect(-v, n), .02) * (.05 + pow(1. - ndv, 4.));
    float open = (1. - uBlink) * .95;
    c = mix(skin * .8, c, uBlink < .01 ? 1. : smoothstep(-.06, .02, open - abs(lid.y + .12 * uBlink)));
  }
  c += pulseLight(uS) * (.05 + .5 * pow(1. - ndv, 2.) + .3 * groove) * ao;
  c += ICE * 2.6 * smoothstep(.09, 0., edge) * step(f, .999);
  gl_FragColor = vec4(fog(c, vZ), 1.);
}`;

function sculptGeometry(s: Sculpt) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(s.position, 3));
  g.setAttribute("normal", new BufferAttribute(s.normal, 4, true));
  g.setAttribute("aExtra", new BufferAttribute(s.extra, 4, true));
  g.setIndex(new BufferAttribute(s.index, 1));
  return g;
}

/* ───────── scales, plates and fins: instanced along the spine ───────── */

/** A blade in (u, v): root at v = 0, tip at v = 1. x = half width, y = along the body, z = away from it. */
function blade(cols: number, rows: number, shape: (u: number, v: number) => [number, number, number]) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = (i / cols) * 2 - 1, v = j / rows;
    pos.push(...shape(u, v)); uv.push(u, v);
    if (i < cols && j < rows) {
      const a = j * (cols + 1) + i;
      idx.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
    }
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  return g;
}

const SCALE_VERT = /* glsl */ `
attribute vec4 aPlace; // s, angle, length, width
attribute vec2 aSeed;  // random, kind (0 scale, 1 belly plate)
varying vec3 vN, vP; varying vec2 vUv; varying float vS, vZ, vF, vKind, vRnd, vWave, vBack;
${NOISE}${SPINE}
uniform float uTime; uniform vec4 uFocus;
vec3 place(vec3 l, float ang){
  float s = aPlace.x + l.y * aPlace.z;
  Frame f = frameAt(s);
  float a = ang + l.x * aPlace.w / max(girth(aPlace.x), .05);
  vec3 r = cos(a) * f.n * 1.06 + sin(a) * f.b * .96;
  return f.p + r * (girth(s) * .97 + l.z * aPlace.z);
}
void main(){
  vUv = uv; vS = aPlace.x; vKind = aSeed.y; vRnd = aSeed.x;
  // the coat lifts slightly as the body bends and breathes
  vec3 l = position;
  float ripple = .5 + .5 * sin(uTime * 2.1 - aPlace.x * 1.15 + aPlace.y * .8);
  vWave = ripple * ripple * uFocus.y;
  vBack = exp(-aPlace.y * aPlace.y * 2.6) * (1. - aSeed.y);
  l.z += l.y * (.05 * (1. + sin(uTime * .9 - aPlace.x * .7)) + .07 * uBreath + .30 * vWave * (1. - aSeed.y));
  vec3 p = place(l, aPlace.y);
  float e = .06;
  vec3 px = place(l + vec3(e, 0., 0.), aPlace.y) - place(l - vec3(e, 0., 0.), aPlace.y);
  vec3 py = place(l + vec3(0., e, 0.), aPlace.y) - place(l - vec3(0., e, 0.), aPlace.y);
  // slope of the dome and the lift, in local units
  Frame f0 = frameAt(aPlace.x);
  vec3 up = normalize(cross(py, px));
  vec3 rad = cos(aPlace.y) * f0.n + sin(aPlace.y) * f0.b;
  if (dot(up, rad) < 0.) up = -up;
  vN = normalize(up - normalize(px) * normal.x - normalize(py) * normal.y);
  float k = formed(aPlace.x, aSeed.x); vF = k;
  vec3 h = hash31(aSeed.x * 917. + aPlace.x) - .5;
  float w = 1. - k;
  vec3 home = f0.p + rad * girth(aPlace.x);
  p = home + (p - home) * mix(.12, 1., k);
  p += (normalize(h + 1e-4) * (2.4 + 5. * aSeed.x) + vec3(sin(uTime * .3 + h.x * 9.), cos(uTime * .24 + h.y * 9.), 0.) * .5) * w * w;
  vP = p; vec4 mv = viewMatrix * vec4(p, 1.); vZ = -mv.z; gl_Position = projectionMatrix * mv;
  if (uForm <= 0.) gl_Position = vec4(2., 2., 2., 1.);
}`;
const SCALE_FRAG = /* glsl */ `
varying vec3 vN, vP; varying vec2 vUv; varying float vS, vZ, vF, vKind, vRnd, vWave, vBack;
${NOISE}${STUDIO}${SHADE}${GLASS}
void main(){
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN);
  if (dot(n, v) < 0.) n = normalize(n - 1.02 * dot(n, v) * v);
  float rim = smoothstep(.62, 1., max(abs(vUv.x), vUv.y * vUv.y));
  float ao = mix(.16, 1., smoothstep(.12, .72, vUv.y)) * mix(1., .78, abs(vUv.x));
  float keel = exp(-vUv.x * vUv.x * 90.) * (1. - vKind);
  vec3 tint = mix(vec3(.20, .235, .28), vec3(.66, .73, .80), clamp(rim * .85 + keel * .5, 0., 1.));
  tint *= .72 + .5 * vRnd;
  tint = mix(tint, vec3(.52, .60, .68), vKind * .6);
  float ground = mix(.62, 1., smoothstep(-.9, .3, n.y)); // the underside sits in shadow
  n = liquid(n, vP, .22);
  float ndv = clamp(dot(n, v), 0., 1.);
  vec3 c = metal(n, v, vP, ao * ground, tint, mix(.3, .2, rim) + .1 * vRnd);
  // each scale is a lens of glass set in a silver edge
  float clear = (.80 - .16 * vKind) * (1. - .85 * clamp(rim + keel * .6, 0., 1.)) * (.8 + .25 * vRnd);
  c = mix(c, glass(n, v, vP, mix(1., .3, ndv)) * mix(.22, 1., ao) * ground, clamp(clear, 0., 1.));
  c += ICE * vWave * (.14 + 1.3 * rim + .5 * keel) * ao;
  float run = pow(.5 + .5 * sin(vS * 1.5 - uTime * 3.2), 6.);
  c += ICE * vBack * uFocus.x * (.30 + 2.4 * run) * (.45 + rim + keel) * ao;
  c += pulseLight(vS) * (rim * .9 + keel * .5 + .10) * ao;
  c += ICE * (1. - vF) * (.25 + 1.2 * pow(1. - ndv, 2.));
  gl_FragColor = vec4(fog(c, vZ), 1.);
}`;

const FIN_VERT = /* glsl */ `
attribute vec4 aPlace; attribute vec2 aSeed;
varying vec3 vN, vP; varying vec2 vUv; varying float vS, vZ, vF;
${NOISE}${SPINE}
uniform float uTime;
void main(){
  vUv = uv; vS = aPlace.x;
  float s = aPlace.x + position.y * aPlace.z;
  Frame f = frameAt(s);
  float k = formed(aPlace.x, aSeed.x); vF = k;
  float wave = sin(uTime * 1.5 - s * 1.1 + aSeed.x * 2.) * .16 * uv.y * uv.y * aPlace.z;
  vec3 p = f.p + f.n * (girth(s) * .98 + position.z * aPlace.z * k) + f.b * (position.x * aPlace.w + wave);
  vN = normalize(f.b * sign(position.x + 1e-4) + f.n * .15);
  vP = p; vec4 mv = viewMatrix * vec4(p, 1.); vZ = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const FIN_FRAG = /* glsl */ `
varying vec3 vN, vP; varying vec2 vUv; varying float vS, vZ, vF;
${NOISE}${STUDIO}${SHADE}${GLASS}
void main(){
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN);
  if (dot(n, v) < 0.) n = -n;
  float edge = smoothstep(.55, 1., abs(vUv.x));
  float ray = .5 + .5 * sin(vUv.x * 14. + vUv.y * 3.);
  float ao = smoothstep(-.05, .5, vUv.y);
  vec3 c = metal(n, v, vP, ao, mix(vec3(.16, .22, .28), vec3(.62, .74, .84), edge), .28);
  c = mix(c, glass(n, v, vP, .35) * ao, .55 * (1. - edge));
  c += ICE * (.05 + .16 * ray) * vUv.y * uKey + pulseLight(vS) * (.35 + .8 * edge);
  c += ICE * uFocus.x * (.25 + 2.4 * pow(.5 + .5 * sin(vS * 1.5 - uTime * 3.2), 6.)) * (.3 + edge) * ao;
  gl_FragColor = vec4(fog(c, vZ), vF * mix(1., .55, vUv.y * (1. - edge)));
}`;

/* ───────── mane and tail: long blades that stream along the body ───────── */

const HAIR_VERT = /* glsl */ `
attribute vec4 aRoot; // s, angle, length, lift
attribute vec2 aSeed; // random, width
varying vec3 vN, vP; varying float vT, vX, vS, vZ, vF, vRnd;
${NOISE}${SPINE}
uniform float uTime;
vec3 strand(float t, out Frame f){
  float s = aRoot.x + t * aRoot.z;
  f = frameAt(s);
  float r = aSeed.x * 6.283;
  float w = uTime * 1.05 - t * 3.6 - aRoot.x * .8;
  float a = aRoot.y + (sin(w + r) * .22 + sin(w * .57 + r * 2.) * .16) * t + (aSeed.x - .5) * .7 * t * t;
  float base = max(girth(max(aRoot.x, 0.)) * .8, .04);
  float lift = base + aRoot.w * sin(min(t * 1.5, 1.) * 1.5708) * (1. - .25 * t) + cos(w * .9 + r) * .11 * t;
  return f.p + (cos(a) * f.n + sin(a) * f.b) * lift;
}
void main(){
  float t = position.y; Frame f, g;
  vec3 p = strand(t, f), q = strand(min(t + .03, 1.03), g);
  vec3 along = normalize(q - p), rad = normalize(p - f.p);
  vec3 side = normalize(cross(along, rad));
  float wid = aSeed.y * pow(max(sin(min(t * .82 + .2, 1.) * 3.1416), 0.), .8) * (1. - t * .35);
  float k = formed(max(aRoot.x, 0.) + t * 2., aSeed.x); vF = k;
  vec3 nor = normalize(cross(side, along));
  p += side * position.x * wid * k + nor * position.z * wid * k;
  vN = normalize(nor * (dot(nor, rad) < 0. ? -1. : 1.) * .8 + side * position.x * .9);
  vT = t; vX = position.x; vS = aRoot.x + t * aRoot.z; vRnd = aSeed.x;
  vP = p; vec4 mv = viewMatrix * vec4(p, 1.); vZ = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const HAIR_FRAG = /* glsl */ `
varying vec3 vN, vP; varying float vT, vX, vS, vZ, vF, vRnd;
${NOISE}${STUDIO}${SHADE}${GLASS}
void main(){
  if (vF < .02) discard;
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN);
  if (dot(n, v) < 0.) n = normalize(n - 1.02 * dot(n, v) * v);
  float ao = mix(.12, 1., smoothstep(0., .45, vT)) * mix(.55, 1., vRnd);
  vec3 tint = mix(vec3(.13, .16, .20), vec3(.46, .55, .63), smoothstep(.1, 1., vT));
  vec3 c = metal(n, v, vP, ao, tint, .32);
  c = mix(c, glass(n, v, vP, .3) * ao, .45 * smoothstep(.15, .9, vT));
  c += ICE * .10 * vT * vT * uKey + pulseLight(vS) * .45;
  gl_FragColor = vec4(fog(c, vZ), vF * smoothstep(1., .8, vT));
}`;

/* ───────── whiskers ───────── */

const WHISKER_VERT = /* glsl */ `
varying vec3 vN, vP; varying float vT, vZ;
uniform float uTime, uSide, uForm; uniform vec4 uFocus;
vec3 path(float t){
  float w = uTime * 1.1 - t * 4.2 + uSide;
  vec3 p = vec3(uSide * .235, .1, 1.42);
  p += vec3(uSide * (1.5 * t + .5 * t * t), .75 * t - 1.25 * t * t, .75 * sin(t * 2.6) - 3.1 * t * t);
  p += vec3(sin(w) * .32, cos(w * .8) * .42, sin(w * .6) * .22) * t * (1. + .5 * uFocus.w);
  p += vec3(uSide * .5, .35, .5) * t * uFocus.w; // reaching out
  return p;
}
void main(){
  float t = position.y;
  vec3 a = path(t), d = normalize(path(t + .01) - a);
  vec3 u = normalize(cross(d, vec3(.1, 1., .2))), w = cross(d, u);
  vec3 r = u * position.x + w * position.z;
  float grow = clamp(uForm * 1.8 - .8, 0., 1.);
  vec4 p = modelMatrix * vec4(a + r * mix(.045, .006, sqrt(t)) * step(t, grow), 1.);
  vP = p.xyz; vN = mat3(modelMatrix) * r; vT = t;
  vec4 mv = viewMatrix * p; vZ = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const WHISKER_FRAG = /* glsl */ `
varying vec3 vN, vP; varying float vT, vZ;
uniform float uSignal;
${NOISE}${STUDIO}${SHADE}${GLASS}
void main(){
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN);
  vec3 c = metal(n, v, vP, 1., vec3(.72, .8, .87), .25) + ICE * .12 * uKey;
  // signals travelling in from the tips
  float run = fract(vT * 1.4 + uTime * .42);
  c += ICE * max(uSignal, uFocus.w) * (smoothstep(.86, 1., run) * 3. + .35);
  gl_FragColor = vec4(fog(c, vZ), 1.);
}`;

/* ───────── assembly ───────── */

const CORE_VERT = /* glsl */ `
varying float vS, vZ; varying vec3 vN, vP;
${NOISE}${SPINE}
void main(){
  float s = position.y * BODY; Frame f = frameAt(s);
  vec3 r = cos(position.x) * f.n + sin(position.x) * f.b;
  vS = s; vN = r; vP = f.p + r * girth(s) * .93 * formed(s, .5);
  vec4 mv = viewMatrix * vec4(vP, 1.); vZ = -mv.z; gl_Position = projectionMatrix * mv;
}`;
const CORE_FRAG = /* glsl */ `
varying float vS, vZ; varying vec3 vN, vP;
${NOISE}${STUDIO}${SHADE}${GLASS}
void main(){
  vec3 c = studio(normalize(vN), .9) * .02 + pulseLight(vS) * .12;
  gl_FragColor = vec4(fog(c, vZ), 1.);
}`;

/** The dragon this site ships with: sculpted head and legs, everything else grown along the spine on the GPU. */
export class ProceduralDragon implements DragonActor {
  static async load({ shared, spine, light, onProgress }: DragonOptions) {
    const part = [0, 0], suffix = light ? "-light" : "";
    const [head, leg] = await Promise.all(["head", "leg"].map((n, i) =>
      loadSculpt(`/models/${n}${suffix}.bin`, (f) => { part[i] = f; onProgress?.(part[0] * 0.75 + part[1] * 0.25); })));
    return new ProceduralDragon(shared, spine, head, leg, light);
  }

  readonly root = new Group();
  readonly eye = { value: 1.5 };
  readonly signal = { value: 0 };
  private blink = { value: 0 };
  private gaze = { value: new Vector2() };
  private time = 0;
  private head: Mesh;
  private legs: { mesh: Mesh; s: number; side: number; swing: number }[] = [];
  private whiskers: Mesh[] = [];

  constructor(private shared: Shared, private spine: Spine, head: Sculpt, leg: Sculpt, private light: boolean) {
    this.head = new Mesh(sculptGeometry(head), this.material(SCULPT_VERT, SCULPT_FRAG, { uS: { value: 0 }, uEye: this.eye, uBlink: this.blink, uGaze: this.gaze }));
    this.add(this.head);

    const legGeo = sculptGeometry(leg);
    for (const [s, swing] of [[6.6, 0], [16.2, 0.5]]) for (const side of [1, -1]) {
      const mesh = new Mesh(legGeo, this.material(SCULPT_VERT, SCULPT_FRAG, { uS: { value: s }, uEye: this.eye, uBlink: this.blink, uGaze: this.gaze }));
      mesh.matrixAutoUpdate = false;
      this.legs.push({ mesh, s, side, swing });
      this.add(mesh);
    }
    this.buildCore(light);
    this.buildScales(light);
    this.buildFins(light);
    this.buildHair(light);
    this.buildWhiskers(light);
  }

  private add(m: Mesh) {
    m.frustumCulled = false; // the shaders move everything, so bounds are meaningless
    this.root.add(m);
  }

  private material(vertexShader: string, fragmentShader: string, own: Record<string, IUniform> = {}, double = false) {
    return new ShaderMaterial({
      vertexShader, fragmentShader, defines: { SPINE_N, ...(this.light ? {} : { DISPERSE: 1 }) },
      uniforms: { ...this.shared, ...own }, side: double ? DoubleSide : FrontSide,
    });
  }

  private buildCore(light: boolean) {
    const rows = light ? 110 : 190, cols = 12, pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      pos.push((i / cols) * Math.PI * 2, j / rows, 0);
      if (i < cols && j < rows) { const a = j * (cols + 1) + i; idx.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    this.add(new Mesh(g, this.material(CORE_VERT, CORE_FRAG, {}, true)));
  }

  private buildScales(light: boolean) {
    const rnd = seeded(811);
    // shield outline: narrow root, full shoulder, drawn-out point
    const width = (v: number) => Math.pow(Math.sin(Math.min(v * 0.9 + 0.16, 1) * Math.PI), 0.62) * (v > 0.55 ? 1 - Math.pow((v - 0.55) / 0.45, 1.9) * 0.55 : 1);
    const lift = (u: number, v: number) => 0.05 + 0.2 * v * (1 - v * 0.25) + 0.17 * (1 - u * u) * Math.sin(Math.PI * Math.min(v + 0.15, 1)) + 0.05 * Math.exp(-u * u * 40);
    const [cols, rows] = light ? [4, 4] : [6, 6];
    const g = blade(cols, rows, (u, v) => [u * width(v), v - 0.12 * u * u * v, lift(u, v)]);
    // slopes of the dome become the shading normal in the vertex stage
    const uv = g.getAttribute("uv"), slope = new Float32Array(uv.count * 3);
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), v = uv.getY(i), e = 0.04;
      slope[i * 3] = ((lift(u + e, v) - lift(u - e, v)) / (2 * e)) * 1.5;
      slope[i * 3 + 1] = (lift(u, v + e) - lift(u, v - e)) / (2 * e);
    }
    g.setAttribute("normal", new BufferAttribute(slope, 3));

    const place: number[] = [], seed: number[] = [];
    const girth = (s: number) => girthAt(s);
    let s = -0.5, row = 0;
    while (s < 27.4) {
      const r = girth(Math.max(s, 0));
      const size = (light ? 1.28 : 1) * (0.13 + 0.26 * r);
      const pitch = size * 0.52;
      const n = Math.max(5, Math.round((2 * Math.PI * r * 0.8) / (size * 0.74)));
      const w = ((2 * Math.PI * r * 0.8) / n) * 0.66;
      for (let i = 0; i < n; i++) {
        // the back 80 %: the belly keeps its own plates
        const a = ((i + (row % 2) * 0.5 + 0.25) / n - 0.5) * Math.PI * 2 * 0.8;
        place.push(s + (rnd() - 0.5) * pitch * 0.12, a, size * (0.95 + rnd() * 0.14), w); seed.push(rnd(), 0);
      }
      if (row % 2 === 0) { place.push(s, Math.PI, size * 1.55, r * 0.86); seed.push(rnd(), 1); }
      s += pitch; row++;
    }
    g.setAttribute("aPlace", new InstancedBufferAttribute(new Float32Array(place), 4));
    g.setAttribute("aSeed", new InstancedBufferAttribute(new Float32Array(seed), 2));
    this.add(new Mesh(g, this.material(SCALE_VERT, SCALE_FRAG, {}, true)));
  }

  private buildFins(light: boolean) {
    const rnd = seeded(29);
    // a flame: rises from the back and is swept towards the tail
    const g = blade(4, light ? 5 : 8, (u, v) => {
      const w = Math.pow(1 - v, 0.75) * 0.5;
      return [Math.sign(u) * Math.pow(1 - Math.abs(u), 0.5) * (1 - v) * 0.12, (u * w) + v * v * 0.95 + v * 0.12, Math.sin(v * 1.35) * 0.92];
    });
    const place: number[] = [], seed: number[] = [];
    for (let s = 1.3; s < 26.8; ) {
      const size = 0.24 + girthAt(s) * 1.02;
      place.push(s, 0, size * (0.88 + rnd() * 0.26), size * 0.6); seed.push(rnd(), 0);
      s += size * 0.42;
    }
    g.setAttribute("aPlace", new InstancedBufferAttribute(new Float32Array(place), 4));
    g.setAttribute("aSeed", new InstancedBufferAttribute(new Float32Array(seed), 2));
    const m = this.material(FIN_VERT, FIN_FRAG, {}, true);
    m.transparent = true;
    this.add(new Mesh(g, m));
  }

  private buildHair(light: boolean) {
    const rnd = seeded(77);
    const rows = light ? 12 : 22, pos: number[] = [], idx: number[] = [];
    // shallow "V" section: two faces that catch light separately
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      pos.push(-1, t, 0, 0, t, 0.42, 1, t, 0);
      if (j < rows) { const a = j * 3; for (const k of [0, 1]) idx.push(a + k, a + k + 1, a + k + 3, a + k + 1, a + k + 4, a + k + 3); }
    }
    const g = new InstancedBufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    const root: number[] = [], seed: number[] = [];
    const mane = light ? 110 : 210;
    for (let i = 0; i < mane; i++) {
      const q = i / mane, a = (rnd() * 2 - 1) * 2.35, top = 1 - Math.abs(a) / 2.35;
      const len = (1.3 + 2.3 * top * rnd() + 0.9 * rnd()) * (1 - 0.25 * q);
      root.push(-0.62 + q * 1.5, a, len, 0.3 + 0.5 * rnd() + 0.25 * top); seed.push(rnd(), 0.045 + rnd() * 0.06);
    }
    // crest running down the neck, elbows of the tail, and the tail plume
    const plume = light ? 46 : 80;
    for (let i = 0; i < plume; i++) {
      const q = rnd();
      root.push(24.6 + q * 2.6, rnd() * Math.PI * 2, 1.7 + rnd() * 2.1, 0.12 + rnd() * 0.5); seed.push(rnd(), 0.035 + rnd() * 0.05);
    }
    g.setAttribute("aRoot", new InstancedBufferAttribute(new Float32Array(root), 4));
    g.setAttribute("aSeed", new InstancedBufferAttribute(new Float32Array(seed), 2));
    const m = this.material(HAIR_VERT, HAIR_FRAG, {}, true);
    m.transparent = true;
    m.depthWrite = true;
    this.add(new Mesh(g, m));
  }

  private buildWhiskers(light: boolean) {
    const rows = light ? 30 : 64, cols = 6, pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const a = (i / cols) * Math.PI * 2;
      pos.push(Math.cos(a), j / rows, Math.sin(a));
      if (i < cols && j < rows) { const k = j * (cols + 1) + i; idx.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1); }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    for (const side of [1, -1]) {
      const m = new Mesh(g, this.material(WHISKER_VERT, WHISKER_FRAG, { uSide: { value: side }, uSignal: this.signal }, true));
      this.whiskers.push(m);
      this.add(m);
    }
  }

  update(dt: number, life: Life) {
    const time = (this.time += dt);
    this.blink.value = life.blink;
    this.gaze.value.set(life.gaze.x * 0.12, life.gaze.y * 0.09);
    const { headPosition: p, headQuaternion: q } = this.spine;
    // the sculpt's neck leaves at z = -1.2; that point sits on s = 0
    _m.compose(p, q, _one).multiply(_shift);
    for (const m of [this.head, ...this.whiskers]) { m.matrixAutoUpdate = false; m.matrix.copy(_m); m.matrixWorldNeedsUpdate = true; }

    for (const { mesh, s, side, swing } of this.legs) {
      this.spine.frame(s, _p, _d, _u);
      _b.crossVectors(_d, _u).multiplyScalar(side);
      const r = girthAt(s) * (1 + life.breath * (s < 10 ? 0.07 : 0));
      const stroke = Math.sin(time * 0.55 + swing * 6 + side) * 0.12;
      _p.addScaledVector(_b, r * 0.62).addScaledVector(_u, -r * 0.42);
      _f.copy(_d).negate();
      _m.makeBasis(_b, _u, _f).setPosition(_p);
      _q.setFromAxisAngle(_x, 0.25 + stroke);
      mesh.matrix.copy(_m).multiply(_r.makeRotationFromQuaternion(_q)).scale(_s.setScalar(s < 10 ? 1.16 : 1.02));
      mesh.matrixWorldNeedsUpdate = true;
    }
  }

  dispose() {
    this.root.traverse((o) => {
      if (o instanceof Mesh) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); }
    });
  }
}

const _m = new Matrix4(), _r = new Matrix4(), _shift = new Matrix4().makeTranslation(0, 0, 1.2);
const _p = new Vector3(), _d = new Vector3(), _u = new Vector3(), _b = new Vector3(), _f = new Vector3(), _s = new Vector3();
const _one = new Vector3(1, 1, 1), _x = new Vector3(1, 0, 0), _q = new Quaternion();
