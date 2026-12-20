import assert from 'node:assert/strict';
import fs from 'node:fs';

const main = fs.readFileSync('prototypes/web-fps/main.js', 'utf8');

assert.match(main,/canvas\.addEventListener\("mousedown",e=>\{if\(e\.button!==0\|\|document\.hidden\|\|mode==="menu"\)return;/,
  'desktop primary fire is scoped to the visible active game canvas');
assert.doesNotMatch(main, /(?:^|;)addEventListener\("mousedown"/,
  'window-level mouse input must not fire weapons on UI controls');

assert.match(
  main,
  /addEventListener\("keydown",e=>\{keysDown\.add\(e\.code\);if\(e\.repeat\)return;/,
  'repeated keydown events must not retrigger pause, interact, special, or weapon-selection actions'
);

console.log('Terpocalypse V1 desktop input scope contract passed.');
