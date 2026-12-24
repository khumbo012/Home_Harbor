import { test } from "node:test";
import assert from "node:assert/strict";
import { portfolioSync } from "../src/app/portfolioSync.mjs";
import { dateInput, daysUntil } from "../src/app/calendar.mjs";

function setup(save) {
  const cache = new Map();
  globalThis.window = new EventTarget();
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { onLine: true } });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => cache.get(key) ?? null,
    setItem: (key,value) => cache.set(key,value),
    removeItem: key => cache.delete(key)
  }});
  const states = [];
  const open = (id = "owner") => portfolioSync(id, save, state => states.push(state));
  return { cache, open, states };
}
const snapshot = count => ({ data: {count}, profile: {}, onboarded: true });
const tick = () => new Promise(resolve => setImmediate(resolve));

test("reads do not save; pending edits serialize using the last acknowledged revision", async () => {
  let finish;
  const calls = [];
  const {open,cache,states} = setup((id, value, version) => {
    calls.push([value.data.count,version]);
    return new Promise(resolve => { finish = resolve; });
  });
  const queue = open();
  queue.change(queue.start(snapshot(0),"v1"));
  assert.equal(calls.length,0);
  queue.change(snapshot(1));
  queue.change(snapshot(2));
  queue.change(snapshot(3));
  assert.equal(calls.length,1);
  finish("v2");
  await tick();
  assert.deepEqual(calls,[[1,"v1"],[3,"v2"]]);
  assert.equal(queue.dirty(),true);
  finish("v3");
  await tick();
  assert.equal(cache.size,0);
  assert.equal(states.at(-1),"saved");
});

test("offline changes survive restart only for their owner; reconnect and retry", async () => {
  let attempts = 0;
  const {open,states} = setup(async () => { if (!attempts++) throw Error(); return "v2"; });
  const queue = open();
  queue.start(snapshot(0),"v1");
  navigator.onLine = false;
  queue.change(snapshot(1));
  assert.equal(states.at(-1),"pending");
  queue.stop();
  assert.equal(open("other").draft,null);
  const next = open();
  assert.deepEqual(next.start(null,undefined),snapshot(1));
  navigator.onLine = true;
  window.dispatchEvent(new Event("online"));
  await tick();
  assert.equal(states.at(-1),"failed");
  await next.retry();
  assert.equal(next.dirty(),false);
  assert.equal(states.at(-1),"saved");
});

test("stale edits cannot overwrite a changed portfolio even after restart", async () => {
  let calls = 0;
  const {open,states} = setup(async () => { calls++; return null; });
  const q = open();
  q.start(snapshot(0),"v1");
  q.change(snapshot(1));
  await tick();
  assert.equal(states.at(-1),"conflict");
  q.stop();
  const next = open();
  assert.deepEqual(next.start(snapshot(2),"v2"),snapshot(1));
  await next.retry();
  assert.equal(calls,1);
  assert.equal(states.at(-1),"conflict");
});

test("date-only deadlines are calendar days regardless of timezone or DST", () => {
  for (const tz of ["America/New_York","Pacific/Auckland","Asia/Tokyo"]) {
    process.env.TZ = tz;
    assert.equal(dateInput("2026-06-10"),"2026-06-10");
    assert.equal(dateInput("Jun 1, 2026"),"2026-06-01");
    assert.equal(daysUntil("2026-02-29"),null);
    assert.equal(daysUntil("2026-11-02",new Date(2026,10,1)),1);
    assert.equal(daysUntil("2026-03-08",new Date(2026,2,9)),-1);
  }
});

test("late completion from a stopped owner cannot report to the next owner or overwrite its pending changes", async () => {
  let finish;
  const {open,states,cache} = setup(id => id === "A"
    ? new Promise(resolve => { finish = resolve; })
    : Promise.reject(Error("offline")));
  const first = open("A");
  first.start(snapshot(0),"v1");
  first.change(snapshot(1));
  first.stop();
  const second = open("B");
  second.start(snapshot(2),"v1");
  second.change(snapshot(3));
  await tick();
  const before = states.length;
  finish("v2");
  await tick();
  assert.equal(states.length,before);
  assert.equal(JSON.parse(cache.get("hh-pending:B")).snapshot.data.count,3);
  assert.equal(second.dirty(),true);
  second.stop();
});

test('corrupt local collections cannot be uploaded or silently discarded', () => {
  const {cache, open} = setup(() => assert.fail('unexpected write'));
  const raw = JSON.stringify({revision:'v1',snapshot:{profile:{},data:{tasks:{}}}});
  cache.set('hh-pending:owner', raw);
  assert.throws(() => open(), /Invalid portfolio/);
  assert.equal(cache.get('hh-pending:owner'), raw);
});

test("a stale tab cannot replace a draft written after both tabs loaded", async () => {
  const {open,cache,states} = setup(async () => "v2");
  const first=open(), second=open();
  first.start(snapshot(0),"v1");
  second.start(snapshot(0),"v1");
  navigator.onLine=false;
  first.change(snapshot(1));
  second.change(snapshot(2));
  assert.equal(states.at(-1),"conflict");
  assert.equal(JSON.parse(cache.get("hh-pending:owner")).snapshot.data.count,1);
  first.stop();
  second.stop();
});

test("malformed profile and revision never reach the save callback", () => {
  const {open,cache}=setup(()=>assert.fail("unexpected write"));
  for(const draft of [
    {revision:"v1",snapshot:{...snapshot(1),profile:[]}},
    {revision:{},snapshot:snapshot(1)},
    {revision:"v1",snapshot:{...snapshot(1),onboarded:"false"}}
  ]){
    cache.set("hh-pending:owner",JSON.stringify(draft));
    assert.throws(()=>open(),/Cannot read pending/);
  }
});
