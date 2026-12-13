import test from "node:test";
import assert from "node:assert/strict";
import { changeGlass, configureHydration } from "../src/core/hydration.js";
import { reminderPlan, reminderSettings } from "../src/core/water-reminders.js";

const at = (hour, minute = 0) => new Date(2026, 11, 13, hour, minute);
const settings = reminderSettings(true, ["17:00", "10:00", "14:00"]);

test("Only catch up the latest slot and expire the banner after 15 minutes", () => {
  assert.equal(
    reminderPlan({}, settings, at(9)).next.getTime(),
    at(10).getTime(),
  );
  assert.equal(reminderPlan({}, settings, at(12)).slot, null);
  const due = reminderPlan({}, settings, at(14, 14));
  assert.equal(due.slot, "14:00");
  assert.equal(due.next.getTime(), at(14, 15).getTime());
  assert.equal(reminderPlan({}, settings, at(14, 15)).slot, null);
  assert.equal(
    reminderPlan({}, settings, at(23)).next.getTime(),
    at(24).getTime(),
  );
  assert.equal(
    reminderPlan({}, reminderSettings(true, ["10:05", "10:00"]), at(10, 6))
      .slot,
    "10:05",
  );
});
test("Disabled tracking, fulfilled goals and recent drinks silence the right reminders", () => {
  const s = {};
  const due = () => reminderPlan(s, settings, at(10)).slot;
  assert.equal(
    reminderPlan({}, reminderSettings(false, ["10:00"]), at(10)).slot,
    null,
  );
  configureHydration(s, false, 1, "2026-12-13");
  assert.equal(due(), null);
  configureHydration(s, true, 1, "2026-12-13");
  changeGlass(s, "2026-12-13", 1, at(9, 30));
  assert.equal(due(), null);
  changeGlass(s, "2026-12-13", -1, at(9, 31));
  assert.equal(due(), "10:00");
  configureHydration(s, true, 8, "2026-12-13");
  changeGlass(s, "2026-12-13", 1, at(9, 31));
  assert.equal(due(), null);
  assert.equal(reminderPlan(s, settings, at(14)).slot, "14:00");
});
test("Reject duplicate or invalid times and empty active schedules", () => {
  for (const times of [[], ["24:00"], ["12:00", "12:00"], ["09:63"]])
    assert.throws(() => reminderSettings(true, times));
  assert.deepEqual(reminderSettings(false, []).times, []);
});

test("DST transitions skip missing slots and never schedule a past timer", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "Europe/Paris";
    const schedule = reminderSettings(true, ["02:30", "03:10"]);
    const spring = new Date("2026-03-29T01:55:00+01:00");
    assert.equal(
      reminderPlan({}, schedule, spring).next.getTime(),
      spring.getTime() + 15 * 60000,
    );
    const autumn = new Date("2026-10-25T02:25:00+01:00");
    assert.equal(
      reminderPlan({}, schedule, autumn).next.getTime(),
      autumn.getTime() + 5 * 60000,
    );
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
