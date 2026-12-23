"use strict";
const el = (id) => document.getElementById(id);
const music = el("music"),
  video = el("aperture"),
  stage = el("equipment");
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const movieStart = 3,
  movieEnd = 10.3,
  fadeLength = 1.1;
const collection = el("collection");
const slug = (track) => track.name.toLowerCase().replaceAll(" ", "-");
const linkedIndex = () =>
  Math.max(
    0,
    pressings.findIndex((track) => slug(track) === location.hash.slice(1)),
  );
let current = linkedIndex(),
  duration = pressings[current].seconds;
let engine;
const state = {
  duration,
  volume: 0.74,
  bass: 0,
  treble: 0,
  balance: 0,
  rate: 1,
  muted: false,
  mono: false,
  left: 0,
  right: 0,
  angle: 0,
};
const dials = {
  volume: {
    label: "Volume",
    min: 0,
    max: 1,
    step: 0.01,
    initial: 0.74,
    format: (v) => Math.round(v * 100) + "%",
  },
  bass: { label: "Bass", min: -12, max: 12, step: 0.5, initial: 0, format: (v) => v + " dB" },
  treble: { label: "Treble", min: -12, max: 12, step: 0.5, initial: 0, format: (v) => v + " dB" },
  balance: {
    label: "Balance",
    min: -1,
    max: 1,
    step: 0.02,
    initial: 0,
    format: (v) => (v === 0 ? "Center" : Math.round(Math.abs(v) * 100) + (v < 0 ? " L" : " R")),
  },
  rate: {
    label: "Pitch",
    min: 0.75,
    max: 1.25,
    step: 0.005,
    initial: 1,
    format: (v) => Number(((v - 1) * 100).toFixed(1)) + "%",
  },
};
const fmt = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
music.preservesPitch = false;
music.webkitPreservesPitch = false;
video.muted = true;
function message(text) {
  el("error").textContent = text;
  el("error").hidden = !text;
}
let graph;
function audioGraph() {
  const context = new AudioContext();
  const input = context.createMediaElementSource(music);
  const bass = context.createBiquadFilter(),
    treble = context.createBiquadFilter();
  bass.type = "lowshelf";
  bass.frequency.value = 165;
  treble.type = "highshelf";
  treble.frequency.value = 4200;
  const mode = context.createGain(),
    pan = context.createStereoPanner(),
    output = context.createGain();
  mode.channelCountMode = "explicit";
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 3;
  limiter.ratio.value = 10;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.12;
  input.connect(bass).connect(treble).connect(mode).connect(pan).connect(output).connect(limiter);
  limiter.connect(context.destination);
  const split = context.createChannelSplitter(2);
  limiter.connect(split);
  const meters = [0, 1].map((ch) => {
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    split.connect(analyser, ch);
    const data = new Float32Array(analyser.fftSize);
    return function readMeter() {
      analyser.getFloatTimeDomainData(data);
      let energy = 0;
      for (let i = 0; i < data.length; i++) energy += data[i] * data[i];
      return clamp((10 * Math.log10(energy / data.length + 1e-10) + 34) / 25, 0, 1);
    };
  });
  function apply() {
    const ramp = (param, value) => param.setTargetAtTime(value, context.currentTime, 0.015);
    ramp(bass.gain, state.bass);
    ramp(treble.gain, state.treble);
    ramp(pan.pan, state.balance);
    ramp(output.gain, state.muted ? 0 : state.volume);
    mode.channelCount = state.mono ? 1 : 2;
  }
  apply();
  return { context, apply, meters };
}

let draw,
  lastUpdate = 0,
  activeFrame = 0;
const wave = el("wave").getContext("2d");
function waveform(progress) {
  const width = 1400,
    cursor = 12 + progress * (width - 24);
  wave.clearRect(0, 0, width, 130);
  wave.lineWidth = 5;
  wave.lineCap = "round";
  const waveAmplitudes = pressings[current].wave;
  waveAmplitudes.forEach((amp, i) => {
    const x = 12 + (i * (width - 24)) / (waveAmplitudes.length - 1);
    const height = Math.max(1.5, amp * 0.053);
    wave.strokeStyle = x < cursor ? "#fff0cb" : "#e7a246";
    wave.beginPath();
    wave.moveTo(x, 65 - height);
    wave.lineTo(x, 65 + height);
    wave.stroke();
  });
  wave.fillStyle = "#ffeac2";
  wave.beginPath();
  wave.arc(cursor, 65, 13, 0, Math.PI * 2);
  wave.fill();
}

