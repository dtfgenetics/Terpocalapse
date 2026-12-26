import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CAMPAIGN_LEVELS, ENEMY_TYPES, TILE } from './game-data.js';

const source = await readFile(new URL('./game-data.js', import.meta.url), 'utf8');
const mapMatch = source.match(/export const MAP=(\[[^;]+\]);/);
assert.ok(mapMatch, 'game-data.js must export the Veg Lab MAP');
const map = JSON.parse(mapMatch[1]);

function validateMapLevel(level, { checkV1Export = false } = {}) {
  const m = level.map;
  assert.ok(Array.isArray(m) && m.length >= 8, `${level.id}: map must contain playable rows`);
  const width = m[0].length;
  assert.ok(width >= 8, `${level.id}: map must contain playable columns`);
  assert.ok(m.every((row) => row.length === width), `${level.id}: every map row must have equal width`);
  assert.ok(m[0].split('').every((tile) => tile === '#'), `${level.id}: top boundary must be sealed`);
  assert.ok(m.at(-1).split('').every((tile) => tile === '#'), `${level.id}: bottom boundary must be sealed`);
  assert.ok(m.every((row) => row[0] === '#' && row[width - 1] === '#'), `${level.id}: side boundaries must be sealed`);

  function locations(marker) {
    const found = [];
    m.forEach((row, y) => {
      [...row].forEach((tile, x) => {
        if (tile === marker) found.push({ x, y });
      });
    });
    return found;
  }

  const doors = locations('D');
  const keys = locations('K');
  const exits = locations('X');
  const secrets = locations('W');
  assert.equal(doors.length, 1, `${level.id}: must have exactly one containment door (D)`);
  assert.equal(keys.length, 1, `${level.id}: must have exactly one keycard marker (K)`);
  assert.equal(exits.length, 1, `${level.id}: must have exactly one extraction marker (X)`);

  const door = doors[0];
  const key = keys[0];
  const exit = exits[0];
  assert.ok(key.x < door.x, `${level.id}: key must be on the player side of containment`);
  assert.ok(exit.x > door.x, `${level.id}: extraction must remain behind the containment door`);
  assert.notEqual(m[door.y][door.x - 1], '#', `${level.id}: door needs a reachable player-side tile`);
  assert.notEqual(m[door.y][door.x + 1], '#', `${level.id}: door needs a reachable containment-side tile`);

  for (let y = 1; y < m.length - 1; y += 1) {
    const tile = m[y][door.x];
    assert.ok(tile === '#' || tile === 'D', `${level.id}: containment bypass at x=${door.x}, y=${y}: found ${tile}`);
  }

  const start = {
    x: Math.floor(level.playerStart.x / TILE),
    y: Math.floor(level.playerStart.y / TILE),
  };
  assert.notEqual(m[start.y][start.x], '#', `${level.id}: player start cannot be inside a wall`);

  function reachable(openDoor, openSecrets) {
    const visited = new Set([`${start.x},${start.y}`]);
    const queue = [start];
    const deltas = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (queue.length) {
      const current = queue.shift();
      for (const [dx, dy] of deltas) {
        const x = current.x + dx;
        const y = current.y + dy;
        if (x < 0 || y < 0 || y >= m.length || x >= width) continue;
        const id = `${x},${y}`;
        if (visited.has(id)) continue;
        const tile = m[y][x];
        if (tile === '#' || (tile === 'D' && !openDoor) || (tile === 'W' && !openSecrets)) continue;
        visited.add(id);
        queue.push({ x, y });
      }
    }
    return visited;
  }

  const lockedReach = reachable(false, false);
  assert.ok(lockedReach.has(`${key.x},${key.y}`), `${level.id}: key must be reachable before containment opens`);
  assert.ok(!lockedReach.has(`${exit.x},${exit.y}`), `${level.id}: exit must stay locked before key door opens`);
  assert.ok(!lockedReach.has(`${door.x + 1},${door.y}`), `${level.id}: player cannot bypass locked door`);

  const openReach = reachable(true, true);
  assert.ok(openReach.has(`${exit.x},${exit.y}`), `${level.id}: exit must be reachable once door opens`);

  for (const wTile of secrets) {
    const adj = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => openReach.has(`${wTile.x + dx},${wTile.y + dy}`));
    assert.ok(adj, `${level.id}: secret panel W at (${wTile.x},${wTile.y}) must be reachable`);
  }

  for (const sp of level.enemySpawns) {
    assert.ok(ENEMY_TYPES[sp.type], `${level.id}: unknown enemy type ${sp.type}`);
    const tx = Math.floor(sp.x / TILE);
    const ty = Math.floor(sp.y / TILE);
    assert.notEqual(m[ty][tx], '#', `${level.id}: enemy ${sp.type} spawned inside wall at (${tx},${ty})`);
    assert.ok(openReach.has(`${tx},${ty}`), `${level.id}: enemy ${sp.type} unreachable at (${tx},${ty})`);
  }

  for (const pk of level.pickups) {
    const tx = Math.floor(pk.x / TILE);
    const ty = Math.floor(pk.y / TILE);
    assert.notEqual(m[ty][tx], '#', `${level.id}: pickup ${pk.id} spawned inside wall at (${tx},${ty})`);
    assert.ok(openReach.has(`${tx},${ty}`), `${level.id}: pickup ${pk.id} unreachable at (${tx},${ty})`);
  }

  for (const hz of level.hazards || []) {
    const tx = Math.floor(hz.x / TILE);
    const ty = Math.floor(hz.y / TILE);
    assert.notEqual(m[ty][tx], '#', `${level.id}: hazard spawned inside wall at (${tx},${ty})`);
  }

  if (checkV1Export) {
    assert.deepEqual(m, map, 'Level 01 map must stay synced with exported MAP');
  }

  return {
    id: level.id,
    size: `${width}x${m.length}`,
    door,
    key,
    exit,
    secrets: secrets.length,
    enemies: level.enemySpawns.length,
    pickups: level.pickups.length,
    hazards: (level.hazards || []).length,
    lockedTiles: lockedReach.size,
    openTiles: openReach.size,
  };
}

