import {
  BufferAttribute, BufferGeometry, Color, MathUtils, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Vector3, WebGLRenderer,
  LinearSRGBColorSpace, NoToneMapping,
} from "three";
import { Dragon, type Shared } from "./dragon";
import { Droplets } from "./droplets";
import { NOISE, STUDIO } from "./glsl";
import { Pipeline } from "./pipeline";
import { TALL, WIDE, type Shot, type ShotName } from "./poses";
import { loadSculpt } from "./sculpt";
import { Spine } from "./spine";
import { Wordmark } from "./wordmark";

const BACKDROP = /* glsl */ `
varying vec2 vUv; uniform float uHaze, uAspect;
${NOISE}${STUDIO}
void main(){
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  vec3 c = mix(vec3(.0011, .0015, .0021), vec3(.0028, .0039, .0053), vUv.y);
  float fall = exp(-dot(p * vec2(.75, 1.25) - vec2(.08, .1), p * vec2(.75, 1.25) - vec2(.08, .1)) * 3.2);
  float drift = .55 + .9 * vnoise(vec3(p * 1.7 + vec2(uTime * .02, 0.), uTime * .05));
  c += vec3(.0125, .0185, .0245) * fall * drift * uHaze;
  // shafts falling from the surface far above
  float x = p.x + p.y * .28;
  float shaft = vnoise(vec3(x * 5.5, uTime * .11, 2.)) * vnoise(vec3(x * 13., uTime * .16, 7.));
  c += vec3(.026, .038, .049) * shaft * smoothstep(-.35, .6, p.y) * uHaze;
  gl_FragColor = vec4(c, 1.);
}`;

export interface StageOptions {
  canvas: HTMLCanvasElement;
  fontFamily: string;
  /** Calm mode: no undulation, no drift. */
  still: boolean;
  onProgress?: (fraction: number) => void;
}

const damp = (a: number, b: number, k: number, dt: number) => MathUtils.lerp(b, a, Math.exp(-k * dt));
const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * t * (t * (6 * t - 15) + 10));

/** Owns the canvas, the camera and the clock. The page tells it which shot it is between; it does the rest. */
export class Stage {
  private renderer: WebGLRenderer;
  private pipeline: Pipeline;
  private camera = new PerspectiveCamera(30, 1, 0.1, 80);
  private scene = new Scene();
  private over = new Scene();
  private spine: Spine;
  private dragon!: Dragon;
  private droplets: Droplets;
  private wordmark: Wordmark;
  private haze = { value: 1 };
  private aspect = { value: 1 };
  private shared: Shared;
  private light: boolean;

  private from: ShotName = "hero";
  private to: ShotName = "hero";
  private mix = 0;
  private now: Omit<Shot, "pose">;
  private pointer = { x: 0, y: 0, tx: 0, ty: 0, seen: false };
  private opening = -1;
  private pulse = -1;
  private raf = 0;
  private last = 0;
  private waterDebt = 0;
  private scale = 1;
  private samples: number[] = [];
  private paused = false;
  private lastScroll = 0;
  /** In calm mode a frame is drawn only when something has changed. */
  private dirty = true;