function syncFilm(t, force = false) {
  if (video.readyState === 0 || video.error) return;
  if (t < movieStart || t >= movieEnd) {
    if (!video.paused) video.pause();
    if (t < movieStart && video.currentTime > 0.05) video.currentTime = 0;
    return;
  }
  const wanted = t - movieStart;
  if (force || (!video.seeking && Math.abs(video.currentTime - wanted) > 0.1)) video.currentTime = wanted;
  if (video.playbackRate !== state.rate) video.playbackRate = state.rate;
  if (music.paused) video.pause();
  else if (video.paused && !video.ended) video.play().catch(() => {});
}
function requestDraw() {
  if (!activeFrame) activeFrame = requestAnimationFrame(paint);
}
function paint(now) {
  activeFrame = 0;
  const t = clamp(music.currentTime, 0, duration),
    playing = !music.paused;
  const delta = clamp((now - lastUpdate) / 1000, 0.001, 0.2);
  lastUpdate = now;
  syncFilm(t);
  state.movieVisible =
    video.readyState >= 2 && !video.error && Math.abs(video.currentTime - (t - movieStart)) < 0.25;
  const brakeTime = Math.max(0, t - (duration - 1.2));
  const turns = (t - (brakeTime * brakeTime) / 2.4) / 1.8;
  state.angle = (turns % 1) * Math.PI * 2;
  ["left", "right"].forEach((ch, i) => {
    const next = graph && playing ? graph.meters[i]() : 0;
    state[ch] += (next - state[ch]) * (1 - Math.exp(-delta / (next > state[ch] ? 0.045 : 0.16)));
  });
  if (draw) draw(t, state);
  const angle = 0.055 + (0.234 * t) / duration;
  const x = 846 - 214 * Math.cos(angle) - 533 * Math.sin(angle);
  const y = 485 - 214 * Math.sin(angle) + 533 * Math.cos(angle);
  needle.style.left = x / 9.41 + "%";
  needle.style.top = y / 16.72 + "%";
  needle.setAttribute("aria-valuenow", t.toFixed(1));
  needle.setAttribute("aria-valuetext", fmt(t));
  el("seek").value = t;
  el("elapsed").textContent = fmt(t);
  el("seek").setAttribute("aria-valuetext", fmt(t));
  waveform(t / duration);
  if (playing || state.left + state.right > 0.004) requestDraw();
}
function seek(time) {
  music.currentTime = clamp(time, 0, duration);
  syncFilm(music.currentTime, true);
  requestDraw();
}
function versionName(track) {
  return track.name + (track.remaster ? " · Remastered" : "");
}
function number(index) {
  return String(index + 1).padStart(2, "0");
}

function buildCollection() {
  for (const [i, track] of pressings.entries()) {
    const button = document.createElement("button");
    button.type = "button";
    button.title = "Version " + number(i) + " · " + versionName(track) + " · " + fmt(track.seconds);
    button.setAttribute("aria-label", button.title);
    const mini = document.createElement("canvas");
    mini.width = mini.height = 112;
    mini.setAttribute("aria-hidden", "true");
    engine.drawPreview(mini, track.color);
    button.appendChild(mini);
    button.onclick = () => {
      if (current !== i) selectTrack(i);
    };
    button.onkeydown = (event) => {
      const keys = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: pressings.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      selectTrack(keys[event.key]);
      collection.children[current].focus({ preventScroll: true });
    };
    collection.appendChild(button);
  }
}

