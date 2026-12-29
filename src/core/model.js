export const id = () => crypto.randomUUID();
export function dateKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
}
export const dateOf = (d) => new Date(d + "T12:00:00");
export function add(d, n) {
  const date = dateOf(d);
  date.setDate(date.getDate() + n);
  return dateKey(date);
}
export const monday = (d) => add(d, -((dateOf(d).getDay() + 6) % 7));
// Monday-first week containing d, for a generic calendar picker's week view.
export const weekOf = (d) => {
  const start = monday(d);
  return Array.from({ length: 7 }, (_, i) => add(start, i));
};
export function addMonths(d, n) {
  const date = dateOf(d);
  return dateKey(new Date(date.getFullYear(), date.getMonth() + n, 1));
}
// Monday-first month grid for a generic calendar picker: full weeks only,
// including the leading/trailing days of the adjacent months.
export function monthGrid(d) {
  const date = dateOf(d),
    year = date.getFullYear(),
    month = date.getMonth();
  const firstKey = dateKey(new Date(year, month, 1)),
    lastKey = dateKey(new Date(year, month + 1, 0));
  const start = monday(firstKey),
    end = add(monday(lastKey), 6);
  const weeks = [];
  for (let cursor = start; cursor <= end;) {
    const week = [];
    for (let i = 0; i < 7; i++, cursor = add(cursor, 1)) week.push(cursor);
    weeks.push(week);
  }
  return { year, month, weeks };
}
export const slots = ["Matin", "Midi", "Soir", "Collation"];
export const round = (n) => Math.round(n * 1e6) / 1e6;
export const sum = (items) => round(items.reduce((a, b) => a + b, 0));
export function requireThat(condition, message) {
  if (!condition) throw Error(message);
}
export function find(list, key) {
  const entry = list.find((x) => x.id === key);
  requireThat(entry, "Référence introuvable.");
  return entry;
}
export const mealsFor = (s, b) => s.meals.filter((m) => m.batch === b.id);
export const remaining = (s, b) =>
  round(
    b.count -
      b.waste -
      sum(
        mealsFor(s, b)
          .filter((m) => m.done)
          .map((m) => m.total),
      ),
  );
export const isPending = (meal, today = dateKey()) =>
  !meal.done && meal.date >= today;

// Keep the original plan for corrections, even when its first slot has passed.
export function preparationDate(s, batch, today = dateKey()) {
  if (batch.ready || batch.date >= today) return batch.date;
  return (
    mealsFor(s, batch)
      .filter((meal) => isPending(meal, today))
      .map((meal) => meal.date)
      .sort()[0] ?? null
  );
}

export const free = (s, b, today = dateKey()) =>
  round(
    remaining(s, b) -
      sum(
        mealsFor(s, b)
          .filter((m) => isPending(m, today))
          .map((m) => m.total),
      ),
  );
export function expired(item, date = dateKey()) {
  return Boolean(item.until && item.until < date);
}

export const stock = (s, key, date = dateKey()) =>
  s.lots
    .filter((l) => l.food === key && !expired(l, date))
    .sort((a, b) => (a.until || "9999").localeCompare(b.until || "9999"));
export const available = (s, key, date = dateKey()) =>
  sum(stock(s, key, date).map((l) => l.qty ?? 0));
export const scaled = (recipe, count) =>
  recipe.lines.map((l) => ({
    ...l,
    qty: round((l.qty * count) / recipe.count),
  }));
export function nutrientTotal(s, lines, key) {
  const amounts = [];
  for (const line of lines) {
    const food = find(s.foods, line.food);
    const value = key === "kcal" ? food.kcal : food.nutrients?.[key];
    if (value == null) continue;
    const basis = food.unit === "g" || food.unit === "ml" ? 100 : 1;
    amounts.push((line.qty * value) / basis);
  }
  return {
    total: amounts.length ? sum(amounts) : null,
    missing: lines.length - amounts.length,
  };
}

