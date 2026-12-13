import { dateKey, requireThat } from "./model.js";
import { hydrationSummary, minuteOfDay } from "./hydration.js";

export function reminderSettings(enabled, times) {
  requireThat(
    typeof enabled === "boolean" &&
      Array.isArray(times) &&
      times.every(
        (t) => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t),
      ),
    "Choisis des horaires valides.",
  );
  requireThat(!enabled || times.length > 0, "Ajoute au moins un horaire.");
  requireThat(
    new Set(times).size === times.length,
    "Chaque horaire doit être unique.",
  );
  return { enabled, times: times.toSorted() };
}

function afterMinutes(now, minutes) {
  return new Date((Math.floor(now.getTime() / 60000) + minutes) * 60000);
}

// Use wall-clock times for local slots and construct tomorrow locally, even on DST days.
export function reminderPlan(s, settings, now) {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const plan = { next, slot: null };
  if (!settings.enabled) return plan;
  const { enabled, remainingMl, last } = hydrationSummary(s, dateKey(now));
  if (!enabled || !remainingMl) return plan;
  const minute = minuteOfDay(now);
  let latest;
  for (const time of settings.times) {
    const [h, m] = time.split(":").map(Number);
    if (h * 60 + m > minute) {
      const candidate = new Date(now);
      candidate.setHours(h, m, 0, 0);
      // Skip a nonexistent spring slot. In the repeated autumn hour,
      // setHours may select the first occurrence, which is already past.
      if (candidate.getHours() !== h) continue;
      plan.next =
        candidate > now ? candidate : afterMinutes(now, h * 60 + m - minute);
      break;
    }
    latest = { time, start: h * 60 + m };
  }
  if (!latest || minute - latest.start >= 15) return plan;
  if (last !== undefined && latest.start - last < 30) return plan;
  plan.slot = latest.time;
  const end = afterMinutes(now, 15 - (minute - latest.start));
  if (end < plan.next) plan.next = end;
  return plan;
}