// A single media element keeps the same signal path, EQ and meters across sides.
function selectTrack(index, resume = !music.paused, updateLink = true) {
  if (!engine) return;
  current = (index + pressings.length) % pressings.length;
  const track = pressings[current];
  music.pause();
  video.pause();
  if (video.readyState) video.currentTime = 0;
  state.movieVisible = false;
  state.left = state.right = 0;
  duration = state.duration = track.seconds;
  needle.setAttribute("aria-valuemax", duration);
  el("seek").max = duration;
  el("total").textContent = fmt(duration);
  el("number").textContent = "Version " + number(current) + " / " + pressings.length;
  el("pressing").textContent = versionName(track);
  el("art-version").textContent = number(current) + " · " + versionName(track);
  Array.from(collection.children).forEach((button, i) => {
    button.setAttribute("aria-pressed", i === current);
  });
  engine.setColor(track.color);
  if (updateLink && location.protocol !== "file:") history.replaceState(null, "", "#" + slug(track));
  message("");
  music.defaultPlaybackRate = state.rate;
  music.src = track.src;
  music.load();
  music.playbackRate = state.rate;
  if ("mediaSession" in navigator && window.MediaMetadata) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: "Transfiguration · " + versionName(track),
      artist: "Parker Raymond Webb",
      album: "Transfiguration",
      artwork: [{ src: "assets/mushrooms.webp", type: "image/webp" }],
    });
  }
  transportState();
  if (resume) toggle();
}

async function toggle() {
  if (!draw) return;
  if (!music.paused) {
    music.pause();
    video.pause();
    return;
  }
  if (music.ended || music.currentTime >= duration - 0.01) seek(0);
  const requested = current;
  try {
    if (!graph) graph = audioGraph();
    const ready = graph.context.resume();
    await Promise.all([ready, music.play()]);
    message("");
  } catch (error) {
    if (current === requested && error.name !== "AbortError")
      message(
        error.name === "NotAllowedError"
          ? "Press Play to start this version."
          : "Playback failed. Press Play to retry or choose another version.",
      );
  }
}
function transportState() {
  const name = music.paused ? "Play" : "Pause";
  el("playIcon").setAttribute("d", music.paused ? "M10 6 26 16 10 26Z" : "M10 6h3v20h-3zM19 6h3v20h-3z");
  el("art-play").querySelector("path").setAttribute("d", el("playIcon").getAttribute("d"));
  for (const button of [el("play"), el("art-play"), recordButton, motor]) {
    button.setAttribute("aria-label", name);
    if (button === el("play") || button === el("art-play")) button.title = name;
  }
  if (music.paused) video.pause();
  requestDraw();
}

