var test = require("node:test");
var assert = require("node:assert");
var Q = require("../js/queue.js");

var MIN = 60000;
var T0 = Date.UTC(2026, 10, 29, 8, 0);

test("enqueue keeps items until they are sent, oldest first", async function () {
  var q = Q.createQueue(Q.memoryStore());
  await q.enqueue("claim", "b", T0 + 1000);
  await q.enqueue("claim", "a", T0);
  var order = [];
  var r = await q.process(function (item) { order.push(item.ref); return Promise.resolve(); }, T0 + 2000);
  assert.deepStrictEqual(order, ["a", "b"]);
  assert.strictEqual(r.sent, 2);
  assert.strictEqual((await q.all()).length, 0);
});

test("offline: failed send keeps the item, stops, and backs off", async function () {
  var q = Q.createQueue(Q.memoryStore());
  await q.enqueue("claim", "a", T0);
  await q.enqueue("claim", "b", T0 + 1);
  var calls = 0;
  var r = await q.process(function () { calls++; return Promise.reject(new Error("offline")); }, T0 + 10);
  assert.strictEqual(calls, 1, "stops after first failure");
  assert.strictEqual(r.failed, 1);
  var items = await q.all();
  assert.strictEqual(items.length, 2);
  assert.strictEqual(items[0].attempts, 1);
  assert.ok(items[0].nextAttemptAt > T0 + 10);

  // too early for a retry of "a"; "b" is still due
  var seen = [];
  await q.process(function (item) { seen.push(item.ref); return Promise.resolve(); }, T0 + 20);
  assert.deepStrictEqual(seen, ["b"]);

  // later, back online: "a" goes through
  await q.process(function (item) { seen.push(item.ref); return Promise.resolve(); }, T0 + 10 * MIN);
  assert.deepStrictEqual(seen, ["b", "a"]);
  assert.strictEqual((await q.all()).length, 0);
});

test("dead-zone bonus is computed at sync time from queue time", async function () {
  var q = Q.createQueue(Q.memoryStore());
  await q.enqueue("claim", "a", T0);
  var bonus = null;
  await q.process(function (item, extras) { bonus = extras.deadZoneBonus; return Promise.resolve(); }, T0 + 95 * MIN);
  assert.strictEqual(bonus, 9);
});

test("removeRef drops queued items of a withdrawn claim", async function () {
  var q = Q.createQueue(Q.memoryStore());
  await q.enqueue("claim", "a", T0);
  await q.enqueue("claim", "b", T0);
  await q.removeRef("a");
  var refs = (await q.all()).map(function (i) { return i.ref; });
  assert.deepStrictEqual(refs, ["b"]);
});

test("concurrent process calls do not send twice", async function () {
  var q = Q.createQueue(Q.memoryStore());
  await q.enqueue("claim", "a", T0);
  var calls = 0;
  function send() { calls++; return new Promise(function (r) { setTimeout(r, 5); }); }
  await Promise.all([q.process(send, T0 + 1), q.process(send, T0 + 1)]);
  assert.strictEqual(calls, 1);
});

test("backoff grows and is capped", function () {
  assert.strictEqual(Q.backoff(1), 5000);
  assert.strictEqual(Q.backoff(2), 10000);
  assert.strictEqual(Q.backoff(20), 5 * MIN);
});
