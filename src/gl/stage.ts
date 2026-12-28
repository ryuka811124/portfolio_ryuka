import {
  BufferAttribute, BufferGeometry, Color, MathUtils, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer,
  LinearSRGBColorSpace, NoToneMapping,
} from "three";
import { Life, Spine, loadDragon, type DragonActor, type Shared, type Topic } from "@/dragon";
import { Droplets } from "./droplets";
import { DROPS } from "@/opening/config";
import type { Asset } from "@/opening/progress";
import type { Cues } from "@/opening/timelines";
import { NOISE, STUDIO } from "./glsl";
import { OpeningDrops } from "./openingDrops";
import { Pipeline } from "./pipeline";
import { TALL, WIDE, type Shot, type ShotName } from "./poses";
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
  /** Build the droplets of the full opening. */
  droplets: boolean;
  /** Simpler geometry and shaders for small devices. */
  light: boolean;
  onProgress?: (part: Asset, fraction: number) => void;
  /** Even the lowest resolution does not run. The page then shows the still image. */
  onTooSlow?: () => void;
}

/** Most pixels drawn, whatever the screen: 2560 × 1440 on large machines. Memory and fill cost grow with this number. */
const BUDGET = { full: 3.7e6, light: 1.3e6 };
/** Frames closer together than this are skipped: 120 Hz screens draw every second one, 60 to 90 Hz every one. */
const MIN_INTERVAL = 9.5;
const FLOOR = 0.5;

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
  private dragon!: DragonActor;
  private life = new Life();
  private droplets: Droplets;
  private openingDrops: OpeningDrops | null = null;
  /** What the opening timelines animate. */
  readonly cues: Cues;
  private wordmark: Wordmark;
  private haze = { value: 1 };
  private aspect = { value: 1 };
  private shared: Shared;
  private light: boolean;

  private from: ShotName = "hero";
  private to: ShotName = "hero";
  private mix = 0;
  private now: Omit<Shot, "pose">;
  private pointer = { x: 0, y: 0, tx: 0, ty: 0, seen: false, idle: Infinity };
  private opened = false;
  private pulse = -1;
  private raf = 0;
  private last = 0;
  private waterDebt = 0;
  private scale = 1;
  private samples: number[] = [];
  private sampled = 0;
  private good = 0;
  private retries = 2;
  private strikes = 0;
  private paused = true;
  private holds = new Set<string>();
  private lastScroll = 0;
  private changed = true;
  private width = 1;
  private height = 1;
  private ratio = 0;

  constructor(private o: StageOptions) {
    const renderer = (this.renderer = new WebGLRenderer({ canvas: o.canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }));
    renderer.outputColorSpace = LinearSRGBColorSpace; // the pipeline writes display values itself
    renderer.toneMapping = NoToneMapping;
    renderer.autoClear = false;
    renderer.setClearColor(new Color(0), 1);

    this.light = o.light;
    this.measure();

    this.spine = new Spine(this.shots().hero.pose);
    this.shared = {
      uTime: { value: 0 }, uKey: { value: 1 }, uPulse: { value: new Vector3(-9, 0, 0) }, uFog: { value: 17.5 },
      uForm: { value: 0 }, uSpine: { value: this.spine.texture }, uBreath: { value: 0 }, uFocus: { value: this.life.focus },
      uBehind: { value: null }, uPx: { value: new Vector2(1, 1) },
    };
    this.pipeline = new Pipeline(renderer, this.shared.uTime, this.light ? 2 : 4, this.light ? 4 : 5);
    this.shared.uBehind.value = this.pipeline.behind.texture;
    this.droplets = new Droplets(this.shared, this.pipeline.scene.texture, this.light ? 60 : 130);
    this.over.add(this.droplets.mesh);
    const { impact, hits } = this.pipeline;
    if (o.droplets) {
      this.openingDrops = new OpeningDrops(this.shared, this.pipeline.scene.texture, impact, hits, this.light ? DROPS.light : DROPS.full, !this.light);
      this.over.add(this.openingDrops.mesh);
    }
    this.wordmark = new Wordmark(this.shared, o.fontFamily, this.light);
    this.scene.add(this.wordmark.mesh);
    const d = this.openingDrops;
    this.cues = {
      emerge: d?.emerge ?? { value: 0 }, scatter: d?.scatter ?? { value: 0 }, fade: d?.fade ?? { value: 0 },
      impact, form: this.shared.uForm, rise: this.wordmark.rise, ambient: this.droplets.uniforms.uShow,
    };

    const back = new Mesh(new BufferGeometry(), new ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }",
      fragmentShader: BACKDROP, uniforms: { ...this.shared, uHaze: this.haze, uAspect: this.aspect }, depthWrite: false,
    }));
    back.geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    back.frustumCulled = false;
    back.renderOrder = 10; // after the dragon, on the far plane: only pixels nothing else covers are shaded
    this.scene.add(back);

    const { pose: _pose, ...rest } = this.shots().hero;
    this.now = { ...rest, camera: [...rest.camera], target: [...rest.target], shift: [...rest.shift] };
    if (o.still) this.spine.sway = 0;
  }

  /** Loads the dragon and compiles every shader before the first visible frame. */
  async load() {
    this.dragon = await loadDragon({
      shared: this.shared, spine: this.spine, light: this.light, onProgress: (v) => this.o.onProgress?.("models", v),
    });
    this.scene.add(this.dragon.root);
    this.resize();
    await Promise.all([this.renderer.compileAsync(this.scene, this.camera), this.renderer.compileAsync(this.over, this.camera)]);
    this.o.onProgress?.("shaders", 0.6);
    this.frame(0); // uploads everything, so the first visible frame is not the slow one
    this.o.onProgress?.("shaders", 1);
  }

  private shots() {
    return this.width / this.height < 0.95 ? TALL : WIDE;
  }

  /** In calm mode a frame is drawn only when something has changed, and the loop sleeps in between. */
  private set dirty(v: boolean) {
    this.changed = v;
    if (v) this.tick();
  }

  /** The canvas keeps the height of the screen without browser bars, so phones do not resize it while scrolling. */
  private measure() {
    const c = this.o.canvas;
    this.width = c.clientWidth || innerWidth;
    this.height = c.clientHeight || Math.max(innerHeight, 1);
  }

  /** Between two shots; t runs 0..1. */
  setShot(from: ShotName, to: ShotName = from, t = 0) {
    if (from !== this.from || to !== this.to || t !== this.mix) this.dirty = true;
    this.from = from; this.to = to; this.mix = t;
  }

  /** Tells the opening droplets where to condense. The points are only computed if there are droplets. */
  setInk(sample: (count: number) => Float32Array) {
    if (this.openingDrops) this.openingDrops.setInk(sample(this.openingDrops.count));
  }

  /** Everything in place, whether the opening played, was cut short or never ran. Frees what only it needed. */
  finishOpening() {
    if (this.opened) return;
    this.opened = true;
    const c = this.cues;
    c.form.value = c.rise.value = c.ambient.value = 1;
    c.impact.value = 99;
    this.openingDrops?.dispose();
    this.openingDrops = null;
    this.samples = [];
    this.sampled = 0;
    this.dirty = true;
    if (this.o.still) this.settle();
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
  }

  /** Sends a pulse of light from the eye to the tail. */
  wake(x?: number, y?: number) {
    if (this.o.still) return;
    this.pulse = 0;
    if (x !== undefined && y !== undefined) this.pipeline.touch(x / this.width, 1 - y / this.height, 0.9, 0.035);
  }

  /** Disturbs the water over the screen. x and y run 0..1 from the bottom left. */
  ripple(x: number, y: number, strength: number, radius: number) {
    this.pipeline.touch(x, y, strength, radius);
  }

  hold(reason: string, on: boolean) {
    const before = this.holds.size;
    if (on) this.holds.add(reason); else this.holds.delete(reason);
    if (!before && on) this.stop();
    else if (before && !this.holds.size) { this.dirty = true; this.start(); }
  }

  /** The part of the dragon that belongs to a discipline answers; null lets it rest. */
  focus(topic: Topic | null, level = 1) {
    this.life.setFocus(topic, level);
    this.dirty = true;
  }

  /** Pointer or finger, in pixels. */
  move(x: number, y: number) {
    const p = this.pointer, nx = (x / this.width) * 2 - 1, ny = -((y / this.height) * 2 - 1);
    const speed = Math.hypot(nx - p.tx, ny - p.ty);
    if (p.seen && !this.o.still) this.pipeline.touch(x / this.width, 1 - y / this.height, Math.min(0.16, speed * 1.1), 0.018);
    p.tx = nx; p.ty = ny; p.seen = true; p.idle = 0;
  }

  resize() {
    const before = this.width / this.height, wide = this.width;
    this.measure();
    const w = this.width, h = this.height;
    const fit = Math.sqrt((this.light ? BUDGET.light : BUDGET.full) / (w * h));
    const ratio = Math.min(devicePixelRatio, this.light ? 1.5 : 1.75, fit) * this.scale;
    if (w === wide && w / h === before && ratio === this.ratio) return; // a phone's address bar came or went
    this.ratio = ratio;
    this.dirty = true;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.pipeline.setSize(this.o.canvas.width, this.o.canvas.height);
    this.shared.uPx.value.set(1 / this.o.canvas.width, 1 / this.o.canvas.height);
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
    if (this.holds.size) return;
    this.paused = false;
    this.last = 0;
    this.tick();
  }

  stop() {
    this.paused = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private tick() {
    if (!this.paused && !this.raf) this.raf = requestAnimationFrame(this.loop);
  }

  private loop = (t: number) => {
    this.raf = 0;
    if (this.o.still && !this.changed) { this.last = 0; return; } // sleeps until something is dirty
    this.tick();
    const ms = this.last ? t - this.last : 0;
    if (ms && ms < MIN_INTERVAL) return;
    this.last = t;
    this.changed = false;
    if (ms) this.tune(ms); // before drawing: a resize clears the canvas
    if (!this.paused) this.frame(ms ? Math.min(ms / 1000, 0.1) : 1 / 60); // the first one after a sleep still moves
  };

  /** Trades resolution for speed until frames fit, tries again when things calm down, and gives up when nothing helps. */
  private tune(ms: number) {
    this.samples.push(ms);
    this.sampled += ms;
    // the opening is short, so it is judged sooner, but only for clear trouble
    const need = this.opened ? 45 : 16, limit = this.opened ? 24 : 34, count = this.samples.length;
    if (count < need && !(this.opened && count >= 8 && this.sampled > 1500)) return;
    const mid = this.samples.sort((a, b) => a - b)[count >> 1];
    this.samples = [];
    this.sampled = 0;
    if (mid > limit) {
      this.good = 0;
      if (this.scale > FLOOR) { this.scale = Math.max(FLOOR, this.scale * (mid > 45 ? 0.65 : 0.82)); this.resize(); }
      else if (this.opened && mid > 90 && ++this.strikes >= 2) this.o.onTooSlow?.();
      return;
    }
    this.strikes = 0;
    if (mid < 19 && this.scale < 1 && this.retries > 0 && ++this.good >= 8) { // about six smooth seconds
      this.good = 0;
      this.retries--;
      this.scale = Math.min(1, this.scale / 0.82);
      this.resize();
    }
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
    const still = this.o.still, n = this.now, p = this.pointer;
    if (!still) this.shared.uTime.value += dt;
    this.applyShot(dt);

    const pulse = this.shared.uPulse.value as Vector3;
    if (this.pulse >= 0) {
      this.pulse += dt;
      pulse.set(-1.5 + this.pulse * 13, 2.2 * Math.max(0, 1 - this.pulse / 2.7), 0);
      if (this.pulse > 2.7) this.pulse = -1;
    } else pulse.set(-9, 0, 0);

    const y = typeof scrollY === "number" ? scrollY : 0, moved = y - this.lastScroll;
    this.lastScroll = y;
    p.idle += dt;
    p.x = damp(p.x, p.tx, 2.6, dt); p.y = damp(p.y, p.ty, 2.6, dt);
    const life = this.life, spine = this.spine;
    // a jump to another part of the page is not a push
    const scroll = dt > 0 && Math.abs(moved) < this.height ? moved / this.height / dt : 0;
    life.update(dt, { x: p.tx, y: p.ty, idle: p.idle, scroll }, still);
    spine.look.x = life.look.x * 0.42 * n.look;
    spine.look.y = -life.look.y * 0.26 * n.look;
    spine.lean.x = life.lean.x * n.look; spine.lean.y = life.lean.y * n.look;
    spine.surge = life.surge;
    this.shared.uBreath.value = life.breath;
    spine.sway = still ? 0 : 1;
    if (still) spine.snap(); // before the update, so the frame shows the new pose
    spine.update(dt);
    this.dragon.update(still ? 0 : dt, life);
    this.dragon.eye.value = n.eye * (1 + 0.8 * (this.pulse >= 0 ? Math.max(0, 1 - this.pulse) : 0));
    this.dragon.signal.value = still ? n.signal * 0.6 : n.signal;
    const f = life.focus, most = Math.max(f.x, f.y, f.z, f.w);
    this.shared.uKey.value = n.key * (1 - 0.3 * most * n.key); // the lamps step back so the answering part stands out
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

    if (!still) this.droplets.uniforms.uDrift.value += MathUtils.clamp(moved, -200, 200) * 0.0012;

    this.waterDebt = Math.min(this.waterDebt + dt * 60, 3);
    const steps = Math.floor(this.waterDebt);
    this.waterDebt -= steps;
    this.pipeline.stepWater(steps);
    this.pipeline.render(this.scene, this.over, c, this.dragon.root, this.haze);
  }

  dispose() {
    this.stop();
    this.openingDrops?.dispose();
    for (const s of [this.scene, this.over]) s.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      (o.material as ShaderMaterial).dispose();
    });
    this.wordmark.dispose();
    this.spine.texture.dispose();
    this.pipeline.dispose();
    this.renderer.dispose();
  }
}

const _v = new Vector3();
