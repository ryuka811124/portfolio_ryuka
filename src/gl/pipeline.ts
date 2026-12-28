import {
  BufferAttribute, BufferGeometry, Camera, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, Scene, ShaderMaterial,
  Vector2, Vector3, Vector4, RGBAFormat, RGBFormat, RGFormat, UnsignedInt101111Type, WebGLRenderTarget, type IUniform, type Object3D, type Texture, type WebGLRenderer,
} from "three";
import { CLEARED, IMPACTS } from "@/opening/config";
import { NOISE } from "./glsl";

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

/** Height field for the water that lies over the whole screen: red = height, green = previous height. */
const WATER = /* glsl */ `
varying vec2 vUv; uniform sampler2D uPrev; uniform vec2 uTexel; uniform vec4 uDrop; uniform float uAspect;
void main(){
  vec2 c = texture2D(uPrev, vUv).rg;
  float n = texture2D(uPrev, vUv + vec2(uTexel.x, 0.)).r + texture2D(uPrev, vUv - vec2(uTexel.x, 0.)).r
          + texture2D(uPrev, vUv + vec2(0., uTexel.y)).r + texture2D(uPrev, vUv - vec2(0., uTexel.y)).r;
  float h = c.r + (c.r - c.g) * .985 + (n * .25 - c.r) * .9;
  h *= .988;
  vec2 d = (vUv - uDrop.xy) * vec2(uAspect, 1.);
  h += uDrop.z * exp(-dot(d, d) / (uDrop.w * uDrop.w));
  gl_FragColor = vec4(clamp(h, -2., 2.), c.r, 0., 1.);
}`;
/**
 * The reveal: a ring grows from every impact on the lens, and neighbouring rings flow together.
 * front() is the distance inside the merged edge (negative = still dark); `out` points away from the impacts.
 */
