# RYUKA design documentation

**Where Technology Takes Form.** Everything described here is built; file names point to the implementation.

## 1. Art direction

One idea runs through the site: **a dragon forms out of water, and the visitor travels along its body.** The dragon is not decoration placed behind sections. Each chapter is a different place on it.

| Theme | What it means | Where it shows |
| --- | --- | --- |
| Water | Fluidity, adaptability | Number that turns to droplets, opening rings, floating droplets, ripples under the pointer, page transition, caustic light on the scales |
| Dragon | Strength, identity | Wordmark scene, every chapter's camera position, contact ring |
| Technology | Engineering, precision | Procedural geometry, line drawings that explain each project, plain factual writing |

Principles:

- **Photographed, not rendered as a game.** Long lens, low key, one overhead panel for silver and one narrow ice-blue strip for the edge. No glow without a reason.
- **An eastern dragon.** A long body that behaves like a current. It is an original sculpt, not a stock model.
- **Editorial calm.** One statement per screen, large type, wide margins, few boxes.
- **The mark is the idea.** A drop of water whose highlight is the slit of a dragon's eye. The opening is made of the same water.

## 2. Color

| Token | Value | Use |
| --- | --- | --- |
| `--color-void` | `#05070A` | Page ground |
| `--color-ink` | `#0A0E12` | Figure ground |
| `--color-charcoal` | `#141A20` | Raised surfaces |
| `--color-steel` | `#8F9EA9` | Secondary text, hairlines in figures |
| `--color-silver` | `#C6D1D9` | Body text |
| `--color-white` | `#EEF4F7` | Headings |
| `--color-ice` | `#A5DBF5` | Accent text, focus ring |
| `--color-ice-deep` | `#4A9FCB` | Underlines, filled areas in figures |
| `--color-line` | ice at 17 % | Dividers and plate edges |

Ice blue marks the thing to follow: a link, the data in a figure, a signal on a whisker. It is never a background.
On `--color-void`, all four text colors exceed WCAG AA (4.5:1). Text over the dragon always has a dark gradient behind it.

## 3. Typography

| Role | Face | Size |
| --- | --- | --- |
| Statement | Marcellus | `clamp(2.5rem, 1.2rem + 5.2vw, 6.25rem)` / 1.03 |
| Title | Marcellus | `clamp(2.1rem, 1.3rem + 3vw, 4.25rem)` / 1.06 |
| Lede | Zalando Sans | `clamp(1.0625rem, …, 1.375rem)` / 1.55 |
| Body | Zalando Sans | 1.0625rem / 1.65 |
| Small | Zalando Sans | 0.875rem |

Marcellus has flared strokes, as if cut in stone, and gives the name its weight. Zalando Sans is neutral and stays out of the way. Both are self-hosted through `next/font`.

## 4. Design system

- **Space:** `gutter` (page margin), `gap` (between related blocks), `chapter` (between sections).
- **Shape:** a drop on its side, with three round corners and one near-square. Used for the button and the project plates only.
- **Motion curve:** `ease-flow`, `cubic-bezier(.2, .7, .1, 1)`: quick to leave, long to settle.
- **Controls:** button (silver, fills with ice from its point), link (ice underline), text button, switch. All are at least 44 px tall.
- **Figures:** silver lines are structure; ice is what the drawing follows.

The tokens are a Tailwind CSS 4 theme in `src/styles/tokens.css`, so each one is also a class: `text-ice`, `px-gutter`, `font-display`, `ease-flow`. Components are styled with those classes.

| File in `src/styles` | Holds |
| --- | --- |
| `tokens.css` | Colors, type, space, breakpoints |
| `base.css` | Page defaults, focus ring, hidden scroll bar |
| `utilities.css` | The drop shape, plates, dark gradients behind text |
| `stage.css` | Loading and opening states, still image |
| `figure.css` | Project drawings |

## 5. Sitemap

```
/                          Home
  #philosophy              About and engineering philosophy
  #expertise               Four disciplines
    #systems  #applications  #ai  #bots
  #work                    Selected work
  #contact                 Contact
/work/hinata               System Development
/work/github-repo-scan     Application Development
/work/sakiyomi             AI & Automation
/work/work-hours-bot       Bots & Integrations
```

## 6. Layouts

Desktop (from 768 px): text keeps to the left, the dragon to the right.

