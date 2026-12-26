import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const runtimeDir = path.resolve(here, "../prototypes/web-fps");
const gameData = await import(`file://${path.join(runtimeDir, "game-data.js")}`);
const mainSource = fs.readFileSync(path.join(runtimeDir, "main.js"), "utf8").replace(/^import[^\n]+\n/, "");

function makeEl(id = "") {
  const listeners = new Map();
  const classSet = new Set();
  return {
    id,
    hidden: false,
    textContent: "",
    innerHTML: "",
    value: "45",
    dataset: {},
    style: {},
    classList: {
      add: (...c) => c.forEach((k) => classSet.add(k)),
      remove: (...c) => c.forEach((k) => classSet.delete(k)),
      toggle: (k, force) => (force === undefined ? (classSet.has(k) ? classSet.delete(k) : classSet.add(k)) : (force ? classSet.add(k) : classSet.delete(k))),
      contains: (k) => classSet.has(k),
    },
    querySelector: () => makeEl("child"),
    querySelectorAll: () => [],
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener: () => {},
    setAttribute: () => {},
    focus: () => {},
    getContext: () => ({
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textAlign: "",
      textBaseline: "",
      fillRect: () => {},
      strokeRect: () => {},
      clearRect: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      arc: () => {},
      ellipse: () => {},
      roundRect: () => {},
      fill: () => {},
      stroke: () => {},
      save: () => {},
      restore: () => {},
      translate: () => {},
      scale: () => {},
      rotate: () => {},
      fillText: () => {},
      measureText: (t) => ({ width: String(t).length * 7 }),
      createLinearGradient: () => ({ addColorStop: () => {} }),
      createRadialGradient: () => ({ addColorStop: () => {} }),
    }),
    getBoundingClientRect: () => ({ width: 1280, height: 720, left: 0, top: 0 }),
    requestPointerLock: () => Promise.resolve(),
    _dispatch: (type, evt = {}) => (listeners.get(type) || []).forEach((fn) => fn(evt)),
  };
}

const elements = new Map();
const getEl = (id) => {
  if (!elements.has(id)) elements.set(id, makeEl(id));
  return elements.get(id);
};

const docListeners = new Map();
const doc = {
  hidden: false,
  pointerLockElement: null,
  body: makeEl("body"),
  getElementById: getEl,
  querySelectorAll: () => [],
  createElement: () => makeEl("created"),
  addEventListener: (t, fn) => {
    if (!docListeners.has(t)) docListeners.set(t, []);
    docListeners.get(t).push(fn);
  },
  removeEventListener: () => {},
  dispatchEvent: () => true,
  exitPointerLock: () => {},
};
const winListeners = new Map();
const win = {
  innerWidth: 1280,
  innerHeight: 720,
  devicePixelRatio: 1,
  document: doc,
  localStorage: { getItem: () => null, setItem: () => {} },
  matchMedia: () => ({ matches: false }),
  addEventListener: (type, fn) => {
    if (!winListeners.has(type)) winListeners.set(type, []);
    winListeners.get(type).push(fn);
  },
  removeEventListener: () => {},
  dispatchEvent: () => true,
  requestAnimationFrame: () => 1,
};

