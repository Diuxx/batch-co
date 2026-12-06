import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../src/core/seed.js";
import { validate } from "../src/core/schema.js";
import {
  newBatch,
  plan,
  cook,
  serve,
  summary,
  shopping,
  remaining,
  free,
  removeMeal,
  unpack,
  checkItem,
  available,
  id,
} from "../src/core/model.js";
import { direction, synchronize } from "../src/services/sync.js";
const day = "2026-12-07",
  next = "2026-12-08";
test("Un curry, deux repas, un achat réel et une part personnelle par jour", () => {
  const s = initial(),
    r = s.recipes[1],
    rice = r.lines[0].food;
  const b = newBatch(s, r, day, 4);
  const first = plan(s, day, "Soir", b, 2, 1);
  const second = plan(s, next, "Midi", b, 2, 1);
  s.lots.push({ id: id(), food: rice, qty: 150, place: "Placard", until: "" });
  const rows = shopping(s, day);
  assert.equal(rows.find((i) => i.food === rice).qty, 90);
  for (const row of rows) checkItem(s, day, row);
  assert.equal(available(s, rice), 150);
  unpack(
    s,
    day,
    new Map(
      rows.map((i) => [
        i.key,
        { qty: i.food === rice ? 1000 : i.qty, place: "Placard" },
      ]),
    ),
  );
  cook(s, b);
  assert.equal(available(s, rice), 910);
  assert.equal(summary(s, day).actual, 0);
  serve(s, first, 2, 1);
  assert.equal(remaining(s, b), 2);
  assert.equal(free(s, b), 0);
  const actual = summary(s, day).actual;
  assert.equal(actual, b.kcal / 4);
  r.lines[0].qty = 500;
  serve(s, second, 2, 1);
  assert.equal(summary(s, next).actual, actual);
  assert.deepEqual(shopping(s, day), []);
  serve(s, first, 1, 0.5);
  assert.equal(summary(s, day).actual, actual / 2);
  assert.equal(remaining(s, b), 1);
  removeMeal(s, second);
  assert.equal(free(s, b), 3);
  validate(s);
});
test("Un ingrédient inconnu déclenche une vérification et un bilan partiel", () => {
  const s = initial(),
    b = newBatch(s, s.recipes[0], day, 2);
  const m = plan(s, day, "Midi", b, 2, 1);
  s.foods[0].kcal = null;
  s.lots.push({
    id: id(),
    food: s.foods[0].id,
    place: "Frigo",
    qty: null,
    until: "",
  });
  assert.ok(shopping(s, day).some((i) => i.verify));
  cook(s, b, true);
  serve(s, m, 2, 1);
  s.complete.push(day);
  assert.equal(summary(s, day).valid, false);
  assert.equal(summary(s, day).partial, true);
});
test("Portions affectées, liens et format contrôlés avant import ou écriture", () => {
  const s = initial(true);
  validate(s);
  s.meals[0].total = 999;
  assert.throws(() => validate(s), /insuffisantes/);
  s.meals[0].batch = id();
  assert.throws(() => validate(s), /introuvable/);
  s.version = 2;
  assert.throws(() => validate(s));
});
test("Une nouvelle cible ne modifie pas les journées précédentes", () => {
  const s = initial();
  s.goals = [
    { date: day, target: 2200, maintenance: null },
    { date: next, target: 2100, maintenance: null },
  ];
  assert.equal(summary(s, day).goals.target, 2200);
});
test("Deux copies modifiées ou une ancre effacée exigent un choix", () => {
  const anchor = { digest: "a", version: 1 };
  assert.equal(direction(anchor, "b", "a", 1), "push");
  assert.equal(direction(anchor, "a", "b", 2), "pull");
  assert.equal(direction(anchor, "c", "b", 2), "choose");
  assert.equal(direction(null, "empty", "b", 2), "choose");
});
test("Refuser un autre propriétaire, conserver les deux copies après annulation", async () => {
  const args = {
    owner: "a",
    record: { data: initial() },
    verify: () => {},
    choose: () => null,
  };
  const remote = { version: 2, data: { owner: "b", content: initial(true) } };
  args.api = { readDocument: () => remote, saveDocument: () => assert.fail() };
  await assert.rejects(synchronize(args), /profil/);
  remote.data.owner = "a";
  assert.equal(await synchronize(args), null);
});
