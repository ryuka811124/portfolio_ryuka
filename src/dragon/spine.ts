import { CatmullRomCurve3, DataTexture, FloatType, MathUtils, Matrix4, NearestFilter, Quaternion, RGBAFormat, Vector3 } from "three";

export type P3 = [number, number, number];
/** Ten control points, head first. */
export interface Pose { points: P3[] }

export const SPINE_N = 224;
const S0 = -2;
const S_LEN = 34;
const SAMPLES = 280;

/**
 * The dragon's body line. Control points chase the target pose on springs that soften towards the tail,
 * so every change of pose becomes a swim. The line is resampled by arc length: the body never stretches.
 */
export class Spine {
  readonly texture: DataTexture;
  readonly headPosition = new Vector3();
  readonly headQuaternion = new Quaternion();
  /** Added to the head direction, radians: x = yaw, y = pitch. */
  readonly look = { x: 0, y: 0 };
  /** The front of the body drifts towards the visitor's attention, scene units. */
  readonly lean = { x: 0, y: 0 };
  /** Scroll push: the body is carried along and swims harder. */
  surge = 0;
  sway = 1;

  private data = new Float32Array(SPINE_N * 3 * 4);
  private pts: Vector3[] = [];
  private vel: Vector3[] = [];
  private target: Vector3[] = [];
  private curve = new CatmullRomCurve3([], false, "centripetal");
  private raw = Array.from({ length: SAMPLES + 1 }, () => new Vector3());
  private len = new Float32Array(SAMPLES + 1);
  private time = 0;

  constructor(pose: Pose) {
    this.texture = new DataTexture(this.data, SPINE_N, 3, RGBAFormat, FloatType);
    this.texture.minFilter = this.texture.magFilter = NearestFilter;
    this.setTarget(pose);
    this.pts = this.target.map((p) => p.clone());
    this.vel = this.target.map(() => new Vector3());
    this.curve.points = this.pts.map((p) => p.clone());
  }

  /** Blends two poses (t in 0..1) and makes the result the new target. */
  setTarget(a: Pose, b: Pose = a, t = 0) {
    a.points.forEach((p, i) => {
      const q = b.points[i];
      (this.target[i] ??= new Vector3()).set(
        MathUtils.lerp(p[0], q[0], t), MathUtils.lerp(p[1], q[1], t), MathUtils.lerp(p[2], q[2], t));
    });
  }

  snap() {
    this.pts.forEach((p, i) => p.copy(this.target[i]));
    this.vel.forEach((v) => v.set(0, 0, 0));
  }