```
HERO                                DISCIPLINE
┌──────────────────────────────┐   ┌──────────────────────────────┐
│ ◆ RYUKA         nav nav nav  │   │ ◆ RYUKA         nav nav nav  │
│      ╭────body────╮          │   │ The eye                      │
│  R  Y  U  K  A     │         │   │ AI & Automation     ╱ horns  │
│  ╰──body──╯  ◄ head ┘        │   │ text                ◉ eye    │
│ Where Technology   text      │   │ ───────────         scales   │
│ Takes Form.        [button]  │   │ link                         │
└──────────────────────────────┘   └──────────────────────────────┘
WORK                                CONTACT
┌──────────────────────────────┐   ┌──────────────────────────────┐
│ Selected work                │   │ Bring the problem.   ╭────╮  │
│ ╭ text        │   figure   ╮ │   │ We’ll find its form. │ring│  │
│ ╭ figure      │     text   ╮ │   │ address  [button]    ╰──◄─╯  │
└──────────────────────────────┘   └──────────────────────────────┘
```

Phone: the camera has its own set of shots. The dragon takes the upper half, the text the lower.

```
┌──────────┐  ┌──────────┐  ┌──────────┐
│◆     Menu│  │◆     Menu│  │◆     Menu│
│ ╭─body─╮ │  │  scales  │  │  ╭────╮  │
│ R Y U K A│  │   ◉      │  │  │ring│  │
│  head    │  │──────────│  │  ╰──◄─╯  │
│ tagline  │  │ The eye  │  │ Bring the│
│ [button] │  │ AI & …   │  │ problem. │
└──────────┘  └──────────┘  └──────────┘
```

## 7. Animation storyboard

| Time | Screen | Implementation |
| --- | --- | --- |
| Loading | Black screen. A silver number climbs from `00%` to `100%` with real progress: fonts, 3D code, model bytes, shader compilation. A faint light behind it grows with the number; dust drifts. No minimum time | `opening/LoadingScreen.tsx`, `progress.ts` |
| 0 – 0.9 s | The digits turn liquid, and droplets condense exactly where their ink stood | `ink.ts`, `timelines.ts` |
| 0.8 – 3 s | Droplets float apart in depth and thin out. The screen is black, but every droplet refracts the hero scene behind it, upside down | `gl/openingDrops.ts` |
| 0.8 – 4 s | Unseen except inside the droplets, the scales gather and the letters surface | `formed()` in `glsl.ts`, `wordmark.ts` |
| 3 – 3.5 s | The last five droplets fall towards the visitor and break on the lens | `IMPACTS` in `config.ts` |
| 3 – 4.9 s | Rings of water spread from the five impacts, flow together and uncover the hero | `RINGS` in `pipeline.ts` |
| 3.7 s | Header, tagline and buttons arrive | `ryuka:opened` |
| 5 s | A pulse of light runs from head to tail. The dragon is awake | `Stage.wake` |
| Scroll | Hero → flank → study → spine → scales → eye → whiskers → distance → ring | `poses.ts` |
| Page change | Dark water rises over the page, then drains upward | `Transition.tsx` |

The full opening plays on a first arrival at the top of the home page. A repeat visit in the same tab, or a link straight to a case study, goes from the number directly to the rings. All timings are in `src/opening/config.ts` and `timelines.ts`.

| Situation | What happens |
| --- | --- |
| Visitor scrolls, clicks or presses a key | The opening runs four times faster |
| Reduced motion, or motion paused | No droplets or rings: a 0.6 s cross-fade |
| Phone, or four or fewer cores | 170 droplets instead of 420, one refraction ray instead of three, lighter models |
| Frames run slow | Resolution drops after 16 frames. After 8 s the opening hurries, after 10 s it ends |
| A model download fails | One retry, then the still image |
| No progress for 12 s, or 45 s in total | The still image, and the page opens |
| No WebGL, or the context is lost | The still image, and the page opens |
| Scripts never arrive | After 15 s the plain page shows |

When the opening ends, its droplets, timelines and listeners are removed and the loading screen leaves the page. Drawing stops in hidden tabs, under the phone menu and, in calm mode, whenever nothing changes.

## 8. Components

