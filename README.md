# RYUKA

**Where Technology Takes Form.** An engineering portfolio with a real-time 3D dragon that forms out of water.

![The RYUKA dragon coiled through the letters RYUKA](public/og.jpg)

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, Three.js (WebGL 2 with custom shaders), GSAP and Lenis.

## Run it

Needs Node.js 20.9 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run typecheck
```

## Edit it

| What | Where |
| --- | --- |
| Name, email, links, philosophy, expertise | `src/content/site.ts` |
| Case studies | `src/content/work.ts` |
| Colors, type, spacing | `src/styles/tokens.css` |
| Page sections | `src/components/sections/` |
| Buttons, text styles, project cards | `src/components/ui/` |
| Search and sharing details | `src/lib/seo.ts` |
| The opening: timings, droplets, impact points | `src/opening/config.ts`, `src/opening/timelines.ts` |
| Camera positions and the dragon's poses | `src/gl/poses.ts` |
| How the dragon looks, moves and answers; using your own Blender model | [docs/DRAGON.md](docs/DRAGON.md) |
| The dragon's head and legs | `tools/sculpt/`, then `npm run sculpt` |

Add `?gl=off` to the address to see the version for devices without 3D, or `?gl=on` to keep the 3D scene on a slow machine. How performance is handled: [docs/DESIGN.md, section 11](docs/DESIGN.md#11-performance).

Set `NEXT_PUBLIC_SITE_URL` to the site's address when you deploy, so shared links show the preview image.

The design, storyboard and interaction notes are in [docs/DESIGN.md](docs/DESIGN.md).