  update(dt: number) {
    this.time += dt * this.sway * (1 + 0.9 * Math.abs(this.surge));
    const n = this.pts.length, step = Math.min(dt, 1 / 20);
    for (let i = 0; i < n; i++) {
      const w = MathUtils.lerp(3.4, 1.9, i / (n - 1)); // natural frequency; critically damped
      const p = this.pts[i], v = this.vel[i], g = this.target[i];
      const near = LEAN[i] ?? 0, pull = i / (n - 1);
      _o.set(this.lean.x * near, this.lean.y * near - this.surge * (0.25 + 0.75 * pull), -Math.abs(this.surge) * 0.35 * pull).multiplyScalar(this.sway);
      for (const k of ["x", "y", "z"] as const) {
        const e = Math.exp(-w * step), d = p[k] - g[k] - _o[k], c = v[k] + w * d;
        p[k] = g[k] + _o[k] + (d + c * step) * e;
        v[k] = (v[k] - w * c * step) * e;
      }
      // swimming: a slow wave that runs from the neck to the tail
      const amp = this.sway * 0.05 * (0.35 + i * 0.32) * (1 + 1.4 * Math.abs(this.surge)), ph = this.time * 0.85 - i * 0.95;
      // floating: the whole body rides a long swell, the tail a little behind the head
      const swell = this.sway * 0.13 * Math.sin(this.time * 0.46 - i * 0.16);
      this.curve.points[i].set(p.x + Math.sin(ph) * amp, p.y + Math.cos(ph * 0.83) * amp + swell, p.z + Math.sin(ph * 0.7 + 1) * amp);
    }

    // turn the head by moving the first neck joint around it
    const c = this.curve.points, head = c[0], neck = _a.copy(c[1]).sub(head);
    _q.setFromAxisAngle(_up, this.look.x); neck.applyQuaternion(_q);
    _side.crossVectors(_up, neck).normalize();
    _q.setFromAxisAngle(_side, this.look.y); neck.applyQuaternion(_q);
    c[1].copy(head).add(neck);

    for (let i = 0; i <= SAMPLES; i++) this.curve.getPoint(i / SAMPLES, this.raw[i]);
    this.len[0] = 0;
    for (let i = 1; i <= SAMPLES; i++) this.len[i] = this.len[i - 1] + this.raw[i].distanceTo(this.raw[i - 1]);

    const total = this.len[SAMPLES], first = _dir.copy(this.raw[1]).sub(this.raw[0]).normalize();
    const d = this.data, N = SPINE_N;
    let j = 1;
    for (let i = 0; i < N; i++) {
      const s = S0 + (S_LEN * i) / (N - 1);
      if (s <= 0) _p.copy(this.raw[0]).addScaledVector(first, s);
      else if (s >= total) _p.copy(this.raw[SAMPLES]).addScaledVector(_t.copy(this.raw[SAMPLES]).sub(this.raw[SAMPLES - 1]).normalize(), s - total);
      else {
        while (j < SAMPLES && this.len[j] < s) j++;
        _p.lerpVectors(this.raw[j - 1], this.raw[j], (s - this.len[j - 1]) / (this.len[j] - this.len[j - 1] || 1));
      }
      d.set([_p.x, _p.y, _p.z, 0], i * 4);
    }
    // directions, then an up vector carried along the body and eased back towards the world's up
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 1) * 4, b = Math.min(N - 1, i + 1) * 4;
      _t.set(d[b] - d[a], d[b + 1] - d[a + 1], d[b + 2] - d[a + 2]).normalize();
      if (i === 0) _n.copy(_up).addScaledVector(_t, -_t.y).normalize();
      else {
        _n.addScaledVector(_t, -_n.dot(_t)).normalize();
        _w.copy(_up).addScaledVector(_t, -_t.y);
        const flat = _w.length();
        if (_w.dot(_n) > -0.2) _n.addScaledVector(_w, 0.06 * flat).normalize();
      }
      d.set([_t.x, _t.y, _t.z, 0], (N + i) * 4);
      d.set([_n.x, _n.y, _n.z, 0], (2 * N + i) * 4);
    }
    this.texture.needsUpdate = true;

    // head frame: forward is against the tailward direction
    const f = _t.copy(first).negate();
    _n.copy(_up).addScaledVector(f, -f.y).normalize();
    _side.crossVectors(_n, f);
    _m.makeBasis(_side, _n, f);
    this.headQuaternion.setFromRotationMatrix(_m);
    this.headPosition.copy(this.raw[0]);
  }

  /** Position and axes at arc length s, for parts placed on the CPU. */
  frame(s: number, p: Vector3, dir: Vector3, up: Vector3) {
    const x = MathUtils.clamp((s - S0) / S_LEN, 0, 1) * (SPINE_N - 1), i = Math.min(Math.floor(x), SPINE_N - 2), f = x - i;
    [p, dir, up].forEach((v, row) => {
      const o = (row * SPINE_N + i) * 4, d = this.data;
      v.set(MathUtils.lerp(d[o], d[o + 4], f), MathUtils.lerp(d[o + 1], d[o + 5], f), MathUtils.lerp(d[o + 2], d[o + 6], f));
    });
    dir.normalize(); up.normalize();
  }
}

const LEAN = [0.42, 0.4, 0.3, 0.16, 0.06];
const _o = new Vector3(), _a = new Vector3(), _p = new Vector3(), _t = new Vector3(), _n = new Vector3(), _w = new Vector3(), _side = new Vector3(), _dir = new Vector3();
const _up = new Vector3(0, 1, 0), _q = new Quaternion(), _m = new Matrix4();