export function calories(s, lines) {
  const { total, missing } = nutrientTotal(s, lines, "kcal");
  return missing ? null : total;
}
export function newBatch(s, r, date, count) {
  const b = {
    id: id(),
    recipe: r.id,
    name: r.name,
    date,
    count,
    ready: false,
    waste: 0,
    lines: scaled(r, count),
    kcal: null,
    grams: null,
    place: s.settings.places[0],
    until: "",
  };
  s.batches.push(b);
  return b;
}
export function plan(s, date, slot, b, total, mine, name = "", kcal = null) {
  const meal = {
    id: id(),
    date,
    slot,
    batch: b?.id ?? null,
    name: b?.name ?? name,
    done: false,
    total,
    mine,
    kcal,
  };
  s.meals.push(meal);
  reopen(s, date);
  return meal;
}
export function reopen(s, date) {
  s.complete = s.complete.filter((d) => d !== date);
}
export function removeMeal(s, m) {
  s.meals = s.meals.filter((x) => x.id !== m.id);
  reopen(s, m.date);
  if (!m.batch) return;
  const b = find(s.batches, m.batch);
  if (!b.ready && !mealsFor(s, b).length)
    s.batches = s.batches.filter((x) => x !== b);
  else if (!b.ready)
    b.date = mealsFor(s, b)
      .map((x) => x.date)
      .sort()[0];
}
export function cook(s, b, allowMissing = false, today = dateKey()) {
  requireThat(!b.ready, "Plat déjà cuisiné.");
  for (const l of b.lines) {
    let needed = l.qty;
    for (const lot of stock(s, l.food, b.date > today ? b.date : today)) {
      if (lot.qty === null) continue;
      const taken = Math.min(needed, lot.qty);
      lot.qty = round(lot.qty - taken);
      needed = round(needed - taken);
    }
    requireThat(
      !needed || allowMissing,
      "Stock insuffisant pour " +
        find(s.foods, l.food).name +
        ". Vérifie tes réserves ou confirme les compléments.",
    );
  }
  s.lots = s.lots.filter((l) => l.qty !== 0);
  b.ready = true;
  b.kcal = calories(s, b.lines);
}
export function serve(s, m, total, mine) {
  requireThat(
    !m.batch || find(s.batches, m.batch).ready,
    "Prépare le plat avant de servir.",
  );
  Object.assign(m, { done: true, total, mine });
  reopen(s, m.date);
}
// Records a dish already eaten: known stock is used, the rest is assumed used too.
export function logMeal(
  s,
  recipe,
  { date, slot, name, lines, total, mine },
  today = dateKey(),
) {
  requireThat(date <= today, "Un repas mangé ne peut pas être dans le futur.");
  requireThat(lines.length, "Ajoute au moins un ingrédient.");
  const batch = newBatch(s, { ...recipe, name }, date, total);
  batch.lines = lines;
  cook(s, batch, true, today);
  const meal = plan(s, date, slot, batch, total, mine);
  serve(s, meal, total, mine);
  return meal;
}
export function energy(s, m) {
  if (!m.mine) return 0;
  if (!m.batch) return m.kcal === null ? null : m.kcal * m.mine;
  const b = find(s.batches, m.batch);
  const kcal = b.ready ? b.kcal : calories(s, b.lines);
  return kcal === null ? null : (kcal * m.mine) / b.count;
}
export function summary(s, date, today = dateKey()) {
  const meals = s.meals.filter((m) => m.date === date);
  const eaten = meals.filter((m) => m.done).map((m) => energy(s, m));
  const planned = meals
    .filter((m) => isPending(m, today))
    .map((m) => energy(s, m));
  const goals =
    s.goals
      .filter((g) => g.date <= date)
      .sort((a, b) => b.date.localeCompare(a.date))[0] ?? {};
  const partial = eaten.includes(null);
  const closed = s.complete.includes(date);
  return {
    goals,
    closed,
    actual: sum(eaten),
    forecast: sum([...eaten, ...planned]),
    partial,
    forecastPartial: partial || planned.includes(null),
    valid: closed && !partial && !planned.length,
  };
}
// Project consumption in cooking order without changing actual stock.
function allocate(needs, lots) {
  const remaining = lots.map((lot) => lot.qty ?? 0);
  const missing = needs.map((need) => {
    let required = need.qty;
    for (const [i, lot] of lots.entries()) {
      if (!required) break;
      if (expired(lot, need.date)) continue;
      const used = Math.min(required, remaining[i]);
      remaining[i] = round(remaining[i] - used);
      required = round(required - used);
    }
    return required;
  });
  return { remaining, missing };
}