  constructor(private o: StageOptions) {
    const renderer = (this.renderer = new WebGLRenderer({ canvas: o.canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }));
    renderer.outputColorSpace = LinearSRGBColorSpace; // the pipeline writes display values itself
    renderer.toneMapping = NoToneMapping;
    renderer.autoClear = false;
    renderer.setClearColor(new Color(0), 1);

    const coarse = matchMedia("(pointer: coarse)").matches || innerWidth < 768;
    this.light = coarse || (navigator.hardwareConcurrency ?? 8) <= 4;

    this.spine = new Spine(this.shots().hero.pose);
    this.shared = {
      uTime: { value: 0 }, uKey: { value: 1 }, uPulse: { value: new Vector3(-9, 0, 0) }, uFog: { value: 17.5 },
      uForm: { value: 0 }, uSpine: { value: this.spine.texture },
    };
    this.pipeline = new Pipeline(renderer, this.shared.uTime, this.light ? 2 : 4, this.light ? 4 : 5);
    this.droplets = new Droplets(this.shared, this.pipeline.scene.texture, this.light ? 60 : 130);
    this.over.add(this.droplets.mesh);
    this.wordmark = new Wordmark(this.shared, o.fontFamily);
    this.scene.add(this.wordmark.mesh);

    const back = new Mesh(new BufferGeometry(), new ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }",
      fragmentShader: BACKDROP, uniforms: { ...this.shared, uHaze: this.haze, uAspect: this.aspect }, depthTest: false, depthWrite: false,
    }));
    back.geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    back.frustumCulled = false; back.renderOrder = -10;
    this.scene.add(back);

    const { pose: _pose, ...rest } = this.shots().hero;
    this.now = { ...rest, camera: [...rest.camera], target: [...rest.target], shift: [...rest.shift] };
    if (o.still) this.spine.sway = 0;
  }

  /** Loads the sculpts, builds the dragon and compiles every shader before the first visible frame. */
  async load() {
    const suffix = this.light ? "-light" : "";
    const part = [0, 0], report = () => this.o.onProgress?.((part[0] * 0.75 + part[1] * 0.25) * 0.8);
    const [head, leg] = await Promise.all(["head", "leg"].map((n, i) =>
      loadSculpt(`/models/${n}${suffix}.bin`, (f) => { part[i] = f; report(); })));
    this.dragon = new Dragon(this.shared, this.spine, head, leg, this.light);
    this.scene.add(this.dragon.group);
    this.resize();
    await this.renderer.compileAsync(this.scene, this.camera);
    this.o.onProgress?.(0.92);
    this.frame(0);
    this.o.onProgress?.(1);
  }

  private shots() {
    return innerWidth / innerHeight < 0.95 ? TALL : WIDE;
  }

  /** Between two shots; t runs 0..1. */
  setShot(from: ShotName, to: ShotName = from, t = 0) {
    if (from !== this.from || to !== this.to || t !== this.mix) this.dirty = true;
    this.from = from; this.to = to; this.mix = t;
  }

  /** Breaks the opening drop: the wave clears the screen and the scales gather into the dragon. */
  open(instant = false) {
    if (instant || this.o.still) {
      this.opening = 99;
      this.shared.uForm.value = 1; this.pipeline.reveal.value = 1; this.wordmark.rise.value = 1; this.droplets.uniforms.uBurst.value = 1;
      this.settle();
    } else {
      this.opening = 0;
      this.pipeline.touch(0.5, 0.5, 0.55, 0.06);
    }
  }

  /** Jumps straight to the current shot. */
  settle() {
    this.applyShot(1e3);
    this.spine.snap();
    this.dirty = true;
  }

  setStill(still: boolean) {
    this.o.still = still;
    this.dirty = true;
    this.pulse = -1;
    if (still && this.opening >= 0 && this.opening < 6) this.open(true);
  }

  /** Sends a pulse of light from the eye to the tail. */
  wake(x?: number, y?: number) {
    if (this.o.still) return;
    this.pulse = 0;
    if (x !== undefined && y !== undefined) this.pipeline.touch(x / innerWidth, 1 - y / innerHeight, 0.9, 0.035);
  }

  move(x: number, y: number) {
    const p = this.pointer, nx = (x / innerWidth) * 2 - 1, ny = -((y / innerHeight) * 2 - 1);
    const speed = Math.hypot(nx - p.tx, ny - p.ty);
    if (p.seen && !this.o.still) this.pipeline.touch(x / innerWidth, 1 - y / innerHeight, Math.min(0.16, speed * 1.1), 0.018);
    p.tx = nx; p.ty = ny; p.seen = true;
  }

  resize() {
    this.dirty = true;
    const w = innerWidth, h = Math.max(innerHeight, 1);
    const cap = this.light ? 1.5 : 1.75;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, cap) * this.scale);
    this.renderer.setSize(w, h, false);
    this.pipeline.setSize(this.o.canvas.width, this.o.canvas.height);
    this.aspect.value = w / h;
    this.camera.aspect = w / h;
    this.droplets.uniforms.uAspect.value.set(h / w, 1);
    const tall = w / h < 0.95;
    // the letters span the view at their own depth
    const hero = this.shots().hero;
    const viewH = 2 * Math.tan(MathUtils.degToRad(hero.fov / 2)) * hero.camera[2];
    const width = Math.min(viewH * (w / h) * (tall ? 0.96 : 0.9), tall ? 9 : 14.2);
    this.wordmark.mesh.scale.setScalar(width / Wordmark.RATIO);
    this.wordmark.mesh.position.set(0, tall ? 0.35 : 0.45, 0);
  }

  start() {
    cancelAnimationFrame(this.raf);
    this.paused = false;
    this.last = performance.now();
    const loop = (t: number) => {
      if (this.paused) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min((t - this.last) / 1000, 0.1);
      this.last = t;
      if (this.o.still && !this.dirty) return;
      this.dirty = false;
      this.frame(dt);
      this.tune(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.paused = true;
    cancelAnimationFrame(this.raf);
  }

  /** Trades resolution for speed until frames fit. */
  private tune(dt: number) {
    if (this.opening < 4) return;
    this.samples.push(dt);
    if (this.samples.length < 45) return;
    const ms = this.samples.sort((a, b) => a - b)[22] * 1000;
    this.samples = [];
    if (ms > 24 && this.scale > 0.5) { this.scale = Math.max(0.5, this.scale * (ms > 45 ? 0.65 : 0.82)); this.resize(); }
  }

  private applyShot(dt: number) {
    const S = this.shots(), a = S[this.from], b = S[this.to], t = ease(this.mix), n = this.now;
    this.spine.setTarget(a.pose, b.pose, t);
    const k = this.o.still ? 1e3 : 3.6;
    const to = (x: number, y: number, z: number, rate = k) => damp(x, MathUtils.lerp(y, z, t), rate, dt);
    for (const i of [0, 1, 2]) {
      n.camera[i] = to(n.camera[i], a.camera[i], b.camera[i]);
      n.target[i] = to(n.target[i], a.target[i], b.target[i]);
    }
    for (const i of [0, 1]) n.shift[i] = to(n.shift[i], a.shift[i], b.shift[i]);
    for (const key of ["fov", "key", "haze", "look", "eye", "signal", "wordmark", "droplets"] as const) n[key] = to(n[key], a[key], b[key]);
  }

  /** Advances by dt seconds and draws. Public so tests can step it. */
  frame(dt: number) {
    const still = this.o.still, t = (this.shared.uTime.value += still ? 0 : dt), n = this.now, p = this.pointer;
    this.applyShot(dt);

    if (this.opening >= 0 && this.opening < 6) {
      const s = (this.opening += dt);
      this.pipeline.reveal.value = ease(MathUtils.clamp(s / 2.1, 0, 1));
      this.droplets.uniforms.uBurst.value = 1 - Math.pow(1 - MathUtils.clamp(s / 2.4, 0, 1), 4);
      this.shared.uForm.value = MathUtils.clamp((s - 0.35) / 3.6, 0, 1);
      this.wordmark.rise.value = ease(MathUtils.clamp((s - 1.5) / 2.4, 0, 1));
      if (s > 3.5 && this.pulse < 0 && s < 3.5 + dt * 1.5) this.pulse = 0;
    }
    const pulse = this.shared.uPulse.value as Vector3;
    if (this.pulse >= 0) {
      this.pulse += dt;
      pulse.set(-1.5 + this.pulse * 13, 2.2 * Math.max(0, 1 - this.pulse / 2.7), 0);
      if (this.pulse > 2.7) this.pulse = -1;
    } else pulse.set(-9, 0, 0);

    const follow = still ? 0 : n.look;
    p.x = damp(p.x, p.tx, 2.6, dt); p.y = damp(p.y, p.ty, 2.6, dt);
    this.spine.look.x = p.x * 0.42 * follow;
    this.spine.look.y = -p.y * 0.26 * follow;
    this.spine.sway = still ? 0 : 1;
    if (still) this.spine.snap(); // before the update, so the frame shows the new pose
    this.spine.update(dt);
    this.dragon.update(t);
    this.dragon.eye.value = n.eye * (1 + 0.8 * (this.pulse >= 0 ? Math.max(0, 1 - this.pulse) : 0));
    this.dragon.signal.value = still ? n.signal * 0.6 : n.signal;
    this.shared.uKey.value = n.key;
    this.haze.value = n.haze;
    this.droplets.uniforms.uAmount.value = n.droplets;
    this.wordmark.show.value = n.wordmark;
    this.wordmark.mesh.visible = n.wordmark > 0.01;

    const c = this.camera;
    c.position.set(n.camera[0] + (still ? 0 : p.x * 0.35), n.camera[1] + (still ? 0 : p.y * 0.2), n.camera[2]);
    c.lookAt(n.target[0], n.target[1], n.target[2]);
    this.shared.uFog.value = Math.hypot(n.camera[0] - n.target[0], n.camera[1] - n.target[1], n.camera[2] - n.target[2]) + 1.5;
    c.fov = n.fov;
    c.updateProjectionMatrix();
    c.projectionMatrix.elements[8] -= n.shift[0];
    c.projectionMatrix.elements[9] -= n.shift[1];
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    c.updateMatrixWorld();
    _v.set(p.tx, p.ty, 0.5).unproject(c).sub(c.position).normalize();
    const reach = p.seen ? (2.5 - c.position.z) / (_v.z || -1) : 0;
    if (reach > 0) (this.droplets.uniforms.uPointer.value as Vector3).copy(c.position).addScaledVector(_v, reach);

    const y = typeof scrollY === "number" ? scrollY : 0;
    if (!still) this.droplets.uniforms.uDrift.value += MathUtils.clamp(y - this.lastScroll, -200, 200) * 0.0012;
    this.lastScroll = y;

    this.waterDebt = Math.min(this.waterDebt + dt * 60, 3);
    const steps = Math.floor(this.waterDebt);
    this.waterDebt -= steps;
    this.pipeline.stepWater(steps);
    this.pipeline.render(this.scene, this.over, c);
  }

  dispose() {
    this.stop();
    this.dragon?.dispose();
    this.pipeline.dispose();
    this.renderer.dispose();
  }
}

const _v = new Vector3();
