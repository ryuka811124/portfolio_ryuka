/** Checks a dragon model against docs/DRAGON.md: npm run dragon:check -- path/to/dragon.glb */
import { readFileSync } from "node:fs";

const file = process.argv[2] ?? "public/models/dragon.glb", b = readFileSync(file);
if (b.toString("latin1", 0, 4) !== "glTF" || b.readUInt32LE(4) !== 2) { console.error(`${file} is not a GLB 2.0 file. Export with Format: glTF Binary (.glb).`); process.exit(1); }
const g = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
let bad = 0;
const say = (state, text, fix) => { if (state === "FAIL") bad++; console.log(`${state.padEnd(4)}  ${text}${state === "ok" || !fix ? "" : `\n      → ${fix}`}`); };
const test = (pass, text, fix, soft) => say(pass ? "ok" : soft ? "warn" : "FAIL", text, fix);

const prims = (g.meshes ?? []).flatMap((m) => m.primitives), names = (g.nodes ?? []).map((n) => n.name ?? "");
const tris = prims.reduce((n, p) => n + (g.accessors[p.indices ?? p.attributes.POSITION].count / 3), 0);
const joints = new Set((g.skins ?? []).flatMap((s) => s.joints)), spine = [...joints].map((j) => names[j]).filter((n) => /^spine[_.]?\d+$/i.test(n)).sort((a, c) => a.replace(/\D/g, "") - c.replace(/\D/g, ""));
const known = ["glass", "horn", "silver", "fin", "eye"], mats = (g.materials ?? []).map((m) => m.name ?? "(unnamed)"), clips = (g.animations ?? []).map((a) => a.name);
const needs = g.extensionsRequired ?? [], odd = needs.filter((e) => !["EXT_meshopt_compression", "KHR_mesh_quantization", "KHR_texture_transform"].includes(e));

test(b.length < 4e6, `file size ${(b.length / 1e6).toFixed(2)} MB (limit 4, aim for 1.5)`, "Compress with gltfpack, see docs/DRAGON.md.");
test(tris <= 150000, `${Math.round(tris)} triangles (limit 150000, phones 60000)`, "Decimate, or bake detail into a normal map.");
test(prims.length <= 8, `${prims.length} draw calls (aim for one per material, 8 at most)`, "Join the meshes that share a material.", true);
test(joints.size > 0, `${joints.size} bones in the skin`, "Export with Skinning on. Without bones the model is shown, but stays in one pose.", true);
test(joints.size <= 100, "at most 100 bones", "Remove control bones: export with Deformation Bones Only.");
test(spine.length >= 6, `${spine.length} spine bones${spine.length ? ` (${spine[0]} … ${spine.at(-1)})` : ""}`, "Name the deforming spine spine_00, spine_01 … from neck to tail. Without it, scroll poses do not bend the body.", true);
test(prims.every((p) => !joints.size || (p.attributes.JOINTS_0 !== undefined && p.attributes.WEIGHTS_0 !== undefined)), "every part is weighted to the skeleton", "Parent loose parts to the armature.");
test(prims.every((p) => p.attributes.JOINTS_1 === undefined), "four bone influences or fewer per vertex", "Weight Paint → Weights → Limit Total → 4.");
test(prims.every((p) => p.attributes.NORMAL !== undefined), "normals exported", "Turn on Mesh → Normals.");
for (const m of mats) test(known.some((k) => m.toLowerCase().includes(k)), `material "${m}"`, `Not one of ${known.join(", ")}: it will be treated as glass.`, true);
prims.forEach((p) => { if (/eye/i.test(mats[p.material] ?? "")) test(p.attributes.TEXCOORD_0 !== undefined, "eye has UVs", "Map the iris to the full UV square; the pupil is drawn there."); });
test(clips.some((c) => /^idle$/i.test(c ?? "")), `clips: ${clips.join(", ") || "none"}`, 'Add a looping clip named "idle".', true);
test(!odd.length, odd.length ? `unsupported extensions: ${odd.join(", ")}` : "no unsupported extensions", "Export without Draco compression.");
console.log(bad ? `\n${bad} problem${bad > 1 ? "s" : ""} to fix.` : "\nReady to use.");
process.exit(bad ? 1 : 0);
