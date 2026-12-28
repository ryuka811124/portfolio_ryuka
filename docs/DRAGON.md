# The dragon

The dragon is a module of its own, `src/dragon/`. It knows nothing about React, the page or the camera. The scene (`src/gl/stage.ts`) gives it a body line and a handful of numbers, and adds what it returns.

```
src/dragon/
├─ index.ts        loadDragon(): picks a dragon, falls back if it fails
├─ types.ts        DragonActor, the only contract the scene relies on
├─ life.ts         breath, blink, attention, scroll push, focus (no meshes)
├─ spine.ts        the body line: springs, arc length, frames
├─ procedural.ts   the built-in dragon: sculpted head and legs, the rest grown on the GPU
├─ rigged.ts       a GLB with bones and clips, played by AnimationMixer
└─ glsl.ts         glass and spine shaders
```

## Behaviour

| Behaviour | How it works | Tune it in |
| --- | --- | --- |
| Breathing | 5.6 s: in, a short hold, a longer way out. The chest fills and the scales lift | `breathAt()` in `life.ts`, `girth()` in `glsl.ts` |
| Floating | A long swell carries the whole body, with a swimming wave on top | `Spine.update()` |
| Cursor and touch | Eye, head and body follow at three speeds. After 3.5 s of rest the dragon looks around on its own | `Life.update()`, `LEAN` in `spine.ts` |
| Scroll | Each section has a pose and a camera. Scroll speed adds a push that settles in about a second | `src/gl/poses.ts`, `surge` |
| Categories | `data-focus="systems"`, `applications`, `ai` or `bots` on any element makes that part answer | `Experience.tsx` |
| Reduced motion | Nothing moves on its own. Categories still answer, by light only | `still` in `life.ts` |

## Material

Glass scales set in silver edges. The surface is drawn as opaque, so nothing has to be sorted: the scene behind the dragon (backdrop and letters) is first drawn at half size, and the glass bends that picture by its surface direction. Absorption makes thick parts colder, and the studio lamps are refracted through the body. `clear` sets how much is glass and how much is silver.

## Using your own model

A rigged model replaces the built-in dragon without other changes.

1. Save it as `public/models/dragon.glb`.
2. Check it: `npm run dragon:check -- public/models/dragon.glb`
3. Preview it at `http://localhost:3000/?dragon=glb`
4. To make it permanent, set `NEXT_PUBLIC_DRAGON_GLB=/models/dragon.glb` and build again.

If the file is missing or broken, the built-in dragon appears instead. The GLTF loader is downloaded only when a model is used.

`npm run dragon:glb` writes the built-in dragon as a rigged GLB with the right names, bones and clips. Use it as a reference, or import it into Blender as a starting point.

### Asset requirements

| | Requirement |
| --- | --- |
| Format | glTF Binary (`.glb`), without Draco. Meshopt compression is supported |
| Size | Under 4 MB, better 1.5 MB |
| Triangles | 60 000 for phones, 150 000 at most |
| Meshes | One per material: `Glass`, `Horn`, `Silver`, `Fin`, `Eye` |
| Rest pose | Straight, facing +Z, up +Y in the GLB. In Blender: facing −Y, up +Z |
| Spine | Deforming bones `spine_00`, `spine_01` … from neck to tail. At least 6, best 24 to 32, evenly spaced |
| Other bones | `head`, `jaw`, legs, fingers, as children of the nearest spine bone. 100 bones in total, 4 influences per vertex |
| Colour attribute | Red channel: ambient occlusion. Optional |
| Normal map | 2048 px at most, on any material except `Eye`. Optional |
| `Eye` UVs | The iris fills the UV square. The pupil is drawn there |

| Clip | Use |
| --- | --- |
| `idle` | Loops. Jaw, legs, fingers, small head movement |
| `breath` | One second, from empty to full. Scrubbed by the breath |
| `blink` | One second, from open to shut. Scrubbed |
| `focus_systems`, `focus_applications`, `focus_ai`, `focus_bots` | Fade in when that category is chosen. The first frame must be the rest pose |

The page moves the spine bones itself, so any keys on them are ignored. A model without spine bones still works, but it keeps its own pose and does not bend with the page.

## Blender workflow

1. **Reference.** Collect side, front and top views. Aim for a long neck, a calm brow and a closed or barely open mouth: that is what keeps it from looking like a game creature.
2. **Block-out.** Body: a curve with a round bevel and tapered ends, straight along Y. Head: a mirrored mesh, then join with a voxel remesh.
3. **Sculpt.** Multiresolution or Dyntopo. Large forms first (skull, cheek, brow), then the edges that will catch silver light. Leave scales off the body.
4. **Retopology.** Quads with loops around eyes, jaw and leg roots. Head about 15 000 triangles, each leg about 4 000.
5. **Scales.** Model one scale of 12 to 20 triangles. Place it along the body with Geometry Nodes (Curve to Points, then Instance on Points, with every second row offset). Realize the instances and apply.
6. **UV and bake.** Bake the sculpt to a normal map and ambient occlusion to a colour attribute.
7. **Rig.** Extrude a chain of 24 to 32 bones from neck to tail and use Batch Rename for `spine_00` onwards. Add `head`, `jaw` and leg chains. Put control bones and IK on a separate collection and switch off Deform for them.
8. **Weights.** Automatic Weights, then Limit Total to 4 and Normalize All. For rigid scales, copy the weight of the scale's root to the whole scale so it does not stretch.
9. **Animate.** One Action per clip, named as above, each on its own NLA track. The first and last frame of `idle` must match.
10. **Export.** File → Export → glTF 2.0: Binary, +Y Up, Apply Modifiers, Normals, UVs, Vertex Colors, Skinning, Deformation Bones Only, Animation mode NLA Tracks. Compression off.
11. **Compress, optional.** `gltfpack -i dragon.glb -o dragon.min.glb -cc -kn -km` (the last two options keep bone and material names).
12. **Check** with `npm run dragon:check`, then preview.

## Optimisation

In place:

- Lighter geometry, one refraction ray and simpler liquid on phones and on machines with four cores or fewer.
- Resolution drops when frames run long. Nothing is drawn in hidden tabs or under the phone menu, and in calm mode only when something changes.
- Scales, fins and mane are one instanced draw call each. The body moves in the vertex shader from one small texture.
- The 3D code loads after the page, and everything is released when the scene is closed.

If you need more speed, in this order:

1. Lower the resolution cap in `Stage.resize()` (1.75 on computers, 1.5 on phones). It has the largest effect.
2. Reduce the rows and columns of a scale in `buildScales()`.
3. Lower `clear`, or remove `DISPERSE`, for less work per pixel.
4. Draw `behind` at a third of the size instead of half.