const RINGS = /* glsl */ `
uniform float uImpact; uniform vec3 uHits[${IMPACTS.length}];
bool revealing(){ return uImpact < ${CLEARED.toFixed(2)}; }
float front(vec2 uv, float aspect, float time, out vec2 away){
  float sum = 0.; away = vec2(0.);
  for (int i = 0; i < ${IMPACTS.length}; i++){
    vec2 q = (uv - uHits[i].xy) * vec2(aspect, 1.);
    float d = length(q), t = uImpact - uHits[i].z;
    vec2 u = q / max(d, 1e-4);
    float edge = (vnoise(vec3(u * 1.7 + float(i) * 5., time * .7)) - .5) * .15 + (vnoise(vec3(u * 3.2 + float(i), time)) - .5) * .03;
    float grown = t < 0. ? -3. : t * .62 + t * t * .5;
    float w = exp(clamp(13. * (grown - d + edge * smoothstep(0., .3, grown)), -60., 60.));
    sum += w; away += u * w;
  }
  away /= max(sum, 1e-20);
  return log(max(sum, 1e-20)) / 13.;
}`;
const COPY = /* glsl */ `
varying vec2 vUv; uniform sampler2D uTex; uniform float uAspect, uTime;
${NOISE}${RINGS}
void main(){
  vec3 c = texture2D(uTex, vUv).rgb;
  if (revealing()) { vec2 away; c *= uImpact < 0. ? 0. : smoothstep(-.02, .05, front(vUv, uAspect, uTime, away)); }
  gl_FragColor = vec4(c, 1.);
}`;
/** Dual-filter blur: wide, smooth bloom for few samples. */
const DOWN = /* glsl */ `
varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uFirst;
vec3 s(vec2 o){ vec3 c = texture2D(uTex, vUv + o * uTexel).rgb; if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c = min(c, 12.) * smoothstep(.55, 1.6, l); } return c; }
void main(){ gl_FragColor = vec4((s(vec2(0.)) * 4. + s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) / 8., 1.); }`;
const UP = /* glsl */ `
varying vec2 vUv; uniform sampler2D uTex, uAdd; uniform vec2 uTexel;
vec3 s(vec2 o){ return texture2D(uTex, vUv + o * uTexel).rgb; }
void main(){
  vec3 c = s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., 2.)) + s(vec2(0., -2.)) + 2. * (s(vec2(-1., 1.)) + s(vec2(1., 1.)) + s(vec2(1., -1.)) + s(vec2(-1., -1.)));
  gl_FragColor = vec4(c / 12. * .85 + texture2D(uAdd, vUv).rgb, 1.);
}`;
const FINAL = /* glsl */ `
varying vec2 vUv; uniform sampler2D uTex, uBloom, uWater; uniform vec2 uWaterTexel; uniform float uAspect, uTime, uSeed;
${NOISE}${RINGS}
vec3 film(vec3 x){ x *= 1.12; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){
  vec2 uv = vUv, asp = vec2(uAspect, 1.);
  vec2 g = vec2(texture2D(uWater, uv + vec2(uWaterTexel.x, 0.)).r - texture2D(uWater, uv - vec2(uWaterTexel.x, 0.)).r,
                texture2D(uWater, uv + vec2(0., uWaterTexel.y)).r - texture2D(uWater, uv - vec2(0., uWaterTexel.y)).r);
  vec2 q = (uv - .5) * asp; float r = length(q);
  // the opening rings bend what they uncover
  float crest = 0., rim = 0.; vec2 away = vec2(0.);
  if (revealing() && uImpact > 0.) {
    float f = front(uv, uAspect, uTime, away);
    float calm = smoothstep(${CLEARED.toFixed(2)}, ${(CLEARED - 0.5).toFixed(2)}, uImpact);
    crest = (exp(-pow(f * (f < 0. ? 17. : 7.), 2.)) - .4 * exp(-pow((f - .17) * 10., 2.)) + .16 * exp(-pow((f - .32) * 11., 2.))) * calm;
    // an edge of water, not a glow: bright only where it faces the key light
    float facing = pow(max(dot(away, normalize(vec2(-.5, .8))), 0.), 1.5) + .35 * pow(max(dot(away, normalize(vec2(.9, -.3))), 0.), 3.);
    rim = (exp(-pow((f - .012) * 160., 2.)) + .22 * exp(-pow((f - .16) * 60., 2.))) * (.05 + facing) * calm;
  }
  vec2 off = -g * .055 + away / asp * crest * .085 * min(uAspect, 1.);
  uv = 1. - abs(1. - abs(uv + off)); // mirrored at the frame, so the edge never smears
  vec3 c;
  vec2 ca = (uv - .5) * dot(q, q) * .0035 + off * .03;
  c.r = texture2D(uTex, uv - ca).r; c.g = texture2D(uTex, uv).g; c.b = texture2D(uTex, uv + ca).b;
  c += texture2D(uBloom, uv).rgb * .20;
  float lit = uImpact < 0. ? .15 : mix(.4, 1., smoothstep(.8, ${CLEARED.toFixed(2)}, uImpact));
  float spec = max(dot(normalize(vec3(-g * 7., 1.)), normalize(vec3(-.45, .75, .5))) - .49, 0.);
  c += vec3(.55, .8, 1.) * spec * smoothstep(.004, .05, length(g)) * .5 * lit;
  c += vec3(.5, .8, 1.) * rim * .8;
  c *= 1. - .38 * smoothstep(.35, 1.05, r);
  c = film(c);
  c = pow(c, vec3(1. / 2.2));
  c += (hash13(vec3(gl_FragCoord.xy, uSeed)) - .5) * .022;
  gl_FragColor = vec4(c, 1.);
}`;

/** The water has gone flat this many steps after the last touch (it loses 1.2 % a step). */
const RIPPLE_STEPS = 600;

/** Scene → droplets → bloom → screen, with a small water simulation bending the result. */
export class Pipeline {
  readonly scene: WebGLRenderTarget;
  /** What stands behind the dragon, small and with mip levels: the glass bends this. */
  readonly behind: WebGLRenderTarget;
  /** Seconds since the first impact of the opening; the screen is dark below 0 and clear from CLEARED. */
  readonly impact = { value: -99 };
  readonly hits = { value: IMPACTS.map((p) => new Vector3(...p)) };
  private mixed: WebGLRenderTarget;
  private levels: WebGLRenderTarget[] = [];
  private ups: WebGLRenderTarget[] = [];
  private water: [WebGLRenderTarget, WebGLRenderTarget];
  private quad = new Mesh(new BufferGeometry(), new ShaderMaterial());
  private stage = new Scene();
  private cam = new Camera();
  private m: Record<"water" | "copy" | "down" | "up" | "final", ShaderMaterial>;
  private drops: Vector4[] = [];
  private aspect = { value: 1 };
  private rippling = 0;

