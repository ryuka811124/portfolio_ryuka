import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, PlaneGeometry, ShaderMaterial, type IUniform } from "three";
import { NOISE, SHADE, STUDIO } from "./glsl";

const W = 3072, H = 768;

/** RYUKA as struck silver: red holds the letter shape, green a softened copy that becomes the bevel. */
function drawLetters(family: string) {
  const layer = () => Object.assign(document.createElement("canvas"), { width: W, height: H });
  const crisp = layer(), out = layer();
  const c = crisp.getContext("2d")!, o = out.getContext("2d", { willReadFrequently: true })!;
  const letters = [..."RYUKA"];
  c.fillStyle = "#fff";
  c.textBaseline = "alphabetic";
  c.font = `400 ${H * 0.94}px ${family}`;
  const track = H * 0.035;
  const kern = [0, -0.05, 0.01, 0, -0.05].map((k) => k * H);
  const widths = letters.map((l) => c.measureText(l).width);
  const total = widths.reduce((a, b) => a + b, 0) + track * 4 + kern.reduce((a, b) => a + b, 0);
  const fit = Math.min(1, (W - 60) / total);
  c.setTransform(fit, 0, 0, fit, (W - total * fit) / 2, H * 0.5 + H * 0.325 * fit);
  let x = 0;
  letters.forEach((l, i) => { x += kern[i]; c.fillText(l, x, 0); x += widths[i] + track; });

  o.fillStyle = "#000"; o.fillRect(0, 0, W, H);
  o.filter = "blur(9px)"; o.drawImage(crisp, 0, 0); o.filter = "none";
  const soft = o.getImageData(0, 0, W, H), hard = c.getImageData(0, 0, W, H);
  for (let i = 0; i < soft.data.length; i += 4) { soft.data[i + 1] = soft.data[i]; soft.data[i] = hard.data[i + 3]; soft.data[i + 2] = 0; soft.data[i + 3] = 255; }
  o.putImageData(soft, 0, 0);
  return out;
}

const VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vP; varying float vZ;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vec4 mv = viewMatrix * w; vZ = -mv.z; gl_Position = projectionMatrix * mv; }`;
const FRAG = /* glsl */ `
varying vec2 vUv; varying vec3 vP; varying float vZ;
uniform sampler2D uLetters; uniform float uRise, uShow;
${NOISE}${STUDIO}${SHADE}
void main(){
  vec4 t = texture2D(uLetters, vUv);
  float a = smoothstep(.35, .65, t.r);
  // the letters surface out of water, left to right
  float level = uRise * 1.7 - .25 - vUv.x * .35 + .03 * sin(vUv.x * 30. + uTime * 2.) + .05 * (vnoise(vec3(vUv * vec2(18., 5.), uTime * .5)) - .5);
  float wet = level - vUv.y;
  a *= smoothstep(0., .012, wet) * uShow;
  if (a < .01) discard;
  vec2 e = vec2(2.5 / ${W}., 2.5 / ${H}.);
  vec2 g = vec2(texture2D(uLetters, vUv + vec2(e.x, 0.)).g - texture2D(uLetters, vUv - vec2(e.x, 0.)).g,
                texture2D(uLetters, vUv + vec2(0., e.y)).g - texture2D(uLetters, vUv - vec2(0., e.y)).g);
  float brushed = (vnoise(vec3(vUv.x * 900., vUv.y * 14., 0.)) - .5) * .05;
  vec3 n = normalize(vec3(-g * 9. + vec2(0., brushed + .16), 1.));
  vec3 v = normalize(cameraPosition - vP);
  vec3 c = metal(n, v, vP, 1., vec3(.72, .79, .86), .24);
  // a slow band of light keeps the flats readable at every angle
  float band = exp(-pow((vUv.x + vUv.y * .18 - mod(uTime * .07, 1.8) + .3) * 5., 2.));
  c += vec3(.12, .15, .18) * (.35 + 1.1 * smoothstep(.1, .9, vUv.y)) * uKey + SILVER * band * .28 * uKey;
  c += ICE * smoothstep(.06, 0., wet) * 2.;
  gl_FragColor = vec4(c, a);
}`;

export class Wordmark {
  readonly mesh: Mesh;
  readonly rise = { value: 0 };
  readonly show = { value: 1 };
  static readonly RATIO = W / H;
  private tex: CanvasTexture;

  constructor(shared: Record<string, IUniform>, family: string) {
    const tex = this.tex = new CanvasTexture(drawLetters(family));
    tex.colorSpace = NoColorSpace;
    tex.minFilter = LinearMipmapLinearFilter; tex.magFilter = LinearFilter; tex.anisotropy = 8;
    this.mesh = new Mesh(new PlaneGeometry(Wordmark.RATIO, 1), new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true,
      uniforms: { ...shared, uLetters: { value: tex }, uRise: this.rise, uShow: this.show },
    }));
  }

  dispose() {
    this.tex.dispose();
  }
}
