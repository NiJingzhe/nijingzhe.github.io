# LilDino$aur // nijingzhe.github.io

A personal technical blog with a CRT-inspired homepage and a single-column article feed, built with Vite, React, and TypeScript.

## Development

```bash
npm install
npm run dev
```

## Build & Preview

```bash
npm run build
npm run preview
```

## Structure

- `src/content/posts/*.md` — Markdown articles with YAML frontmatter
- `public/covers/` — Article cover illustrations
- `src/engine/` — ASCII art, CRT optics, asteroid cursor, interactive dino companion, and Web Audio SFX
- `src/utils/markdown.ts` — Browser-safe frontmatter loader, KaTeX math, widget slots, and GFM Markdown renderer
- `src/types/blog.ts` — Shared TypeScript contracts
- `.github/workflows/deploy.yml` — Automated GitHub Pages build & deployment
