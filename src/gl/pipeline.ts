import {
  BufferAttribute, BufferGeometry, Camera, HalfFloatType, LinearFilter, Mesh, NoBlending, Scene, ShaderMaterial,
  Vector2, Vector4, WebGLRenderTarget, type IUniform, type Texture, type WebGLRenderer,
} from "three";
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
const COPY = /* glsl */ `varying vec2 vUv; uniform sampler2D uTex; void main(){ gl_FragColor = vec4(texture2D(uTex, vUv).rgb, 1.); }`;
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
varying vec2 vUv; uniform sampler2D uTex, uBloom, uWater; uniform vec2 uWaterTexel; uniform float uAspect, uTime, uReveal, uSeed;
${NOISE}
vec3 film(vec3 x){ x *= 1.12; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){
  vec2 uv = vUv, asp = vec2(uAspect, 1.);
  vec2 g = vec2(texture2D(uWater, uv + vec2(uWaterTexel.x, 0.)).r - texture2D(uWater, uv - vec2(uWaterTexel.x, 0.)).r,
                texture2D(uWater, uv + vec2(0., uWaterTexel.y)).r - texture2D(uWater, uv - vec2(0., uWaterTexel.y)).r);
  // the opening wave: a ring of water that clears the dark as it grows
  vec2 q = (uv - .5) * asp; float r = length(q), a = atan(q.y, q.x);
  float wob = (vnoise(vec3(cos(a) * 1.6, sin(a) * 1.6, uTime * .6)) - .5) * .22 + (vnoise(vec3(cos(a) * 5., sin(a) * 5., uTime)) - .5) * .05;
  float front = uReveal * 1.5 - r + wob * smoothstep(0., .4, uReveal);
  float crest = exp(-pow(front * 9., 2.)) * step(uReveal, .999);
  vec2 off = -g * .055 + normalize(q + 1e-4) / asp * crest * .11;
  vec3 c;
  vec2 ca = (uv - .5) * dot(q, q) * .0035 + off * .06;
  c.r = texture2D(uTex, uv + off - ca).r; c.g = texture2D(uTex, uv + off).g; c.b = texture2D(uTex, uv + off + ca).b;
  c += texture2D(uBloom, uv + off).rgb * .20;
  float spec = max(dot(normalize(vec3(-g * 7., 1.)), normalize(vec3(-.45, .75, .5))) - .49, 0.);
  c += vec3(.55, .8, 1.) * spec * smoothstep(.004, .05, length(g)) * .5;
  float open = smoothstep(-.02, .05, front);
  c = c * mix(open, 1., step(.999, uReveal)) + vec3(.45, .78, 1.) * crest * (.10 + .5 * pow(vnoise(vec3(q * 9., uTime * 2.)), 3.));
  c *= 1. - .38 * smoothstep(.35, 1.05, r);
  c = film(c);
  c = pow(c, vec3(1. / 2.2));
  c += (hash13(vec3(gl_FragCoord.xy, uSeed)) - .5) * .022;
  gl_FragColor = vec4(c, 1.);
}`;

/** Scene → droplets → bloom → screen, with a small water simulation bending the result. */
export class Pipeline {
  readonly scene: WebGLRenderTarget;
  readonly reveal = { value: 0 };
  bloom = true;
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

  constructor(private renderer: WebGLRenderer, time: IUniform, samples: number, levels: number) {
    const rt = (o = {}) => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, ...o });
    this.scene = rt({ depthBuffer: true, samples });
    this.mixed = rt();
    for (let i = 0; i < levels; i++) { this.levels.push(rt()); this.ups.push(rt()); }
    this.water = [rt(), rt()];
    this.water.forEach((w) => { w.setSize(256, 144); });
    const mat = (fragmentShader: string, uniforms: Record<string, IUniform>) =>
      new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
    this.m = {
      water: mat(WATER, { uPrev: { value: null }, uTexel: { value: new Vector2(1 / 256, 1 / 144) }, uDrop: { value: new Vector4() }, uAspect: this.aspect }),
      copy: mat(COPY, { uTex: { value: this.scene.texture } }),
      down: mat(DOWN, { uTex: { value: null }, uTexel: { value: new Vector2() }, uFirst: { value: 0 } }),
      up: mat(UP, { uTex: { value: null }, uAdd: { value: null }, uTexel: { value: new Vector2() } }),
      final: mat(FINAL, {
        uTex: { value: this.mixed.texture }, uBloom: { value: null }, uWater: { value: null }, uWaterTexel: { value: new Vector2(1 / 256, 1 / 144) },
        uAspect: this.aspect, uTime: time, uReveal: this.reveal, uSeed: { value: 0 },
      }),
    };
    this.quad.geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);
  }

  /** Touches the water at uv (0..1, origin bottom left). */
  touch(x: number, y: number, strength: number, radius = 0.03) {
    if (this.drops.length < 6) this.drops.push(new Vector4(x, y, strength, radius));
  }

  setSize(w: number, h: number) {
    this.aspect.value = w / h;
    this.scene.setSize(w, h); this.mixed.setSize(w, h);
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
    for (let i = 0; i < steps; i++) {
      const d = this.drops.shift();
      if (d) u.uDrop.value.copy(d); else u.uDrop.value.set(0, 0, 0, 1);
      u.uPrev.value = this.water[0].texture;
      this.pass(this.m.water, this.water[1]);
      this.water.reverse();
    }
  }

  render(scene: Scene, over: Scene, camera: Camera) {
    const r = this.renderer;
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
    [this.scene, this.mixed, ...this.levels, ...this.ups, ...this.water].forEach((t) => t.dispose());
    Object.values(this.m).forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}
