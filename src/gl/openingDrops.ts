import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform, type Texture } from "three";
import { IMPACTS, TRAVEL } from "@/opening/config";
import { NOISE, STUDIO } from "./glsl";

/**
 * The droplets of the opening: one draw call. Every droplet is a perfect sphere, solved per pixel on a
 * camera-facing quad. Light is refracted into the water and out again, so each one carries a small,
 * inverted view of the hero scene that is still hidden from the screen around it.
 * All motion is a function of the uniforms, so the CPU does no work per droplet.
 */
const VERT = /* glsl */ `
attribute vec2 aInk;   // where it condenses, in clip space
attribute vec4 aSeed;
attribute vec2 aKind;  // radius, index of its impact or -1
varying vec2 vQ; varying vec3 vC; varying float vRad, vR, vAlpha, vRnd;
uniform float uTime, uEmerge, uScatter, uFade, uImpact;
uniform vec3 uHits[HITS];
vec3 place(vec2 clip, float depth){
  return vec3((clip.x + projectionMatrix[2][0]) * depth / projectionMatrix[0][0], (clip.y + projectionMatrix[2][1]) * depth / projectionMatrix[1][1], -depth);
}
float late(float x, float delay, float len){ return clamp((x - delay * (1. - len)) / len, 0., 1.); }
void main(){
  float e = late(uEmerge, aSeed.x, .45); e = e * e * (3. - 2. * e);
  float s = late(uScatter, aSeed.y, .62); s = s * s * (3. - 2. * s);
  vec3 from = place(aInk, 11.);
  float ang = aSeed.w * 6.2832;
  vec2 dir = normalize(aInk * vec2(1.1, 1.6) + vec2(cos(ang), sin(ang)) * .55 + 1e-4);
  vec2 home = dir * (.28 + 1.1 * sqrt(fract(aSeed.w * 7.13 + aSeed.x))) * vec2(1.05, .95);
  float depth = mix(5., 15., aSeed.z);
  vec3 p = mix(from, place(home, depth), s);
  // floating: slow, layered, stronger once free
  float t = uTime + aSeed.x * 40.;
  p += vec3(sin(t * .9) + .5 * sin(t * 1.7 + 2.), cos(t * .8 + aSeed.y * 9.) + .5 * sin(t * 1.5), sin(t * .6)) * mix(.012, .16, s) * e;
  p.y += s * (.15 + .5 * aSeed.y);
  p.xy += vec2(-dir.y, dir.x) * sin(s * 3.1416) * (aSeed.x - .5) * 1.6;
  float r = aKind.x * mix(.62, 1. + 1.3 * aSeed.w * aSeed.w, s) * e * (1. + .3 * sin(e * 3.1416));
  float f = 1. - late(uFade, aSeed.y * .6 + aSeed.x * .4, .4);
  r *= mix(.3, 1., f);
  float fit = clamp(projectionMatrix[1][1] / projectionMatrix[0][0] * 1.15, .5, 1.); // smaller on narrow screens
  vAlpha = f * smoothstep(0., .3, e);
  vec2 squash = vec2(1. + .07 * sin(t * 2.6) * (1. - s * .4)); squash.y = 1. / squash.x;
  if (aKind.y > -.5) {
    // the last few fall towards the lens and break on it
    vec3 hit = uHits[int(aKind.y + .5)];
    float k = clamp((uImpact - hit.z + ${TRAVEL.toFixed(2)}) / ${TRAVEL.toFixed(2)}, 0., 1.);
    float fall = k * k * k;
    p = mix(p, place(hit.xy * 2. - 1., 2.4), fall);
    r = mix(aKind.x * 1.4 * e, .17, fall);
    float after = max(uImpact - hit.z, 0.);
    squash = mix(squash, vec2(1.), fall) * (1. + after * 5.);
    vAlpha = smoothstep(0., .3, e) * (1. - smoothstep(0., .16, after));
  }
  r *= fit;
  vec4 mv = vec4(p, 1.);
  vC = p; vRad = max(r, 1e-4); vRnd = aSeed.x;
  vR = r * projectionMatrix[1][1] / -p.z * .5;
  vQ = position.xy * 1.08;
  mv.xy += vQ * r * squash * step(.002, vAlpha);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
varying vec2 vQ; varying vec3 vC; varying float vRad, vR, vAlpha, vRnd;
uniform sampler2D uScene; uniform float uFog; uniform mat4 projectionMatrix;
${NOISE}${STUDIO}
/** Direction of a ray after it has crossed a sphere of refractive index ior. n: entry normal. */
vec3 through(vec3 n, float ior, out vec3 leave){
  vec3 t = refract(vec3(0., 0., -1.), n, 1. / ior);
  leave = n - 2. * dot(t, n) * t;
  return refract(t, -leave, ior);
}
vec3 look(vec3 n, float ior, float lod){
  vec3 leave, o = through(n, ior, leave);
  o += normalize(vC) - vec3(0., 0., -1.);              // the drop is seen off the lens axis
  float reach = max(uFog - 1.5 + vC.z, 2.5) / max(-o.z, .12);
  vec3 p = vC + leave * vRad + o * reach;
  vec2 uv = vec2(projectionMatrix[0][0] * p.x + projectionMatrix[2][0] * p.z, projectionMatrix[1][1] * p.y + projectionMatrix[2][1] * p.z) / -p.z * .5 + .5;
  uv = 1. - abs(1. - mod(uv, 2.));
  return textureLod(uScene, uv, lod).rgb;
}
void main(){
  float r2 = dot(vQ, vQ), r = sqrt(r2);
  float cover = smoothstep(1., 1. - fwidth(r) * 1.5, r) * vAlpha;
  if (cover < .003) discard;
  vec3 n = vec3(vQ, sqrt(max(1. - r2, 0.)));
  float lod = clamp(log2(.32 / max(vR, .001)), 0., 5.);
#ifdef DISPERSE
  vec3 bent = vec3(look(n, 1.318, lod).r, look(n, 1.333, lod).g, look(n, 1.352, lod).b);
#else
  vec3 bent = look(n, 1.333, lod);
#endif
  float fresnel = .02 + .98 * pow(1. - n.z, 5.);
  vec3 c = bent * 1.7 * (1. - fresnel) * (1. - .35 * r2 * r2);
  c += studio(reflect(vec3(0., 0., -1.), n), .02) * (fresnel + .03);
  // light gathered by the drop pools opposite the key, and the key itself glints on top
  c += ICE * pow(max(dot(n, normalize(vec3(.4, -.72, .42))), 0.), 5.) * smoothstep(.3, .95, r) * .5;
  c += SILVER * pow(max(dot(n, normalize(vec3(-.4, .6, .69))), 0.), 220.) * 3.2;
  c += SILVER * pow(max(dot(n, normalize(vec3(.52, .5, .69))), 0.), 500.) * 1.2;
  gl_FragColor = vec4(c, cover);
}`;

