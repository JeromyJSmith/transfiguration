# Transfiguration

[Play the collection](https://jeromyjsmith.github.io/transfiguration/) · Parker Raymond Webb · fungiflows · [infinitecypher.org](https://infinitecypher.org)

Fourteen versions of one single, each pressed in a different color. The collection runs 35 minutes and 27 seconds.

## Listening

- Choose a miniature record, then tap the turntable or press Play. The address bar updates to a shareable link for that color.
- Previous and Next switch versions. The circular arrows marked 10 jump ten seconds. Playback advances automatically through the last version. Repeat keeps the current one playing.
- Drag the tonearm or waveform to seek. Turn knobs by dragging vertically, or use **Controls**. Double-click a dial to reset it.
- Tap the mushrooms to enlarge the artwork. The stems grow, the caps open, and spores drift down three times per recording. The animation follows the music when you pause, change pitch, or seek.

## Playback

Each stereo master drives the platter, tonearm, waveform and film. Both VU needles respond to the channels after EQ, balance and volume. The singer appears inside the spinning record at 3 seconds. The mushroom opens before the printed vinyl fades back in from 9.2 to 10.3 seconds.

The player loads the selected audio file. `pressings.js` contains the colors, lengths and 140 measured waveform levels per track. `turntable.js` renders the vinyl and hardware, and `mushrooms.js` draws the sleeve animation.

## Hosting and verification

GitHub Pages serves the repository root on `main`. All assets use relative paths. There is no build step. Serve the directory over HTTP to preview it locally.

With Node, Playwright and Chrome available, run `node tests/playback.cjs <page-url> <dedicated-browser-profile-directory>` using a persistent test profile and the page URL without a track fragment. The check covers all 14 recordings, their vinyl colors, audio meters, waveforms, extended dissolve, track navigation, automatic advance, repeat, mobile playback and three mushroom cycles.

The [Fraunces font](assets/OFL.txt) is distributed under the SIL Open Font License.
