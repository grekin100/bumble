# BUMBLE — Product brief

## Product
BUMBLE is a browser-based digital audio workstation (DAW), delivered as an installable Progressive Web App (PWA). It is mobile-first, works in Android browsers and desktop browsers, and is designed to feel like one integrated music studio.

## Audience
Independent musicians and beatmakers creating complete instrumentals and songs on phones, tablets and desktop computers.

## Core jobs
- Start a project quickly and capture a musical idea.
- Browse, audition and load instruments and samples.
- Compose with MIDI, piano roll, chords and automation.
- Program drums and bass patterns.
- Arrange audio and MIDI into a complete song.
- Record vocals and live instruments.
- Mix tracks with inserts, sends and buses.
- Master and export finished audio.

## Creative range
The sound system must support emotional guitar-led melodic music, dark melodic trap, and dreamy melodic rap. These are starting points, not separate modes or restrictions.

## Product principles
- Portrait is optimized for quick creation; landscape reveals the full production surface.
- Keep one integrated project and transport model across specialized workspaces.
- Make the first useful action obvious without hiding professional depth.
- Built-in instruments and effects are the dependable baseline.
- Clearly distinguish working audio features from planned interface surfaces.
- Use original or properly licensed sounds suitable for commercial exports.
- Treat touch, mouse and keyboard as first-class input methods.

## Platform and engineering
- React, TypeScript and Vite for the web application.
- Installable PWA with offline app-shell support.
- Web Audio API for the initial browser audio engine; AudioWorklet for time-critical processing.
- IndexedDB for local projects, presets and user-imported assets.
- Keep audio, project and UI layers separated so a future desktop wrapper or native engine can reuse project formats.

## Current status
Milestone 1: responsive web studio shell and workspace navigation. Production audio, instruments, recording, persistence and export are future milestones and must not be represented as working until implemented and tested.
