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
    dataset: {},
    style: {},
    classList: {
      add: (...c) => c.forEach((k) => classSet.add(k)),
      remove: (...c) => c.forEach((k) => classSet.delete(k)),
      toggle: (k, force) => (force === undefined ? (classSet.has(k) ? classSet.delete(k) : classSet.add(k)) : (force ? classSet.add(k) : classSet.delete(k))),
      contains: (k) => classSet.has(k),
    },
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

const winListeners = new Map();
const doc = {
  hidden: false,
  pointerLockElement: null,
  body: makeEl("body"),
  getElementById: getEl,
  querySelectorAll: () => [],
  createElement: () => makeEl("created"),
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
  exitPointerLock: () => {},
};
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
assert.equal(snap.schemaVersion, 1);
assert.equal(snap.lifecycle, "menu");
assert.equal(snap.player.hp, 100);
assert.equal(snap.player.maxHp, 100);
assert.equal(snap.enemies.length, gameData.ENEMY_SPAWNS.length);
assert.equal(snap.pickups.length, gameData.PICKUPS.length);
assert.ok(Object.isFrozen(snap), "root snapshot must be frozen");
assert.ok(Object.isFrozen(snap.player), "player snapshot must be frozen");
assert.ok(Object.isFrozen(snap.enemies), "enemies array must be frozen");
assert.ok(Object.isFrozen(snap.objective), "objective snapshot must be frozen");
assert.throws(() => { snap.player.hp = 999; }, TypeError, "mutating snapshot must fail");
assert.equal(win.__DTF_TERPOCALYPSE_STATE__.gameId, "terpocalypse");

// Ensure no private authority/answer fields leak into snapshot
const keys = JSON.stringify(snap).toLowerCase();
for (const forbidden of ["secret", "token", "answer", "password", "auth"]) {
  assert.equal(keys.includes(forbidden), false, `snapshot should not expose ${forbidden}`);
}

// Transition into playing mode via startButton click and verify live snapshot updates
getEl("startButton")._dispatch("click");
const playing = win.getTerpocalypseStateSnapshot();
assert.equal(playing.lifecycle, "playing");
assert.equal(playing.door.open, false);
assert.equal(playing.objective.extractionReady, false);
assert.ok(["idle", "chase", "windup", "dead"].includes(playing.enemies[0].state));

console.log("Terpocalypse V1 state snapshot smoke test passed:", {
  schemaVersion: playing.schemaVersion,
  lifecycle: playing.lifecycle,
  enemies: playing.enemies.length,
  pickups: playing.pickups.length,
  threatsRemaining: playing.objective.threatsRemaining,
});
