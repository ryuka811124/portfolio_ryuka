/** Shared GLSL. Every surface is lit by one analytic studio, so there are no environment maps to load. */

export const NOISE = /* glsl */ `
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 hash31(float p){ vec3 q = fract(vec3(p) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

/**
 * studio(d, rough): radiance of the light rig in direction d. Rougher surfaces see softer, dimmer panels.
 * One long overhead panel gives the silver; a tall strip on the right gives the ice-blue edge.
 */
export const STUDIO = /* glsl */ `
uniform float uTime;
uniform float uKey;
const vec3 ICE = vec3(.46, .79, 1.);
const vec3 SILVER = vec3(.86, .93, 1.);
float panel(vec3 d, vec3 c, vec3 u, vec2 size, float soft){
  float t = dot(d, c);
  if (t <= .02) return 0.;
  vec3 v = cross(c, u);
  vec2 p = abs(vec2(dot(d, u), dot(d, v)) / t) - size;
  float sd = length(max(p, 0.)) + min(max(p.x, p.y), 0.);
  float energy = min(1., (size.x + .1) * (size.y + .1) / ((size.x + soft) * (size.y + soft)));
  return smoothstep(soft, -soft, sd) * mix(1., energy, .75) * smoothstep(.02, .3, t);
}
vec3 studio(vec3 d, float rough){
  float s = .04 + rough * .95;
  vec3 c = mix(vec3(.004, .006, .010), vec3(.022, .032, .044), smoothstep(-.5, 1., d.y));
  c += SILVER * 2.5 * panel(d, normalize(vec3(-.12, .95, .34)), normalize(vec3(1., .126, 0.)), vec2(1.25, .3), s);
  c += SILVER * .85 * panel(d, normalize(vec3(-.86, .22, .46)), vec3(.47, 0., .88), vec2(.13, 1.1), s);
  c += ICE * 3.4 * panel(d, normalize(vec3(.88, .1, -.46)), vec3(.463, 0., .886), vec2(.2, 1.5), s);
  c += ICE * 1.1 * panel(d, normalize(vec3(-.45, -.35, -.82)), vec3(.877, 0., -.481), vec2(.7, .25), s);
  c += SILVER * .22 * panel(d, normalize(vec3(.25, -.05, 1.)), vec3(.97, 0., -.2425), vec2(.5, .5), s + .3);
  return c * uKey;
}
/** Light bent through moving water. */
float caustic(vec2 p){
  float t = uTime * .22;
  vec2 i = p; float c = 0.;
  for (int n = 0; n < 3; n++){
    float k = t * (1. - 3.5 / float(n + 3));
    i = p + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x));
    c += 1. / length(vec2(p.x / (sin(i.x + k) * 170.), p.y / (cos(i.y + k) * 170.)) + 1e-5);
  }
  return clamp(pow(abs(c / 340.), 2.2), 0., 1.6);
}`;

/** Polished obsidian and silver. `ao` is occlusion, `tint` the reflectance at normal incidence. */
export const SHADE = /* glsl */ `
uniform vec3 uPulse; // x: position along the body, y: strength, z: whole-body glow
uniform float uFog;
vec3 metal(vec3 n, vec3 v, vec3 wp, float ao, vec3 tint, float rough){
  float ndv = clamp(dot(n, v), 0., 1.);
  vec3 F = tint + (1. - tint) * pow(1. - ndv, 5.) * (1. - rough * .7);
  vec3 r = reflect(-v, n);
  float so = clamp(pow(ndv + ao, 1.6) - 1. + ao, 0., 1.);
  vec3 c = studio(r, rough) * F * so;
  c += studio(n, .95) * tint * .20 * ao;                       // broad form light
  c += caustic(wp.xz * 1.15 + wp.y * .35) * max(n.y, 0.) * ao * tint * vec3(.30, .52, .66) * uKey;
  c += ICE * pow(1. - ndv, 3.5) * .16 * ao * uKey;
  return c;
}
vec3 pulseLight(float s){
  float d = (s - uPulse.x) / 1.5;
  return ICE * (exp(-d * d) * uPulse.y + uPulse.z);
}
vec3 fog(vec3 c, float viewZ){ return c * exp(-max(0., viewZ - uFog) * .16); }`;

/** Body frames, written on the CPU each frame: row 0 position, 1 tailward direction, 2 up. */
export const SPINE = /* glsl */ `
uniform highp sampler2D uSpine;
uniform float uForm;
const float S0 = -2.; const float SLEN = 34.; const float BODY = 28.;
struct Frame { vec3 p; vec3 d; vec3 n; vec3 b; };
Frame frameAt(float s){
  float x = clamp((s - S0) / SLEN, 0., 1.) * float(SPINE_N - 1);
  int i = min(int(x), SPINE_N - 2); float f = x - float(i);
  Frame o;
  o.p = mix(texelFetch(uSpine, ivec2(i, 0), 0).xyz, texelFetch(uSpine, ivec2(i + 1, 0), 0).xyz, f);
  o.d = normalize(mix(texelFetch(uSpine, ivec2(i, 1), 0).xyz, texelFetch(uSpine, ivec2(i + 1, 1), 0).xyz, f));
  o.n = normalize(mix(texelFetch(uSpine, ivec2(i, 2), 0).xyz, texelFetch(uSpine, ivec2(i + 1, 2), 0).xyz, f));
  o.b = cross(o.d, o.n);
  return o;
}
float girth(float s){
  float r = mix(.47, .43, smoothstep(0., 1.6, s));
  r = mix(r, .68, smoothstep(1.4, 7.5, s));
  r = mix(r, .6, smoothstep(9., 15., s));
  return r * pow(max(1. - smoothstep(12., BODY + 2., s), 0.), .85) + .02;
}
/** 0 = still a scatter of droplets, 1 = in place. The form gathers from the head back. */
float formed(float s, float rnd){
  float x = clamp(uForm * 1.75 - clamp(s / BODY, 0., 1.) * .8 - rnd * .4, 0., .55) / .55;
  return x * x * (3. - 2. * x);
}`;
