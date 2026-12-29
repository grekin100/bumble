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
Implemented instrument milestone:
- 42 selectable built-in synthesized presets across piano, electric keys, guitar-style plucks, strings, pads, plucks, bass and melodic leads. The expanded original palette adds FM metallic bells and glass droplets, cassette-worn electric keys, reverse-choir and opal-choir pads, chorus guitar and ghost-harmonic layers, breathy leads, dusty pianos, Reese and Phantom 808 basses, and warm mallet tones.
- Dedicated Instruments workspace with family filters, preset loading, note audition keys and persistent selected preset. The 42-preset library also supports text search and locally saved favourites.
- Piano Roll audition and melody looping use the selected instrument.
- User-imported audio samples can be loaded as pitched instruments, decoded from the local sample library at app startup, and played across the keyboard with playback-rate transposition from C4. This is a single-sample keyboard instrument, not a multisampled instrument with key zones or velocity layers.
- Shared reverb and delay send paths add space and echoes to instrument voices.
- Drum sequencer pattern is now shared with the main transport, so Play follows the user's saved 16-step pattern rather than a separate hard-coded groove.
- Beat Maker now includes eight synthesized drum voices: kick, snare, closed hat, open hat, clap, rim, tuned percussion and shaker. The additional voices are available in the shared sequencer, main transport and WAV pattern/song render paths.
- Adjustable swing is persisted and applied to off-beat 16th-note drum steps in both live playback and rendered beat WAV exports.
- Sound browser accepts multiple local audio imports, stores the original audio blobs in IndexedDB, and provides per-file preview/removal across reloads on the same device.
- Export creates a `.bumble.json` session snapshot with project settings, selected instrument, arrangement, piano notes and drum pattern; Import validates and restores those settings and patterns. Imported audio binaries are not embedded in the project file because they remain in the device-local sample library.
- The expanded synth engine supports original FM sidebands, stereo-spread detuned unison layers and transient noise shaping for more distinct preset identities. These are still synthesized instruments and emulations, not authentic sampled grand piano, acoustic guitar or violin recordings. Properly licensed sampled instrument packs remain a required quality milestone.

Implemented foundations:
- Responsive PWA studio shell and workspace navigation.
- Web Audio synth voices for note audition, drum voices and a shared song transport that schedules drums and Piano Roll MIDI together against the audio clock.
- Independent stereo mixer buses for drums, instruments, imported samples and recorded vocal takes, each with persisted volume, pan and mute controls.
- Arrangement sample lanes backed by the local sample library; sample clips can be placed on a 16-bar lane and are triggered by the shared multi-bar transport.
- Full 16-bar WAV song rendering combines the repeating drum pattern, Piano Roll MIDI instrument part and placed imported-sample clips, including the current global reverb and tempo-synced delay settings. This is an initial song export, not yet a complete multi-track mixdown of every future track type.
- Piano-roll note sketch with audible note preview and looping melody playback that preserves grid positions and triggers notes sharing a step as simultaneous chords.
- Piano Roll has persistent velocity and note-gate controls, uses the chosen velocity/gate for audition and playback, and exports those values into Standard MIDI note events. Standard MIDI import recovers tempo, natural-note placement, per-note velocity and note duration into the current one-bar grid.
- Sound browser audition previews using built-in synth timbres (not yet a production sample library).
- Editable arrangement clip blocks and add-track interaction.
- Local browser persistence for project name, tempo, mood, piano notes, drum pattern and arrangement.
- Microphone recording through MediaRecorder, with WAV conversion/download where the browser supports decoding. Recorded takes can be auditioned through the vocal mixer bus and saved into the reusable local sample library.
- Master output gain control connected to the Web Audio master bus.

Still required before calling BUMBLE a complete DAW:
- Full multi-track audio/MIDI timeline with clip move, trim, split, automation, independent per-track processing and song-wide export. Current shared transport plays the drum pattern, one Piano Roll MIDI pattern and sample-library clips on the 16-bar arrangement lanes; the legacy decorative instrument/audio lanes are not yet fully connected.
- Real sampled guitar, piano, strings, pads and licensed sound packs; current audition voices are synthesized placeholders.
- Per-note velocity and duration editing, quantization and broader MIDI editing (global Piano Roll velocity and note-gate controls are implemented; imported sharps, per-note durations and longer arrangements are not yet represented in the grid).
- Per-bus mixer channels, pan and mute are implemented for drums, instruments, imported samples and vocal take playback. Global reverb and delay send levels are adjustable and persisted. Individual track channels, configurable per-channel sends, inserts, EQ, compression and automation remain required.
- Mastering chain, loudness analysis, MP3 export and complete mixdown of every future audio/MIDI track type (the initial 16-bar renderer currently combines drums, the Piano Roll part and imported-sample lanes).
- Full IndexedDB project files, versioned project history, backups and cross-device sync (project JSON import/export is implemented; the sample library already uses IndexedDB).

Do not represent roadmap items as complete. Validate each build and test audio behavior in target browsers before release.


### Arrangement clip editing milestone
- Imported sample lanes now support selecting a one-bar clip, moving it left into a free bar, duplicating it into the next free bar and deleting it. Draw toggles placement/removal; Split duplicates a selected sample block into the adjacent bar when free.
- Sample clips remain persisted in the local project arrangement and are used by shared transport and the initial 16-bar WAV renderer. Multi-bar resizing, waveform handles, per-clip fades and automation remain future work.

- Each imported sample lane now has its own persistent volume, pan and mute controls. Live arrangement playback and the initial song WAV renderer both honour these lane settings.

- Piano Roll notes can now be selected individually and given their own velocity and note length. These overrides are stored locally, applied in the melody loop and shared song transport, and included in MIDI export, full-song WAV rendering and project backup/import. Global velocity and gate remain the defaults for notes without overrides.

- Imported sample lanes include source IN/OUT trim controls (normalized start/end positions). The selected source segment is honoured by live clip playback and full-song WAV rendering, alongside per-lane gain, pan and mute. These are lane-level source trims; individual clip-edge drag handles and per-clip fades remain future work.

- Shared transport now clears pending visual playhead callbacks when stopped or restarted, preventing queued UI ticks from appearing after playback has ended.

- Sample lanes also support Solo. Soloing one lane temporarily mutes the other sample lanes in both shared live playback and full-song WAV rendering; mute and solo states are stored with the project.
