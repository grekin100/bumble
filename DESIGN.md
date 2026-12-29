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
- Portrait: vertically stacked, scrollable quick-creation surface with bottom navigation.
- Landscape: persistent side rail and a wider work area for multi-panel editing.
- Specialized workspaces share a common top-level project identity and navigation.
- Panels use rounded corners, subtle borders and clear density changes between overview and detailed editing.

## Typography
Use the Android system sans-serif family. Studio labels are compact and tracked; project names and workspace titles are stronger and larger. Keep functional values legible at phone scale.

## Interaction
- Navigation remains consistent across workspaces.
- Touch targets should remain comfortable on phones.
- No decorative transport control may imply real playback before the audio engine exists.
- Use clear disabled or planned states for capabilities not yet implemented.

## Responsive behavior
Reflow rather than simply scale the interface. Portrait prioritizes one-column flow; landscape uses a side rail and multi-column work surfaces. Avoid clipped controls and hidden primary actions.

## Current implementation note
This document describes the intended design language and the first shell. The first build is a starting implementation and still requires device capture, accessibility review and Android build verification.
