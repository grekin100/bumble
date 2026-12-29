# BUMBLE

**BUMBLE** is a mobile-first music production workstation for composing, beat-making, recording, sound design, mixing and mastering.

## Platform
BUMBLE is a web application built with React, TypeScript and Vite. It is designed for Android and desktop browsers and can be installed as a Progressive Web App (PWA).

## Run locally
- Node.js 22
- `npm install`
- `npm run dev`

Production build: `npm run build`
Preview production build: `npm run preview`

## Cloudflare Pages
- Framework preset: Vite
- Production branch: `main`
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: `/`
- Node.js: 22

Connect Cloudflare Pages to this GitHub repository using Git integration. GitHub remains the source of truth; pushes to `main` trigger deployments.

## Product direction
- Portrait for quick creation; landscape for full production.
- One integrated studio with specialized full-screen workspaces.
- Emotional guitar-driven, dark melodic trap and dreamy melodic rap workflows.
- Built-in instruments and effects, with original or properly licensed sounds.

## Current milestone
Responsive PWA studio shell. Production audio engine, instruments, recording, project persistence, mixer processing and export are planned milestones, not yet implemented.

## Planned engineering sequence
1. Responsive studio interface and navigation.
2. Local project model and IndexedDB save/restore.
3. Web Audio engine and AudioWorklet processing.
4. Piano roll, drum sequencer and built-in instruments.
5. Recording, sample editing, mixer, effects and export.
6. Desktop packaging and expanded sound library.