const plannedBatches = (s, today) =>
  s.batches
    .filter((batch) => !batch.ready)
    .map((batch) => ({ batch, date: preparationDate(s, batch, today) }))
    .filter(({ date }) => date)
    .sort((a, b) => a.date.localeCompare(b.date));
const needsFor = (planned, food) =>
  planned.flatMap(({ batch, date }) =>
    batch.lines
      .filter((l) => l.food === food)
      .map((l) => ({ name: batch.name, qty: l.qty, date })),
  );

// Stock usable today that no planned dish needs.
export function unreserved(s, key, today = dateKey()) {
  const lots = stock(s, key, today);
  return sum(allocate(needsFor(plannedBatches(s, today), key), lots).remaining);
}

export function shopping(s, week, today = dateKey()) {
  const planned = plannedBatches(s, today).filter(
    ({ date }) => monday(date) <= week,
  );
  // Keep checked purchases even when the plan changes before unpacking.
  const basket = s.cart.filter((c) => c.week === week);
  const rows = [];
  for (const food of s.foods) {
    const allNeeds = needsFor(planned, food.id);
    const needs = allNeeds.filter(({ date }) => monday(date) === week);
    if (!needs.length) continue;
    const lots = stock(s, food.id, allNeeds[0].date);
    // Earlier weeks use stock first, but only this week's shortage counts.
    const missing = sum(
      allocate(allNeeds, lots).missing.filter(
        (_, i) => monday(allNeeds[i].date) === week,
      ),
    );
    const have = round(sum(needs.map((n) => n.qty)) - missing);
    const inCart = basket.find((c) => c.key === food.id)?.qty ?? 0;
    const qty = round(missing - inCart);
    if (qty > 0)
      rows.push({
        // The checked part already uses the food id as its key.
        key: inCart ? "rest:" + food.id : food.id,
        food: food.id,
        name: food.name,
        aisle: food.aisle,
        unit: food.unit,
        qty,
        needs: needs.map(({ name, qty }) => ({ name, qty })),
        have,
        inCart,
        verify: lots.some(
          (l) => l.qty === null && !expired(l, needs[0].date),
        ),
      });
  }
  for (const extra of s.extras.filter((e) => e.week === week))
    rows.push({ ...extra, key: extra.id, needs: [] });
  return [
    ...rows.filter((r) => !basket.some((c) => c.key === r.key)),
    ...basket.map((c) => ({ ...c, checked: true, needs: [] })),
  ];
}
export function checkItem(s, week, row) {
  if (row.checked) {
    s.cart = s.cart.filter((c) => c.week !== week || c.key !== row.key);
    return;
  }
  const checkedPart =
    row.inCart && s.cart.find((c) => c.week === week && c.key === row.food);
  if (checkedPart) checkedPart.qty = round(checkedPart.qty + row.qty);
  else
    s.cart.push({
      key: row.key,
      week,
      food: row.food,
      name: row.name,
      unit: row.unit,
      aisle: row.aisle,
      qty: row.qty,
    });
}
export function unpack(s, week, items) {
  for (const c of s.cart.filter((c) => c.week === week)) {
    const { qty, place, until = "" } = items.get(c.key);
    if (c.food) s.lots.push({ id: id(), food: c.food, qty, place, until });
    s.extras = s.extras.filter((e) => e.id !== c.key);
  }
  s.cart = s.cart.filter((c) => c.week !== week);
}
