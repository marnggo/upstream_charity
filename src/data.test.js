import assert from 'node:assert/strict';
import { allocate, checkAmount, checkEmail, days, goal, parts, raisedNow, sum } from './data.js';

assert.equal(sum(parts.map((p) => p.cost)), goal);
assert.equal(sum(raisedNow), 512000);
assert.equal(sum(days) * 1000, sum(raisedNow));
assert.deepEqual(allocate(raisedNow, 2, 1000), [400000, 71000, 32000, 10000]);
assert.deepEqual(allocate(raisedNow, 1, 180000), [400000, 250000, 32000, 10000]); // spills into nets
assert.equal(sum(allocate(raisedNow, 1, 338000)), goal);
assert.equal(checkAmount('1,600', raisedNow).amount, 1600);
assert.match(checkAmount('20', raisedNow).error, /Add ₱30/);
assert.match(checkAmount('338001', raisedNow).error, /₱338,000/);
for (const bad of ['', '12.5', 'abc', '-60']) assert.ok(checkAmount(bad, raisedNow).error, bad);
assert.equal(checkEmail(' mika@mail.example ').email, 'mika@mail.example');
assert.match(checkEmail('mika@mail').error, /missing its ending/);
for (const bad of ['', 'mika', 'a b@c.com', 'a@b@c.com']) assert.ok(checkEmail(bad).error, bad);
console.log('data ok');
