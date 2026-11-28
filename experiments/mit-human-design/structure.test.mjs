import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { computeBodygraph } = require('free-human-design');

// Entirely invented gate combinations, not derived from any real birth.
function synthetic(gates, pSunLine = 1, dSunLine = 2) {
  return computeBodygraph({
    personality: [
      { body: 'sun', stream: 'personality', gate: gates[0], line: pSunLine },
      ...gates.slice(1).map((gate, i) =>
        ({ body: 'test_' + i, stream: 'personality', gate, line: 1 }))
    ],
    design: [{ body: 'sun', stream: 'design', gate: gates[0], line: dSunLine }]
  });
}

test('isolated sacral-root channel yields Generator and Sacral authority', () => {
  const chart = synthetic([9, 52]);
  assert.equal(chart.type, 'Generator');
  assert.equal(chart.authority, 'Sacral');
  assert.equal(chart.definition, 'single');
  assert.deepEqual(chart.definedChannels.map(c => c.key), ['9-52']);
  assert.deepEqual(chart.definedCenters, ['sacral', 'root']);
});

test('motor connection to throat changes Generator to Manifesting Generator', () => {
  const chart = synthetic([20, 34]);
  assert.equal(chart.type, 'Manifesting Generator');
  assert.equal(chart.authority, 'Sacral');
});

test('no complete channel yields Reflector, not false defined centers', () => {
  const chart = synthetic([64]);
  assert.equal(chart.type, 'Reflector');
  assert.equal(chart.definition, 'none');
  assert.equal(chart.definedCenters.length, 0);
  assert.equal(chart.openCenters.length, 9);
});

test('two separate channel groups yield split definition and profile', () => {
  const chart = synthetic([9, 52, 17, 62], 2, 5);
  assert.equal(chart.type, 'Generator');
  assert.equal(chart.authority, 'Sacral');
  assert.equal(chart.definition, 'split');
  assert.equal(chart.definitionGroups, 2);
  assert.equal(chart.profile, '2/5');
  assert.deepEqual(chart.definedChannels.map(c => c.key), ['9-52', '17-62']);
});

test('emotional center takes authority precedence over sacral', () => {
  const chart = synthetic([9, 52, 6, 59]);
  assert.equal(chart.authority, 'Emotional (Solar Plexus)');
});
