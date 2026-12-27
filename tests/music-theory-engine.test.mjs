import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../src/music-theory/content.js';
import { arrangeLearningWorld } from '../src/music-theory/engine-adapter.js';
import { CLAW } from '../src/claw.js';
import { WORLD, distXZ, overlapsChute, topItemAt } from '../src/world.js';

test('each curriculum token is physically reachable with no overlapping pile', () => {
  const missions = STAGES.flatMap(s => s.missions);
  for (const m of missions) {
    const expectedIds = [...new Set(m.choices.map(t => t.id))].sort();
    for (const seed of [1, 42, 9817]) {
      const world = arrangeLearningWorld(m.choices, seed);
      assert.deepEqual(world.items.map(item => item.app.id).sort(), expectedIds, m.id);
      for (const item of world.items) {
        assert.equal(item.state, 'settled', m.id);
        assert.ok(item.x >= CLAW.RAIL.x0 && item.x <= CLAW.RAIL.x1, m.id);
        assert.ok(item.z >= CLAW.RAIL.z0 && item.z <= CLAW.RAIL.z1, m.id);
        assert.ok(!overlapsChute(item.x, item.z), m.id);
        assert.equal(topItemAt(world, item.x, item.z)?.item, item, m.id);
        for (const other of world.items) if (other !== item) {
          assert.ok(distXZ(other.x, other.z, item.x, item.z) >= WORLD.D, m.id);
        }
      }
      const again = arrangeLearningWorld(m.choices, seed);
      const layout = w => w.items.map(({app,x,z,y})=>[app.id,x,z,y]);
      assert.deepEqual(layout(world), layout(again), m.id);
    }
  }
});
