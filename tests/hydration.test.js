import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../src/core/seed.js";
import { validate } from "../src/core/schema.js";
import { hash, synchronize } from "../src/services/sync.js";
import {
  changeGlass,
  configureHydration,
  hydrationSummary,
} from "../src/core/hydration.js";

const today = "2026-12-13",
  yesterday = "2026-12-12",
  tomorrow = "2026-12-14";
const now = new Date(2026, 11, 13, 9, 15);

test("Reading an old profile keeps its Drive hash and shows the default goal", async () => {
  const s = validate(initial(false)),
    digest = await hash(s);
  assert.equal(hydrationSummary(s, today).goal, 8);
  assert.equal(await hash(validate(s)), digest);
  assert.equal(s.hydration, undefined);
});

test("Glasses cross the goal, roll over at local midnight and remain editable independently of meal tracking", () => {
  const s = { complete: [yesterday] };
  assert.throws(() => changeGlass(s, tomorrow, 1, now));
  for (let n = 1; n <= 9; n++) {
    changeGlass(s, today, 1, now);
    const report = hydrationSummary(s, today);
    assert.equal(report.ml, n * 250);
    assert.equal(report.remainingMl, Math.max(0, 2000 - n * 250));
    if (n === 5) assert.equal(report.percent, 63);
  }
  assert.equal(hydrationSummary(s, tomorrow).count, 0);
  changeGlass(s, tomorrow, 1, new Date(2026, 11, 14, 0, 0));
  assert.equal(hydrationSummary(s, tomorrow).last, 0);
  changeGlass(s, yesterday, 1, now);
  assert.deepEqual(s.hydration.days.at(-1).entries, [null]);
  changeGlass(s, yesterday, -1, now);
  assert.throws(() => changeGlass(s, yesterday, -1, now));
  assert.deepEqual(s.complete, [yesterday]);
});

test("Goal changes preserve past targets and hiding tracking preserves the journal", () => {
  const s = {};
  configureHydration(s, true, 6, yesterday);
  changeGlass(s, today, 1, now);
  configureHydration(s, true, 9, today);
  configureHydration(s, false, 10, today);
  assert.throws(() => changeGlass(s, today, 1, now));
  configureHydration(s, true, 10, today);
  assert.equal(s.hydration.goals.length, 2);
  assert.equal(hydrationSummary(s, yesterday).goal, 6);
  assert.equal(hydrationSummary(s, tomorrow).goal, 10);
  assert.equal(hydrationSummary(s, today).count, 1);
});

test("Reject ambiguous dates, invalid minutes and fractional goals", () => {
  const s = initial(false);
  configureHydration(s, true, 9, today);
  changeGlass(s, today, 1, now);
  for (const group of ["goals", "days"]) {
    const copy = structuredClone(s);
    copy.hydration[group].push(copy.hydration[group][0]);
    assert.throws(() => validate(copy));
  }
  const { goals, days } = s.hydration;
  goals[0].glasses = 1.5;
  assert.throws(() => validate(s));
  goals[0].glasses = 9;
  days[0].entries = [1440];
  assert.throws(() => validate(s));
});

test("JSON and a manual Drive round trip retain hydration without device preferences", async () => {
  const data = initial(false);
  changeGlass(data, today, 1, now);
  const copy = validate(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(copy.hydration, data.hydration);
  let remote = { version: 0, data: null };
  const api = {
    readDocument: async () => remote,
    saveDocument: async (version, data) =>
      (remote = { version: version + 1, data }),
  };
  const options = { owner: "user:1", api, verify: async () => {} };
  await synchronize({
    ...options,
    record: { data: copy },
    choose: () => "push",
  });
  const pulled = await synchronize({
    ...options,
    record: { data: initial(false) },
    choose: () => "pull",
  });
  assert.deepEqual(pulled.data.hydration, data.hydration);
  assert.deepEqual(Object.keys(pulled.data.hydration).sort(), [
    "days",
    "enabled",
    "goals",
  ]);
});
