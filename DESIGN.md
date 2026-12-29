# BUMBLE — Design system

## Visual direction
A dark, tactile music workstation: deep ink surfaces, layered graphite panels, restrained violet as the main creative accent, and cyan for timing, focus and signal feedback. The interface should feel like a piece of studio equipment rather than a generic social or productivity app.

## Color tokens
- Background / Ink: #090B12
- Panel: #121622
- Raised panel: #1A2030
- Hairline: #293145
- Primary accent / Violet: #9B7BFF
- Signal accent / Cyan: #63D9E8
- Primary text: #F4F5FA
- Secondary text: #9AA5B8

## Layout
- Portrait: vertically stacked, scrollable quick-creation surface with bottom navigation and touch-friendly controls.
- Landscape and desktop: persistent left navigation, compact project header and multi-panel production surface.
- Specialized workspaces share one project identity and transport model.
- Panels use restrained corner radii, subtle full borders and clear density changes between overview and detailed editing.
- Reflow structurally at breakpoints; do not simply shrink desktop controls.

## Typography
Use a modern, legible sans-serif UI family. Studio labels are compact and tracked; project names and workspace titles are stronger. Functional values remain legible at phone scale.

## Interaction
- Navigation remains consistent across workspaces.
- Touch targets should remain comfortable on phones; mouse and keyboard remain supported.
- No decorative transport control may imply real playback before the audio engine exists.
- Use clear planned/disabled states for capabilities not yet implemented.
- Honor reduced-motion preferences and visible keyboard focus.

## Responsive behavior
Portrait prioritizes one-column flow and bottom navigation. Wide layouts use a side rail and multi-column work surfaces. Avoid clipped controls, hidden primary actions and horizontal page overflow.

## Current implementation note
The project is a Vite/React TypeScript PWA. The current build includes a browser Web Audio synth/drum foundation, audible piano-roll notes, a looping drum groove, sound audition and imported-sample preview, editable arrangement blocks, local persistence for core session data, microphone take recording with WAV conversion, master output gain and one-bar drum-pattern WAV rendering. These are early production foundations, not a complete DAW. Full multitrack song playback, real sampled instruments, advanced editing, channel mixer/effects, mastering and full project management remain in progress.