function refresh() {
  for (const [key, dial] of Object.entries(dials)) {
    const value = state[key];
    const text = dial.format(value);
    for (const input of document.querySelectorAll('[data-level="' + key + '"]')) {
      input.value = value;
      input.style.setProperty("--amount", (100 * (value - dial.min)) / (dial.max - dial.min) + "%");
      input.setAttribute("aria-valuetext", text);
    }
    dial.output.textContent = text;
    dial.knob.setAttribute("aria-valuenow", String(value));
    dial.knob.setAttribute("aria-valuetext", text);
  }
  el("soundIcon").setAttribute(
    "d",
    state.muted || state.volume === 0 ? "M21 12l8 8m0-8-8 8" : "M21 11q6 5 0 10m4-14q10 9 0 18",
  );
  el("mute").setAttribute("aria-pressed", state.muted);
  el("mute").title = state.muted ? "Unmute" : "Mute";
  document.querySelector('[data-switch="Mute"]').setAttribute("aria-label", el("mute").title);
  el("mono").textContent = state.mono ? "Mono" : "Stereo";
  el("mono").setAttribute("aria-pressed", state.mono);
  if (music.playbackRate !== state.rate) music.playbackRate = state.rate;
  if (graph) graph.apply();
  requestDraw();
}
function setValue(key, v) {
  const d = dials[key];
  state[key] = Number(clamp(Math.round(v / d.step) * d.step, d.min, d.max).toFixed(3));
  if (key === "volume") state.muted = false;
  refresh();
}
function mute() {
  if (!state.volume) setValue("volume", 0.74);
  else state.muted = !state.muted;
  refresh();
}
function mono() {
  state.mono = !state.mono;
  refresh();
}
function reset() {
  for (const [key, d] of Object.entries(dials)) state[key] = d.initial;
  state.muted = state.mono = false;
  refresh();
}
function tooltip(target, text) {
  const tip = el("tip"),
    area = el("console").getBoundingClientRect();
  const box = target.getBoundingClientRect();
  tip.textContent = text;
  const left = clamp(
    box.left + box.width / 2 - area.left - tip.offsetWidth / 2,
    6,
    area.width - tip.offsetWidth - 6,
  );
  tip.style.left = left + "px";
  tip.style.top = Math.max(5, box.top - area.top - tip.offsetHeight - 7) + "px";
  tip.classList.add("show");
}
const hideTip = () => el("tip").classList.remove("show");
function target(label, x, y, w, h, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "target";
  Object.assign(button.style, {
    left: x / 9.41 + "%",
    top: y / 16.72 + "%",
    width: w / 9.41 + "%",
    height: h / 16.72 + "%",
  });
  button.setAttribute("aria-label", label);
  if (action) {
    button.dataset.switch = label;
    button.addEventListener("click", action);
    button.onpointerenter = (ev) => {
      if (ev.pointerType === "mouse") tooltip(button, button.getAttribute("aria-label"));
    };
  }
  button.onpointerleave = hideTip;
  button.onblur = hideTip;
  stage.appendChild(button);
  return button;
}
function makeDial(key, x, y, w, h = w) {
  const needleMode = key === "needle";
  const d = needleMode ? { label: "Needle", min: 0, max: duration, step: 1, format: fmt } : dials[key];
  const knob = target(d.label, x, y, w, h);
  if (key === "rate") knob.style.borderRadius = "3px";
  if (!needleMode) d.knob = knob;
  knob.dataset.param = key;
  knob.setAttribute("role", "slider");
  knob.setAttribute("aria-valuemin", d.min);
  knob.setAttribute("aria-valuemax", d.max);
  const read = () => (needleMode ? music.currentTime : state[key]);
  const set = (v) => (needleMode ? seek(v) : setValue(key, v));
  const show = () => tooltip(knob, d.label + "  " + d.format(read()));
  let start = null;
  knob.onpointerenter = (e) => {
    if (e.pointerType === "mouse") show();
  };
  knob.onfocus = show;
  knob.onpointerleave = () => {
    if (!start) hideTip();
  };
  knob.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    knob.setPointerCapture(e.pointerId);
    start = { x: e.clientX, y: e.clientY, value: read(), resume: needleMode && !music.paused };
    if (start.resume) music.pause();
    if (key === "rate") {
      const pos = (e.clientY - knob.getBoundingClientRect().top) / knob.getBoundingClientRect().height;
      set(1.25 - pos * 0.5);
    }
    show();
  };
  knob.onpointermove = (e) => {
    if (!start) return;
    const dx = e.clientX - start.x,
      dy = start.y - e.clientY;
    if (key === "rate") {
      const box = knob.getBoundingClientRect();
      set(1.25 - (0.5 * (e.clientY - box.top)) / box.height);
    } else if (needleMode) {
      set(start.value + ((dy * 0.58 - dx) * duration) / (stage.clientWidth * 0.185));
    } else set(start.value + ((dx + dy) * (d.max - d.min)) / 170);
    show();
  };
  knob.onlostpointercapture = () => {
    const resume = start?.resume;
    start = null;
    hideTip();
    if (resume && music.paused) toggle();
  };
  knob.ondblclick = () => {
    set(needleMode ? 0 : d.initial);
    show();
  };
  knob.onkeydown = (e) => {
    const step = (e.shiftKey ? 5 : 1) * d.step;
    const actions = {
      ArrowUp: read() + step,
      ArrowRight: read() + step,
      ArrowDown: read() - step,
      ArrowLeft: read() - step,
      Home: d.min,
      End: needleMode ? duration : d.max,
    };
    if (Object.hasOwn(actions, e.key)) {
      e.preventDefault();
      set(actions[e.key]);
      show();
    }
  };
  return knob;
}
const recordButton = target("Play", 389, 767, 749, 766, toggle);
delete recordButton.dataset.switch;
recordButton.onpointerenter = null;
const motor = target("Play", 63, 1134, 84, 85, toggle);
target("Mute", 133, 1578, 56, 56, mute);
target("Stereo / mono", 190, 1578, 50, 50, mono);
target("Reset pitch", 861, 1136, 65, 65, () => setValue("rate", 1));
target("Cue from start", 850, 453, 113, 167, () => seek(0));
makeDial("volume", 171, 1479, 117);
makeDial("bass", 719, 1494, 91);
makeDial("treble", 820, 1494, 91);
makeDial("balance", 68, 433, 99);
makeDial("rate", 893, 975, 67, 211);
const needle = makeDial("needle", 608, 1012, 124, 111);
el("volume").dataset.level = "volume";
el("volume").oninput = (e) => setValue("volume", +e.target.value);
for (const [key, d] of Object.entries(dials)) {
  const label = document.createElement("label"),
    input = document.createElement("input");
  Object.assign(input, { type: "range", min: d.min, max: d.max, step: d.step });
  input.dataset.level = key;
  input.oninput = () => setValue(key, +input.value);
  const title = document.createElement("span");
  title.textContent = d.label;
  d.output = document.createElement("output");
  label.append(title, input, d.output);
  el("sliders").appendChild(label);
}
// Move the live canvas into the enlarged view, keeping one clock and one renderer.
for (const key of ["previous", "play", "next"]) {
  const copy = el(key).querySelector("svg").cloneNode(true);
  copy.querySelector("path").removeAttribute("id");
  el("art-" + key).appendChild(copy);
  el("art-" + key).onclick = () => el(key).click();
}
el("artwork").onclick = () => {
  el("large-art").appendChild(el("illustration"));
  el("lightbox").showModal();
};
el("close-art").onclick = () => el("lightbox").close();
el("lightbox").onclose = () => el("artwork").appendChild(el("illustration"));
el("lightbox").onclick = (e) => {
  if (e.target === el("lightbox")) el("lightbox").close();
};
el("play").onclick = toggle;
el("previous").onclick = () => selectTrack(current - 1);
el("next").onclick = () => selectTrack(current + 1);
window.addEventListener("hashchange", () => {
  const index = linkedIndex();
  if (index !== current) selectTrack(index, !music.paused, false);
});
music.addEventListener("ended", () => {
  if (music.ended && !music.loop && current + 1 < pressings.length) selectTrack(current + 1, true);
});
if ("mediaSession" in navigator) {
  for (const [action, step] of [
    ["previoustrack", -1],
    ["nexttrack", 1],
  ]) {
    try {
      navigator.mediaSession.setActionHandler(action, () => selectTrack(current + step));
    } catch {
      /* System track buttons are optional. */
    }
  }
}
el("back").onclick = () => seek(music.currentTime - 10);
el("forward").onclick = () => seek(music.currentTime + 10);
el("loop").onclick = () => {
  music.loop = !music.loop;
  el("loop").setAttribute("aria-pressed", music.loop);
};
el("mute").onclick = mute;
el("mono").onclick = mono;
el("reset").onclick = reset;
el("controls").onclick = () => el("settings").showModal();
el("close").onclick = () => el("settings").close();
el("settings").onclick = (e) => {
  const box = el("settings").getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
    el("settings").close();
};
el("seek").oninput = (e) => seek(+e.target.value);
for (const event of ["play", "pause", "ended", "seeked"]) music.addEventListener(event, transportState);
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && !e.repeat && !el("settings").open && !e.target.closest("button, a")) {
    e.preventDefault();
    toggle();
  }
});
const plate = new Image(),
  art = new Image();
plate.src = "assets/deck.webp";
art.src = "assets/record.webp";
video.addEventListener("loadeddata", requestDraw);
video.addEventListener("seeked", requestDraw);
music.addEventListener("error", () => message("Couldn't load the song. Reload the page to try again."));
const illustration = el("illustration");
Promise.all([plate.decode(), art.decode(), illustration.decode()])
  .then(() => {
    engine = window.turntableEngine(el("deck"), plate, art, illustration, movieStart, movieEnd, fadeLength);
    draw = engine.draw;
    buildCollection();
    selectTrack(linkedIndex(), false, false);
    el("artwork").disabled = false;
    el("play").disabled = false;
    refresh();
  })
  .catch((error) => {
    console.error(error);
    message("The record artwork could not be loaded.");
  });
