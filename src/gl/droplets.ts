import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector2, Vector3, type IUniform, type Texture } from "three";
import { NOISE, STUDIO } from "./glsl";

/**
 * Floating water. Each drop is a camera-facing quad shaded as a lens: it bends the scene already drawn
 * behind it and reflects the same studio as the dragon.
 */
const VERT = /* glsl */ `
attribute vec4 aHome; // xyz, radius
attribute float aRnd;
varying vec2 vQ; varying vec2 vCentre; varying float vR, vRnd, vFade;
uniform float uTime, uAmount, uBurst, uDrift; uniform vec3 uPointer; uniform vec2 uAspect;
${NOISE}
void main(){
  vec3 p = aHome.xyz; float r = aHome.w;
  p.y += uTime * (.035 + .09 * aRnd) + uDrift * (.3 + aRnd);
  p.y = mod(p.y + 6., 12.) - 6.;
  p.x += sin(uTime * .21 + aRnd * 40.) * .35; p.z += cos(uTime * .17 + aRnd * 23.) * .3;
  // the opening drop breaks here and the pieces fly out to their places
  p = mix(vec3(0., 0., 6.) + normalize(p + 1e-3) * .2, p, uBurst);
  vec3 away = p - uPointer; float d = length(away.xy);
  p.xy += normalize(away.xy + 1e-3) * exp(-d * d * .9) * .7;
  vFade = smoothstep(6., 5., abs(p.y)) * step(aRnd, uAmount);
  float wob = 1. + .10 * sin(uTime * 1.3 + aRnd * 60.);
  vec4 mv = viewMatrix * vec4(p, 1.);
  vec4 c = projectionMatrix * mv; vCentre = c.xy / c.w * .5 + .5;
  vQ = position.xy * 1.15; vRnd = aRnd;
  mv.xy += position.xy * 1.15 * r * vec2(1. / wob, wob) * vFade;
  gl_Position = projectionMatrix * mv;
  vR = r * projectionMatrix[1][1] / -mv.z * .5; // radius in screen heights
}`;
const FRAG = /* glsl */ `
varying vec2 vQ; varying vec2 vCentre; varying float vR, vRnd, vFade;
uniform sampler2D uScene; uniform vec2 uAspect;
${NOISE}${STUDIO}
void main(){
  float a = atan(vQ.y, vQ.x);
  float edge = 1. + .05 * sin(a * 2. + uTime * 1.1 + vRnd * 30.) + .03 * sin(a * 3. - uTime * .8 + vRnd * 11.);
  float r = length(vQ) / edge;
  float aa = fwidth(r) * 1.2;
  float cover = smoothstep(1., 1. - aa, r);
  if (cover <= 0.) discard;
  float z = sqrt(max(1. - r * r, 0.));
  vec3 n = vec3(vQ / edge, z);
  // a sphere of water shows the world behind it upside down
  vec2 uv = vCentre - n.xy * vR * uAspect * (1.5 + 3. * r * r);
  vec3 bent = texture2D(uScene, clamp(uv, .002, .998)).rgb;
  float f = .02 + .98 * pow(1. - z, 4.);
  vec3 c = bent * (1. - .55 * r * r) * 1.05;
  c += studio(reflect(vec3(0., 0., -1.), n), .03) * (f * .75 + .035);
  c += ICE * smoothstep(.55, 1., r) * max(-n.y * .6 + .25, 0.) * .28 * uKey;     // light pooled on the lower rim
  c += SILVER * pow(max(dot(n, normalize(vec3(-.42, .62, .66))), 0.), 160.) * 2.6 * uKey;
  gl_FragColor = vec4(c, cover * vFade);
}`;

export class Droplets {
  readonly mesh: Mesh;
  readonly uniforms: Record<"uScene" | "uAspect" | "uAmount" | "uBurst" | "uDrift" | "uPointer", IUniform>;

  constructor(shared: Record<string, IUniform>, scene: Texture, count: number) {
    const g = new InstancedBufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    let seed = 4021;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const drops = Array.from({ length: count }, () => {
      const big = rnd() < 0.1;
      const z = -2 + rnd() * 9;
      const x = (rnd() * 2 - 1) * (9 - z * 0.45);
      return { h: [x, (rnd() * 2 - 1) * 6, z, big ? 0.13 + rnd() * 0.15 : 0.018 + Math.pow(rnd(), 2.5) * 0.085], r: rnd() };
    }).sort((a, b) => a.h[2] - b.h[2]);
    g.setAttribute("aHome", new InstancedBufferAttribute(new Float32Array(drops.flatMap((d) => d.h)), 4));
    g.setAttribute("aRnd", new InstancedBufferAttribute(new Float32Array(drops.map((d) => d.r)), 1));
    this.uniforms = {
      uScene: { value: scene }, uAspect: { value: new Vector2(1, 1) }, uAmount: { value: 1 },
      uBurst: { value: 1 }, uDrift: { value: 0 }, uPointer: { value: new Vector3(99, 99, 0) },
    };
    this.mesh = new Mesh(g, new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...shared, ...this.uniforms },
      transparent: true, depthTest: false, depthWrite: false,
    }));
    this.mesh.frustumCulled = false;
  }
}
