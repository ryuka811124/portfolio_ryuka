/** GLSL that belongs to the dragon. Lighting comes from the studio in gl/glsl.ts. */

/** Body frames, written on the CPU each frame: row 0 position, 1 tailward direction, 2 up. */
export const SPINE = /* glsl */ `
uniform highp sampler2D uSpine;
uniform float uForm, uBreath;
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
  r *= 1. + uBreath * .085 * smoothstep(1.2, 5.5, s) * (1. - smoothstep(8., 16., s)); // the chest fills
  return r * pow(max(1. - smoothstep(12., BODY + 2., s), 0.), .85) + .02;
}
/** 0 = still a scatter of droplets, 1 = in place. The form gathers from the head back. */
float formed(float s, float rnd){
  float x = clamp(uForm * 1.75 - clamp(s / BODY, 0., 1.) * .8 - rnd * .4, 0., .55) / .55;
  return x * x * (3. - 2. * x);
}`;

/**
 * Glass filled with slow liquid. The surface stays opaque to the renderer, so nothing needs sorting: what
 * shows through is a small picture of the scene behind the dragon (backdrop and letters), bent by the normal.
 */
export const GLASS = /* glsl */ `
uniform sampler2D uBehind; uniform vec2 uPx;
uniform vec4 uFocus; // spine, scales, eye, whiskers
/** The surface swells as if the glass had not quite set. */
vec3 liquid(vec3 n, vec3 p, float amount){
#ifdef DISPERSE
  vec3 q = p * 1.5 + vec3(uTime * .10, uTime * .22, 0.); float h = vnoise(q);
  vec3 g = vec3(vnoise(q + vec3(.4, 0., 0.)), vnoise(q + vec3(0., .4, 0.)), vnoise(q + vec3(0., 0., .4))) - h;
#else
  vec3 g = sin(p.yzx * 3.1 + uTime * vec3(.4, .5, .3)) * cos(p.zxy * 2.3 - uTime * .35) * .28; // phones: two waves instead of noise
#endif
  return normalize(n - g * amount);
}
/** depth: how much glass the light crosses, 0..1. */
vec3 glass(vec3 n, vec3 v, vec3 p, float depth){
  vec2 uv = gl_FragCoord.xy * uPx, bend = (viewMatrix * vec4(n, 0.)).xy * (.03 + .06 * depth);
#ifdef DISPERSE
  vec3 c = vec3(textureLod(uBehind, uv - bend * .93, 1.).r, textureLod(uBehind, uv - bend, 1.).g, textureLod(uBehind, uv - bend * 1.07, 1.).b);
#else
  vec3 c = textureLod(uBehind, uv - bend, 1.).rgb;
#endif
  c *= exp(-depth * vec3(1.0, .5, .32)) * 1.3;                                  // deeper glass is colder
  vec3 inner = refract(-v, n, 1. / 1.42);
  c += studio(inner, .10) * vec3(.27, .37, .43) * (.40 - .22 * depth);           // the lamps, seen through the body
  c += vec3(.62, .82, 1.) * caustic(p.xy * .8 + p.z * .5) * .045 * uKey;        // light moving in the liquid
  float f = .045 + .955 * pow(1. - clamp(dot(n, v), 0., 1.), 5.);
  return c + studio(reflect(-v, n), .05) * f * 1.6;
}`;