const ctx = vm.createContext({
  ...gameData,
  window: win,
  document: doc,
  performance: { now: () => 1000 },
  navigator: { maxTouchPoints: 0 },
  localStorage: win.localStorage,
  matchMedia: win.matchMedia,
  addEventListener: win.addEventListener,
  removeEventListener: win.removeEventListener,
  dispatchEvent: win.dispatchEvent,
  innerWidth: win.innerWidth,
  innerHeight: win.innerHeight,
  devicePixelRatio: win.devicePixelRatio,
  requestAnimationFrame: win.requestAnimationFrame,
  setTimeout: () => 1,
  clearTimeout: () => {},
  setInterval: () => 1,
  clearInterval: () => {},
  CustomEvent: class CustomEvent { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
  Float32Array,
  Math,
  Set,
  Map,
  Object,
  JSON,
  Array,
  Number,
  String,
  Boolean,
  console,
});

vm.runInContext(mainSource, ctx);

assert.equal(typeof win.getTerpocalypseStateSnapshot, "function", "missing getTerpocalypseStateSnapshot()");
const snap = win.getTerpocalypseStateSnapshot();
assert.ok(snap && typeof snap === "object", "snapshot must be an object");
assert.equal(snap.gameId, "terpocalypse");
assert.equal(snap.levelId, "level_01_the_veg_lab");
assert.equal(snap.readOnly, true);
assert.equal(snap.schemaVersion, 2);
assert.equal(snap.lifecycle, "menu");
assert.equal(snap.level.index, 0);
assert.equal(snap.level.number, 1);
assert.equal(snap.level.total, 4);
assert.equal(snap.player.hp, 100);
assert.equal(snap.player.maxHp, 100);
assert.equal(snap.enemies.length, gameData.CAMPAIGN_LEVELS[0].enemySpawns.length);
assert.equal(snap.pickups.length, gameData.CAMPAIGN_LEVELS[0].pickups.length);
assert.equal(snap.audio.masterOn, true);
assert.equal(snap.audio.musicOn, true);
assert.equal(snap.audio.sfxOn, true);
assert.equal(snap.audio.musicPlaying, false, "music must not run on title menu");
assert.ok(Object.isFrozen(snap), "root snapshot must be frozen");
assert.ok(Object.isFrozen(snap.player), "player snapshot must be frozen");
assert.ok(Object.isFrozen(snap.level), "level snapshot must be frozen");
assert.ok(Object.isFrozen(snap.audio), "audio snapshot must be frozen");
assert.ok(Object.isFrozen(snap.enemies), "enemies array must be frozen");
assert.ok(Object.isFrozen(snap.objective), "objective snapshot must be frozen");
assert.throws(() => { snap.player.hp = 999; }, TypeError, "mutating snapshot must fail");
assert.equal(win.__DTF_TERPOCALYPSE_STATE__.gameId, "terpocalypse");

// Ensure no private authority/credential fields leak into snapshot
const serialized = JSON.stringify(snap).toLowerCase();
for (const forbidden of ["secret", "token", "answer", "password", "auth"]) {
  assert.equal(serialized.includes(forbidden), false, `snapshot should not expose ${forbidden}`);
}

// Start gameplay -> music activates and lifecycle transitions
getEl("startButton")._dispatch("click");
const playing = win.getTerpocalypseStateSnapshot();
assert.equal(playing.lifecycle, "playing");
assert.equal(playing.audio.musicPlaying, true, "music scheduler should activate during gameplay");

// Pause -> music stops cleanly
getEl("pauseToggle")._dispatch("click");
const paused = win.getTerpocalypseStateSnapshot();
assert.equal(paused.lifecycle, "paused");
assert.equal(paused.audio.musicPlaying, false, "music must stop when paused");

// Audio mixer toggles & volume sliders update snapshot cleanly
getEl("musicToggle")._dispatch("click");
assert.equal(win.getTerpocalypseStateSnapshot().audio.musicOn, false);
getEl("sfxToggle")._dispatch("click");
assert.equal(win.getTerpocalypseStateSnapshot().audio.sfxOn, false);
getEl("sfxVolume").value = "65";
getEl("sfxVolume")._dispatch("input");
assert.equal(win.getTerpocalypseStateSnapshot().audio.sfxVolume, 65);
getEl("musicToggle")._dispatch("click");
getEl("sfxToggle")._dispatch("click");

// Load Level 03 (hazards) and Level 04 (Mold Mother boss!)
vm.runInContext("loadLevel(2, false); updateSnapshot();", ctx);
const lvl3 = win.getTerpocalypseStateSnapshot();
assert.equal(lvl3.levelId, "level_03_nutrient_reservoir");
assert.equal(lvl3.level.keyLabel, "GOLD");
assert.equal(lvl3.hazardsCount, 3);
assert.equal(lvl3.stats.hiddenTotal, 1);

vm.runInContext("loadLevel(3, false); updateSnapshot();", ctx);
const lvl4 = win.getTerpocalypseStateSnapshot();
assert.equal(lvl4.levelId, "level_04_mold_mothers_den");
assert.ok(lvl4.boss && lvl4.boss.name === "Mold Mother" && lvl4.boss.maxHp === 460);
assert.equal(lvl4.hazardsCount, 3);

console.log("Terpocalypse V2 campaign & state snapshot smoke test passed:", {
  schemaVersion: lvl4.schemaVersion,
  levelsTotal: lvl4.level.total,
  level3Hazards: lvl3.hazardsCount,
  level4Boss: lvl4.boss.name,
  audioPauseVerified: true,
  deepFrozen: true,
});