```
app/layout
├─ Experience            canvas, pointer, scroll-to-camera link
│   ├─ opening/Opening   loading → water → hero, and all cleanup
│   │   ├─ LoadingScreen number, light, dust
│   │   └─ src/opening   config, progress, ink sampling, GSAP timelines
│   └─ gl/Stage          clock, camera, quality control
│       ├─ src/dragon    a module of its own, see DRAGON.md
│       ├─ Wordmark      struck-silver letters
│       ├─ OpeningDrops  instanced water spheres of the opening
│       ├─ Droplets      refracting water in the scene
│       └─ Pipeline      water simulation, bloom, final grade
├─ TransitionProvider    page transition, smooth scroll
│   ├─ Header            navigation, phone menu (native dialog)
│   ├─ page              components/sections, each with data-shot="…"
│   │   └─ components/ui Text, Action, ProjectCard, Tilt
│   ├─ work/[slug]       components/case
│   └─ Footer            motion switch
content/site.ts, work.ts all copy and project facts
lib/seo.ts               titles, share cards, structured data
tools/sculpt             offline sculpting: distance fields → mesh → binary
```

A section chooses its camera with one attribute, `data-shot="eye"`. The page and the 3D scene share only the small interface in `lib/bus.ts`, so each works without the other.

## 9. Interactions

| Input | Response |
| --- | --- |
| Move the pointer or a finger | The eye follows first, then the head, then the neck and front of the body. Droplets part, the water ripples |
| Leave it alone | The dragon breathes, floats, blinks and looks around |
| Point at, focus or touch a discipline or a project | Its part of the dragon answers: light runs down the spine, a wave lifts the scales, the pupil opens, or the whiskers reach out |
| Click or tap empty space | Ripple, and a pulse of light along the body |
| “Wake the dragon” | The same pulse, for keyboard users |
| Scroll | The camera moves between shots, and fast scrolling carries the body along. Normal scrolling is never blocked |
| Hover a project card | It leans toward the pointer, a soft light follows, the edge turns to ice and the line in the figure starts to flow. Keyboard focus gives the same light |
| Scroll position | The scroll bar is hidden. The header underlines the current section instead; wheel, touch, keys and links all still scroll |
| “Pause motion” | Stops all ambient movement. The choice is remembered |

## 10. Accessibility

- The canvas is hidden from assistive technology. The name is a real `h1`, and every word is HTML.
- `prefers-reduced-motion` starts the site in calm mode: no undulation, smooth scroll or transitions. The 3D scene redraws only when the view changes.
- Skip link, visible focus, ordered headings, native dialog for the phone menu, labelled progress bar.
- Without WebGL a still image replaces the scene. Without JavaScript all content is visible.

## 11. Performance

**Three versions of the experience**, chosen in `src/lib/device.ts` before any 3D code is downloaded:

| Version | Who gets it | What it is |
| --- | --- | --- |
| Full | Computers with more than four cores | Everything |
| Light | Phones, small windows, four or fewer cores | Lighter geometry, half-size lettering, fewer droplets, 2× smoothing, at most 1.3 million pixels |
| Image | No usable WebGL 2, data saver, or 3D too slow | The still image and the full page. No 3D code or models are downloaded |

If the scene stays below about 11 frames a second at the lowest resolution, or the graphics context is lost, the page switches to the image version by itself. Too slow is remembered for the visit. `?gl=off` shows the image version; `?gl=on` keeps the 3D scene however slow it is.

**Rules the code follows**

- Resolution has a budget (`BUDGET` in `gl/stage.ts`), whatever the screen. It drops when frames run long and is tried again after a few smooth seconds.
- Color buffers use 11/11/10-bit floats, half the memory of half floats. Nothing in the pipeline needs alpha.
- About 30 draw calls a frame. The backdrop is drawn after the dragon, so hidden pixels are never shaded.
- Nothing runs when nothing moves: smooth scrolling and calm mode sleep, the water simulation stops once flat, and drawing stops under the phone menu, under text that covers the scene and in hidden tabs. 120 Hz screens draw every second frame.
- The canvas uses the screen height without browser bars (`lvh`), so a phone does not rebuild its buffers while scrolling.
- Models are downloaded gzipped, side by side with the 3D code. `npm run sculpt` writes both the `.bin` and the `.bin.gz`.
- The still image is served as AVIF or WebP, with a smaller one for phones.
- **Not yet measured:** frame rate on real graphics hardware. Development used software rendering only.