export class OpeningDrops {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly emerge = { value: 0 };
  readonly scatter = { value: 0 };
  readonly fade = { value: 0 };

  constructor(shared: Record<string, IUniform>, scene: Texture, impact: IUniform, hits: IUniform, readonly count: number, disperse: boolean) {
    const g = new InstancedBufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const seed = new Float32Array(count * 4), kind = new Float32Array(count * 2);
    // far droplets first, so near ones are drawn over them
    const depths = Array.from({ length: count }, () => Math.random()).sort((a, b) => b - a);
    for (let i = 0; i < count; i++) {
      seed.set([Math.random(), Math.random(), depths[i], Math.random()], i * 4);
      const last = i - (count - IMPACTS.length);
      kind.set([last >= 0 ? 0.085 : 0.022 + Math.pow(Math.random(), 3) * 0.085, last >= 0 ? last : -1], i * 2);
    }
    g.setAttribute("aSeed", new InstancedBufferAttribute(seed, 4));
    g.setAttribute("aKind", new InstancedBufferAttribute(kind, 2));
    g.setAttribute("aInk", new InstancedBufferAttribute(new Float32Array(count * 2), 2));
    this.mesh = new Mesh(g, new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
      defines: { HITS: IMPACTS.length, ...(disperse ? { DISPERSE: 1 } : {}) },
      uniforms: { ...shared, uScene: { value: scene }, uEmerge: this.emerge, uScatter: this.scatter, uFade: this.fade, uImpact: impact, uHits: hits },
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  /** Clip-space points the droplets condense from: x, y pairs. */
  setInk(points: Float32Array) {
    const a = this.mesh.geometry.getAttribute("aInk") as InstancedBufferAttribute;
    a.array.set(points.subarray(0, a.array.length));
    a.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