const playerStartMatch = source.match(/PLAYER_START=\{x:([\d.]+)\*TILE,y:([\d.]+)\*TILE/);
assert.ok(playerStartMatch, 'PLAYER_START must use tile-relative x/y coordinates');
assert.ok(Array.isArray(CAMPAIGN_LEVELS) && CAMPAIGN_LEVELS.length >= 4, 'Campaign must include at least 4 levels');

const summaries = CAMPAIGN_LEVELS.map((lvl, i) => validateMapLevel(lvl, { checkV1Export: i === 0 }));

const indexHtml = await readFile(new URL('./index.html', import.meta.url), 'utf8');
const mobileGameplayCss = await readFile(new URL('./mobile-gameplay-v2.css', import.meta.url), 'utf8');
const styles = await readFile(new URL('./styles.css', import.meta.url), 'utf8');
assert.match(styles, /\.hub-back,\.sound-toggle\{min-height:44px/);
assert.match(styles, /\.touch-right \.small-action\{height:44px/);
assert.match(styles, /\.touch-right>div:first-child button\{height:44px/);
assert.match(styles, /@media\(forced-colors:active\)/);
assert.match(styles, /outline:3px solid Highlight/);
assert.doesNotMatch(indexHtml, /user-scalable=no|maximum-scale=1/);
const mainJs = await readFile(new URL('./main.js', import.meta.url), 'utf8');
assert.match(indexHtml, /\.\/mobile-gameplay-v2\.css/, 'V1 must load the mobile gameplay spacing layer');
assert.match(mobileGameplayCss, /--terp-mobile-hud-reserve:\s*96px/, 'Mobile layout must reserve at least the 88px canvas HUD band plus spacing');
assert.match(mobileGameplayCss, /\.touch-controls\s*\{[\s\S]*?bottom:\s*calc\(var\(--terp-mobile-hud-reserve\)/, 'Touch controls must sit above the reserved HUD band');
assert.match(mobileGameplayCss, /\.toast\s*\{[\s\S]*?--terp-touch-stack-reserve/, 'Combat toasts must sit above the touch-control stack');
assert.match(mainJs, /const mobileKey=player\.keys\.green\?"GREEN":"---"/, 'Compact mobile HUD must derive visible Green Key state');
assert.match(mainJs, /hudText\(`KEY \$\{mobileKey\}`,135,height-h\+48/, 'Compact mobile HUD must render the key state in the reserved HUD band');

console.log('Terpocalypse campaign topology and mobile HUD layout validated:', {
  levels: summaries,
  mobileHudReserve: '96px'
});
