# BUMBLE

**BUMBLE** is an Android-first digital audio workstation for composing, beat-making, recording, sound design, mixing and mastering.

## Project direction
- Portrait mode for quick ideas and mobile creation.
- Landscape mode for detailed production.
- One integrated studio with dedicated full-screen workspaces.
- Three supported creative directions: emotional guitar-driven music, dark melodic trap, and dreamy melodic rap.
- Built-in instruments and effects first; extensible sound library and desktop support later.

## Current milestone
The first implementation establishes the native Android app shell and responsive studio interface. Audio playback, recording, instruments, effects and project persistence are planned as subsequent milestones; the current interface does not claim to produce audio yet.

## Open the project
Open this repository as an Android project in Android Studio with Android SDK 35 installed. Allow Gradle to sync, then run the **app** configuration on an Android device or emulator.

## Planned engineering sequence
1. Native studio shell and responsive workspaces.
2. Project/session model and save/restore.
3. Low-latency audio foundation using Android Oboe through the NDK.
4. MIDI, piano roll, drum sequencer and built-in instruments.
5. Recording, sample editing, mixer, effects and export.
6. Desktop audio backend and shared project format.

## Package
`com.bumble.studio`
