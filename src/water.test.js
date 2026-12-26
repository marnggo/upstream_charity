import assert from 'node:assert/strict';
import { step } from './water.js';

function drop(hz) {
  const y = new Float32Array(90), v = Float32Array.from(y, (_, i) => 2 * Math.exp(-((i - 45) ** 2) / 30));
  let peak = 0;
  for (let f = 0; f < hz * 4; f++) peak = Math.max(peak, step(y, v, 60 / hz));
  return { peak, end: Math.max(...y.map(Math.abs)) };
}
const slow = drop(60), fast = drop(144);
assert.ok(Math.abs(slow.peak - fast.peak) < 1, 'same height on 60 and 144 Hz screens');
assert.ok(slow.end < 0.5 && fast.end < 0.5, 'calm within four seconds');
console.log('water ok');
process.exit(); // gsap keeps its own timer running