  constructor(private renderer: WebGLRenderer, time: IUniform, samples: number, levels: number) {
    // 11 + 11 + 10 bit floats: the same range as half floats at half the memory. Nothing here needs alpha.
    const color = renderer.extensions.has("EXT_color_buffer_float") ? { format: RGBFormat, type: UnsignedInt101111Type } : { type: HalfFloatType };
    const rt = (o = {}) => new WebGLRenderTarget(1, 1, { ...color, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, ...o });
    this.scene = rt({ depthBuffer: true, resolveDepthBuffer: false, samples, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }); // small droplets read small copies
    this.behind = rt({ generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
    this.mixed = rt();
    for (let i = 0; i < levels; i++) { this.levels.push(rt()); this.ups.push(rt()); }
    const height = { type: HalfFloatType, format: renderer.extensions.has("EXT_color_buffer_float") ? RGFormat : RGBAFormat };
    this.water = [rt(height), rt(height)];
    this.water.forEach((w) => { w.setSize(256, 144); });
    const mat = (fragmentShader: string, uniforms: Record<string, IUniform>) =>
      new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
    const rings = { uAspect: this.aspect, uTime: time, uImpact: this.impact, uHits: this.hits };
    this.m = {
      water: mat(WATER, { uPrev: { value: null }, uTexel: { value: new Vector2(1 / 256, 1 / 144) }, uDrop: { value: new Vector4() }, uAspect: this.aspect }),
      copy: mat(COPY, { uTex: { value: this.scene.texture }, ...rings }),
      down: mat(DOWN, { uTex: { value: null }, uTexel: { value: new Vector2() }, uFirst: { value: 0 } }),
      up: mat(UP, { uTex: { value: null }, uAdd: { value: null }, uTexel: { value: new Vector2() } }),
      final: mat(FINAL, {
        uTex: { value: this.mixed.texture }, uBloom: { value: null }, uWater: { value: null }, uWaterTexel: { value: new Vector2(1 / 256, 1 / 144) },
        ...rings, uSeed: { value: 0 },
      }),
    };
    this.quad.geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);
  }

  /** Touches the water at uv (0..1, origin bottom left). */
  touch(x: number, y: number, strength: number, radius = 0.03) {
    this.rippling = RIPPLE_STEPS;
    if (this.drops.length < 6) this.drops.push(new Vector4(x, y, strength, radius));
  }

  setSize(w: number, h: number) {
    this.aspect.value = w / h;
    this.scene.setSize(w, h); this.mixed.setSize(w, h);
    this.behind.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.levels.forEach((l, i) => {
      const s = 2 ** (i + 1), lw = Math.max(2, Math.round(w / s)), lh = Math.max(2, Math.round(h / s));
      l.setSize(lw, lh); this.ups[i].setSize(lw, lh);
    });
  }

  private pass(m: ShaderMaterial, to: WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.stage, this.cam);
  }

  stepWater(steps: number) {
    const u = this.m.water.uniforms;
    for (let i = 0; i < steps && this.rippling > 0; i++) {
      this.rippling--;
      const d = this.drops.shift();
      if (d) u.uDrop.value.copy(d); else u.uDrop.value.set(0, 0, 0, 1);
      u.uPrev.value = this.water[0].texture;
      this.pass(this.m.water, this.water[1]);
      this.water.reverse();
    }
  }

  render(scene: Scene, over: Scene, camera: Camera, dragon: Object3D, haze: IUniform<number>) {
    const r = this.renderer;
    dragon.visible = false;
    const calm = haze.value;
    haze.value = calm * 3.5; // the shafts of light are stronger inside the glass than around it
    r.setRenderTarget(this.behind); r.clear(); r.render(scene, camera);
    dragon.visible = true;
    haze.value = calm;
    r.setRenderTarget(this.scene); r.clear(); r.render(scene, camera);
    this.pass(this.m.copy, this.mixed);
    r.setRenderTarget(this.mixed); r.render(over, camera);

    let bloom: Texture | null = null;
    let src = this.mixed;
    this.levels.forEach((l, i) => {
      const u = this.m.down.uniforms;
      u.uTex.value = src.texture; u.uTexel.value.set(1 / src.width, 1 / src.height); u.uFirst.value = i ? 0 : 1;
      this.pass(this.m.down, l); src = l;
    });
    for (let i = this.levels.length - 2; i >= 0; i--) {
      const u = this.m.up.uniforms;
      u.uTex.value = src.texture; u.uAdd.value = this.levels[i].texture; u.uTexel.value.set(0.5 / src.width, 0.5 / src.height);
      this.pass(this.m.up, this.ups[i]); src = this.ups[i];
    }
    bloom = src.texture;
    const f = this.m.final.uniforms;
    f.uBloom.value = bloom; f.uWater.value = this.water[0].texture; f.uSeed.value = (f.uSeed.value + 1.37) % 61;
    this.pass(this.m.final, null);
  }

  dispose() {
    [this.scene, this.behind, this.mixed, ...this.levels, ...this.ups, ...this.water].forEach((t) => t.dispose());
    Object.values(this.m).forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}
