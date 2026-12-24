// node test-flight.cjs — normal movement inputs, with a successful puzzle answer stub.
const assert = require('node:assert/strict');
const {build, routes, worlds} = require('./levels.js');
const {center, create, step} = require('./physics.js');

function fly(state, saves = []) {
  const {fox, platforms, checkpoint} = state;
  const remaining = platforms.slice(checkpoint + 1);
  const events = {};
  let from = fox.ground;
  function observe(type, platform) {
    events[type] = (events[type] || 0) + 1;
    if (type === 'land') {
      assert.equal(platform.id, from.id + 1, 'expected to visit every island in order');
      from = platform;
    }
    if (type === 'save') saves.push([state.checkpoint, state.stars, state.key]);
    if (type === 'puzzle') state.key = true;
    if (type === 'lost') assert.fail(`fell after island ${from.id} (${from.type})`);
  }

  // Choose inputs at 20 Hz and run fixed-step physics at 120 Hz.
  while (!events.win && state.t < 150) {
    const next = platforms[from.id + 1];
    const missing = from.star != null && !(state.stars & (1 << from.star));
    let dir = 1, jump = false;
    if (missing || (from.type === 'K' && !state.key) || !next) {
      // Walk to the star, puzzle or exit. Some stars require a vertical jump.
      dir = Math.sign(Math.round((center(from) - fox.x) / 40));
      jump = missing && from.type === 'b' && !!fox.ground;
    } else if (fox.ground) {
      jump = from.type !== 'M' && fox.x >= from.x + from.w - 24;
    } else {
      // Aim beyond the hedgehog. Double jump at the apex unless riding an updraft.
      const aim = next.type === 'H' ? next.x + next.w - 28 : center(next);
      if (fox.x >= aim - 28) dir = 0;
      jump = fox.extra && next.type !== 'W' && fox.vy >= 0;
    }
    for (let i = 0; i < 6 && !events.win; ++i) {
      step(state, 1/120, dir, jump && i === 0, observe);
    }
  }
  assert.ok(events.win, `timeout after island ${from.id}`);
  assert.equal(state.stars, 0b111, 'must collect all three stars');
  for (const [event, type] of Object.entries({save:'!', puzzle:'K', spring:'M', wind:'W'})) {
    assert.equal(events[event] || 0, remaining.filter(p => p.type === type).length, event);
  }
  return state.t;
}

let elapsed = 0, restarts = 0;
assert.equal(routes.length, worlds.length * 5);
for (const i of routes.keys()) {
  const level = build(i);
  try {
    const p = level.platforms;
    assert.equal(p[0].type, 'S');
    assert.equal(p.at(-1).type, 'G');
    assert.equal(p.filter(v => v.type === 'K').length, 1);
    assert.deepEqual(p.filter(v => v.star != null).map(v => v.star), [0, 1, 2]);
    for (let j = 1; j < p.length; ++j) {
      assert.ok(p[j].x > p[j-1].x + p[j-1].w, 'overlapping islands');
    }

    const saves = [];
    elapsed += fly(create(level), saves);
    for (const save of saves) {
      fly(create(build(i), ...save));
      restarts++;
    }
  } catch (error) {
    throw new Error(`${i+1} ${level.name}: ${error.message}`, {cause: error});
  }
}
console.log(`${routes.length} courses, ${routes.length * 3} stars, ${restarts} checkpoint restarts passed.`);
console.log(`Simulated traversal excluding puzzles and restarts: ${elapsed.toFixed(1)} s`);
