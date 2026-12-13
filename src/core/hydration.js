import { dateKey, requireThat } from "./model.js";

export const glassMl = 250;
export const minuteOfDay = (now) => now.getHours() * 60 + now.getMinutes();

function tracking(s) {
  return (s.hydration ??= { enabled: true, goals: [], days: [] });
}

export function hydrationSummary(s, date) {
  const { enabled = true, goals = [], days = [] } = s.hydration ?? {};
  let current;
  for (const goal of goals) {
    if (goal.from <= date && (!current || goal.from > current.from))
      current = goal;
  }
  const entries = days.find((day) => day.date === date)?.entries ?? [];
  const count = entries.length;
  const goal = current?.glasses ?? 8;
  return {
    enabled,
    goal,
    count,
    ml: count * glassMl,
    remainingMl: Math.max(0, goal - count) * glassMl,
    percent: Math.round((100 * count) / goal),
    last: entries.findLast((value) => value !== null),
  };
}

export function configureHydration(s, enabled, glasses, today = dateKey()) {
  requireThat(
    Number.isSafeInteger(glasses) &&
      glasses > 0 &&
      Number.isSafeInteger(glasses * glassMl),
    "Choisis un nombre entier positif de verres.",
  );
  const water = tracking(s);
  water.enabled = enabled;
  if (hydrationSummary(s, today).goal === glasses) return;
  const existing = water.goals.find((g) => g.from === today);
  if (existing) existing.glasses = glasses;
  else water.goals.push({ from: today, glasses });
}

export function changeGlass(s, date, delta, now = new Date()) {
  const today = dateKey(now);
  requireThat(date <= today, "Impossible de saisir un verre à l’avance.");
  requireThat(delta === 1 || delta === -1, "Quantité invalide.");
  const water = tracking(s);
  requireThat(water.enabled, "Le suivi de l’eau est désactivé.");
  const day = water.days.find((day) => day.date === date);
  if (delta === -1) {
    requireThat(day?.entries.length, "Aucun verre à retirer.");
    day.entries.pop();
    if (!day.entries.length) water.days.splice(water.days.indexOf(day), 1);
    return;
  }
  const minute = date === today ? minuteOfDay(now) : null;
  if (day) day.entries.push(minute);
  else water.days.push({ date, entries: [minute] });
}
