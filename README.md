# Transfiguration

An interactive pressing of **Parker Raymond Webb**’s *Transfiguration* · fungiflows · [infinitecypher.org](https://infinitecypher.org)

Tap the record or press Play. Drag the tonearm or the waveform to seek. Drag the knobs vertically to adjust the sound, or open **Controls** for the sliders. Double-click a dial to reset it.

## Playback

The stereo master drives the platter, tonearm, waveform and film. The two VU needles respond to the left and right channels after EQ, balance and volume. The film appears inside the spinning record at 3 seconds. The melting mushroom dissolves into the printed label from 8.47 to 9.30 seconds, and the vinyl plays out the rest of the song.

## Hosting and verification

GitHub Pages serves the repository root on `main`. All assets use relative paths. There is no build step. Serve the directory over HTTP to preview it locally.

For a browser check, use Node with Playwright and Chrome available. Run `node tests/playback.cjs <page-url> <dedicated-browser-profile-directory>` using a persistent test profile. The check samples the film aperture, audio meters, seeking, replay and a phone viewport.

The [Fraunces font](assets/OFL.txt) is distributed under the SIL Open Font License.
