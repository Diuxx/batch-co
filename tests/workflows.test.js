import { storageDraft } from "../src/core/storage.js";
import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../src/core/seed.js";
import { extractLegacyPhotos } from "../src/services/legacy-photos.js";
import { validate } from "../src/core/schema.js";
import {
  newBatch,
  preparationDate,
  plan,
  cook,
  serve,
  logMeal,
  summary,
  shopping,
  remaining,
  free,
  removeMeal,
  unpack,
  checkItem,
  available,
  unreserved,
  add,
  dateKey,
  id,
  monthGrid,
  weekOf,
  addMonths,
} from "../src/core/model.js";
import { direction, synchronize } from "../src/services/sync.js";
import { calorieSeries, weightSeries } from "../src/ui/trends.js";
import { mealActions, mealSelection } from "../src/ui/meals.js";
import { shoppingActions } from "../src/ui/shopping.js";
import { dishes } from "../src/ui/dishes.js";
import { today as dayView } from "../src/ui/planner.js";
import { recipeEntries } from "../src/ui/catalog.js";
import { importCatalog } from "../src/core/recipe-import.js";
import { filterItems, initCombobox, addOption } from "../src/ui/combobox.js";
const day = "2026-12-07",
  next = "2026-12-08";
// Icons are rendered as strings through the only DOM call the views need.
globalThis.document = {
  createElementNS: () => ({
    setAttribute() {},
    appendChild() {},
    outerHTML: "<svg></svg>",
  }),
};
// Minimal planning form: fields and hideable sections, without a DOM.
function recipeForm(values = {}) {
  const sections = { "#extra-portions": {}, "#later": {} };
  const listeners = [];
  const elements = Object.fromEntries(
    Object.entries({ count: "2", total: "2", reuse: "Garder en réserve", ...values }).map(
      ([name, value]) => [name, { value }],
    ),
  );
  return {
    elements,
    querySelector: (selector) => sections[selector],
    addEventListener: (_, listener) => listeners.push(listener),
    set(changes) {
      for (const [name, value] of Object.entries(changes)) elements[name].value = value;
      listeners.forEach((listener) => listener());
    },
  };
}
test("Daily meal details preserve actions for planned, served and free meals", () => {
  const s = initial();
  const recipe = s.recipes[0];
  const batch = newBatch(s, recipe, day, 2);
  const meal = plan(s, day, "Midi", batch, 1, 1);
  let dialog;
  const actions = mealActions({
    state: () => s,
    ui: {},
    current: () => "jour",
    modal: (title, body, save, label, extra, { heading } = {}) => {
      dialog = { body, heading };
      return { parentElement: { querySelector: () => null } };
    },
  });
  actions.meal(meal.id);
  assert.match(dialog.heading, new RegExp(`data-cover="${recipe.id}"`));
  assert.match(dialog.heading, /catalog-thumbnail/);
  for (const action of [
    "combined",
    "cook",
    "recipe",
    "move",
    "replace",
    "removeMeal",
  ])
    assert.match(dialog.body, new RegExp(`data-action="${action}"`));

  batch.ready = true;
  actions.meal(meal.id);
  assert.match(dialog.body, /Confirmer ma portion/);
  assert.match(dialog.body, /data-action="replace"/);
  assert.doesNotMatch(dialog.body, /data-action="combined"/);

  meal.done = true;
  actions.meal(meal.id);
  assert.match(dialog.body, /data-action="serve"/);
  assert.match(dialog.body, /Annuler le service et retirer/);
  assert.doesNotMatch(dialog.body, /data-action="replace"|data-action="cook"/);

  const free = plan(s, day, "Soir", null, 1, 1, "<Repas libre>");
  actions.meal(free.id);
  assert.match(dialog.heading, /&lt;Repas libre&gt;/);
  assert.doesNotMatch(dialog.heading, /data-cover/);
  assert.doesNotMatch(dialog.body, /data-action="recipe"/);

  s.recipes = [];
  actions.meal(meal.id);
  assert.match(dialog.heading, new RegExp(`data-cover="${recipe.id}"`));
  assert.doesNotMatch(dialog.body, /data-action="recipe"/);
});

test("Adding stock selects an existing ingredient without creating one", () => {
  const s = initial(false);
  const food = s.foods.find((item) => item.unit === "g");
  let dialog;
  const preview = {};
  const headingName = {};
  const form = {
    elements: {
      food: { value: "" },
      qty: {},
      factor: {},
      unknown: {},
      waste: { addEventListener() {} },
    },
    parentElement: {
      querySelector: () => ({
        querySelector: (selector) =>
          selector === ".reserve-image" ? preview : headingName,
      }),
    },
  };
  const actions = dishes({
    state: () => s,
    modal: (title, body, save, label, extra, { heading } = {}) => {
      dialog = { body, save, heading };
      return form;
    },
    commit: (change) => change(s),
  });
  const foodCount = s.foods.length;
  actions.lot("");
  assert.doesNotMatch(dialog.body, /Créer un ingrédient|inlineFood/);
  form.elements.food.value = food.id;
  form.elements.food.onchange();
  assert.match(preview.innerHTML, /catalog-thumbnail/);
  assert.equal(headingName.textContent, food.name);
  assert.match(form.elements.factor.innerHTML, />kg</);
  form.elements.food.value = "";
  form.elements.food.onchange();
  assert.equal(preview.innerHTML, "");
  assert.equal(headingName.textContent, "Ajouter un aliment");
  dialog.save({
    food: food.id,
    qty: "2",
    factor: "1000",
    place: s.settings.places[0],
    until: "",
  });
  assert.equal(s.foods.length, foodCount);
  assert.equal(s.lots[0].food, food.id);
  assert.equal(s.lots[0].qty, 2000);
  validate(s);
  actions.lot(s.lots[0].id);
  assert.match(dialog.heading, /catalog-thumbnail/);

  const custom = { ...food, id: id(), name: "Custom ingredient without image" };
  s.foods.push(custom);
  actions.lot("");
  form.elements.food.value = custom.id;
  form.elements.food.onchange();
  assert.equal(preview.innerHTML, "");
  assert.equal(headingName.textContent, custom.name);
});

test("Reserve edits retain unknown quantities, conversions, loss and confirmation", () => {
  const s = initial(false);
  const food = s.foods.find((item) => item.unit === "g");
  s.settings.places.push("Cave", "constructor");
  const lot = {
    id: id(),
    food: food.id,
    qty: null,
    place: "Cave",
    until: "",
  };
  s.lots.push(lot);
  let dialog;
  let confirmation;
  let invalidWaste;
  const loss = {};
  const form = {
    elements: {
      qty: {},
      factor: {},
      unknown: { checked: true },
      waste: {
        addEventListener: (type, handler) => {
          if (type === "invalid") invalidWaste = handler;
        },
        closest: () => loss,
      },
    },
  };
  const actions = dishes({
    state: () => s,
    modal: (title, body, save) => {
      dialog = { body, save };
      return form;
    },
    commit: (change) => change(s),
    remove: (title, detail, label, change) => {
      confirmation = { title, change };
    },
  });
  actions.lot(lot.id);
  assert.match(dialog.body, /value="Cave" checked/);
  assert.match(dialog.body, /value="constructor"/);
  invalidWaste();
  assert.equal(loss.open, true);
  form.elements.unknown.onchange();
  assert.equal(form.elements.qty.disabled, true);
  assert.equal(form.elements.factor.disabled, true);
  form.elements.unknown.checked = false;
  form.elements.unknown.onchange();
  assert.equal(form.elements.qty.disabled, false);

  assert.throws(
    () => dialog.save({ unknown: "on", waste: "1" }),
    /quantité initiale/,
  );
  dialog.save({ unknown: "on", waste: "0", place: "Cave", until: "" });
  assert.equal(s.lots[0].qty, null);
  actions.lot(lot.id);
  dialog.save({
    qty: "2",
    factor: "1000",
    waste: "250",
    place: "Cave",
    until: next,
  });
  assert.equal(s.lots[0].qty, 1750);
  assert.equal(s.lots[0].until, next);
  validate(s);
  actions.deleteLot(lot.id);
  assert.match(confirmation.title, /terminé/);
  assert.equal(s.lots.length, 1);
  confirmation.change(s);
  assert.equal(s.lots.length, 0);
});

function mountFoodSelector(t, allowCustom = false) {
  const input = Object.assign(new EventTarget(), {
    value: "",
    setCustomValidity(message) {
      this.error = message;
    },
    setAttribute(name, value) {
      this[name] = value;
    },
    removeAttribute(name) {
      delete this[name];
    },
  });
  const value = new EventTarget();
  const list = Object.assign(new EventTarget(), {
    id: "food-list",
    hidden: true,
    replaceChildren() {},
  });
  const popup = {};
  const elements = {
    ".combo-input": input,
    '[role="combobox"]': input,
    '[role="listbox"]': list,
    '[role="status"]': {},
    'input[type="hidden"]': value,
    "wa-popup": popup,
  };
  const root = {
    dataset: { items: "[]", allowCustom },
    querySelector: (selector) => elements[selector],
  };
  const original = globalThis.MutationObserver;
  const originalDocument = globalThis.document;
  globalThis.document = { activeElement: null };
  t.after(() => {
    if (originalDocument) globalThis.document = originalDocument;
    else delete globalThis.document;
    if (original) globalThis.MutationObserver = original;
    else delete globalThis.MutationObserver;
  });
  globalThis.MutationObserver = class {
    constructor(callback) {
      this.callback = callback;
    }
    observe(element) {
      let hidden = element.hidden;
      Object.defineProperty(element, "hidden", {
        get: () => hidden,
        set: (next) => {
          hidden = next;
          this.callback();
        },
      });
    }
  };
  initCombobox(root);
  return { root, input, value, list, popup };
}

test("Escape closes the suggestions without closing their dialog", (t) => {
  const { input, list, popup } = mountFoodSelector(t);
  list.hidden = false;
  assert.equal(popup.active, true);
  const event = Object.assign(new Event("keydown", { cancelable: true }), {
    key: "Escape",
  });
  input.dispatchEvent(event);
  assert.equal(event.defaultPrevented, true);
  assert.equal(list.hidden, true);
  assert.equal(popup.active, false);
  assert.equal(input["aria-expanded"], "false");
});

test("inline creation selects the new ID and a subsequent edit invalidates it", (t) => {
  const { root, input, value } = mountFoodSelector(t);
  let changes = 0;
  value.addEventListener("change", () => changes++);
  addOption(root, "new", "Banane · g", true);
  assert.equal(input.value, "Banane · g");
  assert.equal(value.value, "new");
  input.value = "Autre";
  input.dispatchEvent(new Event("input"));
  assert.equal(value.value, "");
  assert.equal(changes, 2);
  assert.ok(input.error);
});

test("manual shopping text is allowed without a selected ingredient", (t) => {
  const { input, value } = mountFoodSelector(t, true);
  input.value = "Café";
  input.dispatchEvent(new Event("input"));
  assert.equal(value.value, "");
  assert.equal(input.error, "");
});

test("New shopping articles create a reusable ingredient and can be unpacked", () => {
  const s = initial(false);
  const text = { value: "  Thé de jardin  " };
  const custom = {};
  const status = {};
  let save;
  const form = {
    elements: { food: { value: "" } },
    querySelector: (selector) =>
      ({ ".combo-input": text, "#custom": custom, "#article-status": status })[
        selector
      ],
  };
  const actions = shoppingActions({
    state: () => s,
    ui: { date: day },
    modal: (_, __, submit) => {
      save = submit;
      return form;
    },
    commit: (change) => change(s),
  });
  actions.extra();
  text.oninput();
  assert.equal(custom.hidden, false);
  assert.match(status.textContent, /ajouté au dictionnaire/);
  save({ food: "", unit: "g", aisle: s.settings.aisles[0], qty: "2" });
  const extra = s.extras[0];
  const food = s.foods.find((item) => item.id === extra.food);
  assert.equal(food.name, "Thé de jardin");
  assert.equal(food.kcal, null);
  checkItem(s, day, { ...extra, key: extra.id });
  unpack(s, day, new Map([[extra.id, { qty: 2, place: s.settings.places[0], until: next }]]));
  assert.equal(s.lots[0].food, food.id);
  assert.equal(s.lots[0].until, next);
  validate(s);
});

test("Editing a manual shopping article updates it in place", () => {
  const s = initial(false);
  const [food, other] = s.foods;
  const article = ({ id: food, name, unit, aisle }) => ({ food, name, unit, aisle });
  s.extras.push({ id: id(), week: weekOf(day)[0], ...article(food), qty: 1 });
  const extra = { ...s.extras[0] };
  const text = { value: food.name };
  const controls = { ".combo-input": text, "#custom": {}, "#article-status": {} };
  let save;
  const actions = shoppingActions({
    state: () => s,
    ui: { date: day },
    modal: (_, __, submit) => {
      save = submit;
      return {
        elements: { food: { value: food.id } },
        querySelector: (selector) => controls[selector],
      };
    },
    commit: (change) => change(s),
  });
  actions.editExtra(extra.id);
  save({ food: food.id, qty: "200" });
  assert.deepEqual(s.extras, [{ ...extra, qty: 200 }]);

  actions.editExtra(extra.id);
  text.value = other.name;
  save({ food: other.id, qty: "3" });
  assert.deepEqual(s.extras, [{ ...extra, ...article(other), qty: 3 }]);
  validate(s);
});

test("Shopping articles reuse an exact match and require a selection for ambiguous names", () => {
  const s = initial(false);
  const food = s.foods[0];
  const text = { value: ` ${food.name.toUpperCase()} ` };
  let save;
  const controls = { ".combo-input": text, "#custom": {}, "#article-status": {} };
  const form = {
    elements: { food: { value: "" } },
    querySelector: (selector) => controls[selector],
  };
  const actions = shoppingActions({
    state: () => s,
    ui: { date: day },
    modal: (_, __, submit) => {
      save = submit;
      return form;
    },
    commit: (change) => change(s),
  });
  actions.extra();
  text.oninput();
  assert.equal(controls["#custom"].hidden, true);
  const values = { food: "", unit: "g", aisle: s.settings.aisles[0], qty: "1" };
  const count = s.foods.length;
  save(values);
  assert.equal(s.foods.length, count);
  assert.equal(s.extras[0].food, food.id);

  const other = { ...food, id: id(), unit: food.unit === "g" ? "ml" : "g" };
  s.foods.push(other);
  text.oninput();
  assert.match(controls["#article-status"].textContent, /Plusieurs articles/);
  assert.throws(() => save(values), /Sélectionne une unité/);
  save({ ...values, food: other.id });
  assert.equal(s.extras.at(-1).food, other.id);
  validate(s);
});

test("Ingredient deletion is offered in the dialog actions only when editing", () => {
  const s = initial();
  let dialog;
  const actions = dishes({
    state: () => s,
    modal: (title, body, save, label, extra) => {
      dialog = { body, extra };
    },
  });

  actions.food("");
  assert.equal(dialog.extra, "");
  assert.doesNotMatch(dialog.body, /data-action="deleteFood"/);

  actions.food(s.foods[0].id);
  assert.doesNotMatch(dialog.body, /data-action="deleteFood"/);
  assert.match(dialog.extra, /data-action="deleteFood"/);
});

test("Custom meals chosen from a day keep the selected slot", async () => {
  const s = initial();
  let dialog;
  const ui = { date: day };
  const navigation = { go: () => {} };
  const actions = mealActions({
    state: () => s,
    ui,
    current: () => "jour",
    modal: (title, body, save) => {
      dialog = { title, body, save };
      return {};
    },
    commit: (change) => change(s),
    actions: navigation,
  });
  actions.addMeal(day + "/Matin");
  actions.selectMeal("Repas libre");
  assert.equal(dialog.title, "Repas libre");
  await dialog.save({
    date: day, slot: "Matin", name: "Petit-déjeuner", total: "2", mine: "1", kcal: "",
  });
  actions.addMeal(next + "/Soir");
  actions.selectMeal("Repas à l’extérieur");
  assert.equal(dialog.title, "Repas à l’extérieur");
  assert.match(dialog.body, /value="Repas à l’extérieur"/);
  await dialog.save({
    date: next, slot: "Soir", name: "Repas à l’extérieur", total: "2", mine: "1", kcal: "450",
  });
  assert.deepEqual(
    s.meals.map(({ date, slot, name, kcal, done }) => ({
      date, slot, name, kcal, done,
    })),
    [
      { date: day, slot: "Matin", name: "Petit-déjeuner", kcal: null, done: false },
      { date: next, slot: "Soir", name: "Repas à l’extérieur", kcal: 450, done: false },
    ],
  );
});
test("Meal selection preserves the planning context", async () => {
  const s = initial();
  const ui = { date: day };
  let destination, save;
  const actions = mealActions({
    state: () => s,
    ui,
    current: () => "semaine",
    modal: (_, __, submit) => {
      save = submit;
      return recipeForm();
    },
    commit: (change) => change(s),
    actions: { go: (view) => { destination = view; } },
  });
  actions.addMeal(next + "/Soir");
  assert.match(destination, /^choisir-repas\/\d{4}-\d{2}-\d{2}\/Soir\/\/semaine$/);
  actions.selectMeal("recipe/" + s.recipes[0].id);
  await save({ date: next, slot: "Soir", count: "2", total: "2", mine: "1", reuse: "Garder en réserve" });
  assert.equal(s.meals[0].date, next);
  assert.equal(s.meals[0].slot, "Soir");
  assert.equal(s.batches[0].recipe, s.recipes[0].id);
  assert.equal(destination, "semaine");
  validate(s);
});
test("Replacing a meal through selection preserves its slot", async () => {
  const s = initial();
  const original = newBatch(s, s.recipes[0], day, 2);
  const meal = plan(s, day, "Midi", original, 2, 1);
  const ui = { date: day };
  let destination, save;
  const actions = mealActions({
    state: () => s,
    ui,
    current: () => "jour",
    modal: (_, __, submit) => {
      save = submit;
      return recipeForm();
    },
    commit: (change) => change(s),
    actions: { go: (view) => { destination = view; } },
  });
  actions.replace(meal.id);
  assert.throws(() => actions.selectMeal("batch/" + original.id), /plus disponible/);
  actions.selectMeal("recipe/" + s.recipes[1].id);
  await save({ date: day, slot: "Midi", count: "2", total: "2", mine: "1", reuse: "Garder en réserve" });
  assert.equal(s.meals.length, 1);
  assert.equal(s.meals[0].slot, "Midi");
  assert.equal(s.batches[0].recipe, s.recipes[1].id);
  assert.equal(destination, "jour");
  validate(s);
});
test("Recipe time filters include preparation and cooking and exclude the limit", () => {
  const s = initial();
  s.recipes = s.recipes.slice(0, 4);
  const times = [[4, 10.9], [5, 10], [10, 19.9], [10, 20]];
  s.recipes.forEach((recipe, i) => {
    [recipe.prep, recipe.time] = times[i];
  });
  const names = (filter) => recipeEntries(s, filter).map(({ r }) => r.id);
  assert.deepEqual(names("veryQuick"), [s.recipes[0].id]);
  assert.deepEqual(names("quick"), s.recipes.slice(0, 3).map((r) => r.id));
  assert.equal(names("").length, 4);
});
test("Planning a recipe keeps its chosen portions and can schedule the extra ones", () => {
  const s = initial();
  let save, body;
  const actions = mealActions({
    state: () => s,
    ui: { date: day },
    modal: (_, content, submit) => {
      body = content;
      save = submit;
      return recipeForm();
    },
    commit: (change) => change(s),
    actions: {},
  });
  const openRecipe = { elements: { count: { value: "4" } } };
  actions.planRecipe(s.recipes[0].id, {
    closest: () => ({ querySelector: () => openRecipe }),
  });
  assert.match(body, /name="count" value="4"/);
  save({ date: day, slot: "Soir", count: "4", total: "2", mine: "1", reuse: "Demain midi" });
  assert.deepEqual(
    s.meals.map(({ date, slot, total, mine }) => ({ date, slot, total, mine })),
    [
      { date: day, slot: "Soir", total: 2, mine: 1 },
      { date: next, slot: "Midi", total: 2, mine: 1 },
    ],
  );
});
test("Weight trends use actual measurements and a trailing seven-day average", () => {
  const rows = weightSeries(
    [
      { date: "2026-11-30", kg: 70 },
      { date: "2026-12-03", kg: 80 },
      { date: "2026-12-05", kg: 84 },
    ],
    "2026-12-07",
    7,
  );
  assert.deepEqual(rows[0], { date: "2026-12-01", kg: null, average: 70 });
  assert.deepEqual(rows[2], { date: "2026-12-03", kg: 80, average: 75 });
  assert.deepEqual(rows[6], { date: "2026-12-07", kg: null, average: 82 });
  const later = weightSeries([{ date: "2026-12-01", kg: 70 }], "2026-12-08", 1);
  assert.deepEqual(later[0], { date: "2026-12-08", kg: null, average: null });
});
test("Calorie trends distinguish incomplete, missing and complete days", () => {
  const s = initial();
  for (const [date, kcal, complete] of [
    ["2190-12-01", 250, true],
    ["2190-12-02", 200, false],
    ["2190-12-03", 300, true],
    ["2190-12-05", 0, true],
  ]) {
    const meal = plan(s, date, "Midi", null, 1, 1, "Repas", kcal);
    serve(s, meal, 1, 1);
    if (complete) s.complete.push(date);
  }
  s.goals.push({ date: "2190-12-02", target: 400, maintenance: 500 });
  const series = (mode) => calorieSeries(s, "2190-12-05", 5, mode);
  assert.deepEqual(series("actual").map((r) => r.amount), [250, 200, 300, null, 0]);
  assert.deepEqual(series("actual").map((r) => r.info.valid), [true, false, true, false, true]);
  assert.deepEqual(series("target").map((r) => r.amount), [null, null, -100, null, -400]);
  assert.deepEqual(series("maintenance").map((r) => r.amount), [null, null, -200, null, -500]);
});
test("Un curry, deux repas, un achat réel et une part personnelle par jour", () => {
  const s = initial(),
    r = s.recipes[1],
    leek = r.lines[0].food;
  for (const f of s.foods) f.kcal = 100;
  const b = newBatch(s, r, day, 4);
  const first = plan(s, day, "Soir", b, 2, 1);
  const second = plan(s, next, "Midi", b, 2, 1);
  s.lots.push({ id: id(), food: leek, qty: 150, place: "Placard", until: "" });
  const rows = shopping(s, day, day);
  assert.equal(rows.find((i) => i.food === leek).qty, 450);
  for (const row of rows) checkItem(s, day, row);
  assert.equal(available(s, leek), 150);
  unpack(
    s,
    day,
    new Map(
      rows.map((i) => [
        i.key,
        { qty: i.food === leek ? 1000 : i.qty, place: "Placard" },
      ]),
    ),
  );
  cook(s, b);
  assert.equal(available(s, leek), 550);
  assert.equal(summary(s, day).actual, 0);
  serve(s, first, 2, 1);
  assert.equal(remaining(s, b), 2);
  assert.equal(free(s, b, day), 0);
  const actual = summary(s, day).actual;
  assert.equal(actual, b.kcal / 4);
  r.lines[0].qty = 500;
  serve(s, second, 2, 1);
  assert.equal(summary(s, next).actual, actual);
  assert.deepEqual(shopping(s, day, day), []);
  serve(s, first, 1, 0.5);
  assert.equal(summary(s, day).actual, actual / 2);
  assert.equal(remaining(s, b), 1);
  removeMeal(s, second);
  assert.equal(free(s, b, day), 3);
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
  assert.ok(shopping(s, day, day).some((i) => i.verify));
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
  assert.throws(() => validate(s, s.meals[0].date), /insuffisantes/);
  s.meals[0].batch = id();
  assert.throws(() => validate(s), /introuvable/);
  s.version = 2;
  assert.throws(() => validate(s));
});
test("Importing a catalogue reuses known foods and skips known recipes", () => {
  const s = initial(),
    foods = s.foods.length,
    recipes = s.recipes.length;
  const catalog = {
    ingredients: [
      { id: "a", nom: "Épinards", unite: "g", rayon: "Frais" },
      { id: "b", nom: "Safran", unite: "g", rayon: "Épices", kcal: 310 },
    ],
    recettes: [
      {
        nom: "Riz safrané",
        portions: 2,
        preparation_min: 5,
        cuisson_min: 15,
        ingredients: [
          { id: "a", quantite: 100 },
          { id: "b", quantite: 1 },
          { id: "b", quantite: 1 },
        ],
        etapes: ["Cuire.", "Servir."],
      },
      { ...initial().recipes[0], nom: s.recipes[0].name, ingredients: [] },
    ],
  };
  assert.throws(() => importCatalog(s, catalog), /invalide/);
  catalog.recettes.pop();
  const result = importCatalog(s, catalog);
  assert.equal(result.addedRecipes, 1);
  assert.equal(s.foods.length, foods + 1);
  assert.equal(s.recipes.length, recipes + 1);
  assert.equal(s.recipes.at(-1).lines.find((l) => l.qty === 2).qty, 2);
  assert.equal(s.recipes.at(-1).steps, "Cuire.\nServir.");
  assert.ok(s.settings.aisles.includes("Épices"));
  assert.equal(importCatalog(s, catalog).skippedRecipes, 1);
  validate(s);
  assert.throws(
    () =>
      importCatalog(s, {
        ingredients: [],
        recettes: [{ ...catalog.recettes[0], nom: "Autre" }],
      }),
    /Ingrédient inconnu/,
  );
});
test("The default catalogue is a valid starting state", () => {
  const s = initial();
  assert.ok(
    s.recipes.some(
      (r) => r.name === "Pâtes carbo express aux lardons et à la crème",
    ),
  );
  assert.ok(
    s.foods.some((f) => f.name === "Riz long déjà cuit (sachet ou reste)"),
  );
  validate(s);
  validate(initial(true));
});
test("Combobox filtering ignores accents and requires every word", () => {
  const items = [["1", "Œuf dur"], ["2", "Épinards frais"], ["3", "Frais généraux"]];
  assert.deepEqual(filterItems(items, "epinard").map(([v]) => v), ["2"]);
  assert.deepEqual(filterItems(items, "frais").map(([v]) => v), ["3", "2"]);
  assert.deepEqual(filterItems(items, "frais epi").map(([v]) => v), ["2"]);
  assert.equal(filterItems(items, "").length, 3);
});
test("Past days exclude missed meals and require explicit confirmation", () => {
  const s = initial();
  for (const f of s.foods) f.kcal = 100;
  const b = newBatch(s, s.recipes[0], day, 2);
  const served = plan(s, day, "Midi", b, 2, 1);
  plan(s, day, "Soir", null, 1, 1, "Dîner annulé", 800);
  cook(s, b, true);
  serve(s, served, 2, 1);
  const before = summary(s, day, day);
  assert.equal(before.valid, false);
  assert.equal(before.forecast > before.actual, true);
  const after = summary(s, day, next);
  assert.equal(after.valid, false);
  assert.equal(after.closed, false);
  s.complete.push(day);
  validate(s, next);
  assert.equal(summary(s, day, next).valid, true);
  serve(s, served, 1, 1);
  assert.equal(summary(s, day, next).closed, false);
  assert.equal(after.forecast, after.actual);
  assert.equal(summary(s, next, next).closed, false);
  assert.equal(summary(s, "2026-12-01", next).closed, false);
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
test("Le calendrier mensuel couvre le mois en semaines complètes du lundi", () => {
  const { year, month, weeks } = monthGrid("2026-12-09");
  assert.equal(year, 2026);
  assert.equal(month, 11);
  for (const week of weeks) assert.equal(week.length, 7);
  assert.equal(weeks[0][0], "2026-11-30");
  assert.equal(weeks.at(-1).at(-1), "2027-01-03");
  assert.ok(weeks.flat().includes("2026-12-01"));
  assert.ok(weeks.flat().includes("2026-12-31"));
  const grid = monthGrid("2026-02-15");
  assert.equal(grid.weeks.length, 5);
});
test("Les mois glissent correctement, y compris au changement d’année", () => {
  assert.equal(addMonths("2026-12-09", 1), "2027-01-01");
  assert.equal(addMonths("2026-12-09", -1), "2026-11-01");
  assert.equal(addMonths("2026-01-31", -1), "2025-12-01");
});
test("La semaine du calendrier commence le lundi et couvre 7 jours", () => {
  const week = weekOf("2026-12-09");
  assert.deepEqual(week, [
    "2026-12-07",
    "2026-12-08",
    "2026-12-09",
    "2026-12-10",
    "2026-12-11",
    "2026-12-12",
    "2026-12-13",
  ]);
});

test("Missed servings release only their own portions and keep the original plan", () => {
  const s = initial();
  const batch = newBatch(s, s.recipes[0], day, 4);
  const served = plan(s, day, "Midi", batch, 1, 1);
  const missed = plan(s, day, "Soir", batch, 1, 1);
  plan(s, next, "Midi", batch, 2, 1);
  cook(s, batch, true);
  serve(s, served, 1, 1);

  assert.equal(free(s, batch, day), 0);
  assert.equal(free(s, batch, next), 1);
  assert.equal(remaining(s, batch), 3);
  assert.ok(s.meals.includes(missed));
  plan(s, next, "Soir", batch, 1, 1);
  validate(s, next);
  serve(s, missed, 1, 1);
  assert.throws(() => validate(s, next), /insuffisantes/);
});

test("Missed preparations drop off the shopping list without removing checked purchases", () => {
  const s = initial();
  const batch = newBatch(s, s.recipes[0], day, 2);
  plan(s, day, "Midi", batch, 2, 1);
  const [purchase] = shopping(s, day, day);
  assert.deepEqual(shopping(s, day, next), []);
  assert.equal(preparationDate(s, batch, next), null);
  checkItem(s, day, purchase);
  const rows = shopping(s, day, next);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].key, purchase.key);
  assert.equal(rows[0].checked, true);
});

test("An uncooked shared batch follows its next meal across weeks", () => {
  const s = initial();
  const sunday = "2026-12-13";
  const monday = "2026-12-14";
  const batch = newBatch(s, s.recipes[0], sunday, 4);
  plan(s, sunday, "Soir", batch, 2, 1);
  plan(s, monday, "Midi", batch, 2, 1);
  const needs = shopping(s, day, sunday);
  assert.ok(needs.length > 0);
  assert.deepEqual(shopping(s, day, monday), []);
  assert.deepEqual(shopping(s, monday, monday), needs);
  assert.equal(preparationDate(s, batch, monday), monday);
  batch.date = monday;
  cook(s, batch, true);
  validate(s, monday);
  assert.equal(free(s, batch, monday), 2);
  assert.deepEqual(shopping(s, monday, monday), []);
});

test("A remaining half portion can be scheduled and served without rounding up", async () => {
  const s = initial();
  const batch = newBatch(s, s.recipes[0], day, 1);
  cook(s, batch, true);
  const first = plan(s, day, "Midi", batch, 0.5, 0.5);
  serve(s, first, 0.5, 0.5);
  let save;
  const actions = mealActions({
    state: () => s,
    ui: { date: next },
    modal: (_, body, submit) => {
      save = submit;
      const total = body.match(/<input [^>]*name="total"[^>]*>/)[0];
      assert.equal(Number(total.match(/value="([^"]+)"/)[1]), 0.5);
      const min = Number(total.match(/min="([^"]+)"/)[1]);
      assert.ok(min > 0 && min <= 0.5);
      return {};
    },
    commit: (change) => change(s),
  });
  actions.planBatch(batch.id);
  await save({ date: next, slot: "Midi", total: "0.5", mine: "0.5" });
  assert.equal(free(s, batch, next), 0);
  serve(s, s.meals.at(-1), 0.5, 0.5);
  validate(s, next);
  assert.equal(remaining(s, batch), 0);
});

function planSingleFoodRecipe(s, date, qty) {
  const recipe = s.recipes[0];
  recipe.lines = [{ food: recipe.lines[0].food, qty }];
  const batch = newBatch(s, recipe, date, recipe.count);
  plan(s, date, "Midi", batch, 1, 1);
  return recipe.lines[0].food;
}

test("A need added after checking a purchase stays on the shopping list", () => {
  const s = initial();
  const food = planSingleFoodRecipe(s, day, 100);
  checkItem(s, day, shopping(s, day, day)[0]);
  assert.equal(shopping(s, day, day).length, 1);
  planSingleFoodRecipe(s, next, 250);
  const rest = shopping(s, day, day).find((row) => !row.checked);
  assert.equal(rest.food, food);
  assert.equal(rest.qty, 250);
  checkItem(s, day, rest);
  validate(s, day);
  const rows = shopping(s, day, day);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].checked, true);
  assert.equal(rows[0].qty, 350);
});

test("Stock used by an earlier week is not available to a later one", () => {
  const s = initial();
  const nextWeek = "2026-12-14";
  const food = planSingleFoodRecipe(s, day, 100);
  planSingleFoodRecipe(s, nextWeek, 100);
  s.lots.push({ id: id(), food, qty: 150, until: "", place: "Frigo" });
  assert.deepEqual(shopping(s, day, day), []);
  assert.equal(shopping(s, nextWeek, day)[0].qty, 50);
});

test("Recipes count only the stock that planned meals leave free", () => {
  const s = initial();
  const today = dateKey();
  const food = planSingleFoodRecipe(s, today, 100);
  const recipe = s.recipes.find((r) => r.id === s.batches[0].recipe);
  s.recipes = [recipe];
  s.lots.push({ id: id(), food, qty: 150, until: "", place: "Frigo" });
  const ready = () => recipeEntries(s, "ready", recipe.count).length;
  assert.equal(available(s, food), 150);
  assert.equal(unreserved(s, food), 50);
  assert.equal(ready(), 0);
  s.lots[0].qty = 200;
  assert.equal(ready(), 1);
  s.lots[0].qty = 100;
  removeMeal(s, s.meals[0]);
  assert.equal(unreserved(s, food), 100);
  assert.equal(ready(), 1);
});

test("Only today's next meal offers a confirmation", () => {
  const s = initial();
  const today = dateKey();
  for (const date of [today, add(today, 1)])
    plan(s, date, "Midi", null, 1, 1, "Repas", 500);
  const view = (date) => dayView(s, { date });
  assert.match(view(today), /Confirmer le repas/);
  assert.doesNotMatch(view(add(today, 1)), /Confirmer le repas/);
});

test("Only stock usable on each cooking date offsets shopping needs", () => {
  const s = initial();
  const recipe = s.recipes[0];
  const food = recipe.lines[0].food;
  recipe.lines = [{ food, qty: 100 }];
  for (const date of [day, next]) {
    const batch = newBatch(s, recipe, date, recipe.count);
    plan(s, date, "Midi", batch, 1, 1);
  }
  for (const [qty, until] of [[300, "2026-12-06"], [150, day], [25, ""]]) {
    s.lots.push({ id: id(), food, qty, until, place: "Frigo" });
  }
  assert.equal(available(s, food, day), 175);
  assert.equal(available(s, food, next), 25);
  assert.equal(shopping(s, day, day)[0].qty, 75);
  cook(s, s.batches[0], false, day);
  assert.equal(s.lots[0].qty, 300);
  assert.equal(s.lots[1].qty, 50);
  assert.equal(shopping(s, day, next)[0].qty, 75);
});

test("The reuse choice is offered and applied only when portions are left over", async () => {
  const s = initial();
  let form, save;
  const actions = mealActions({
    state: () => s,
    ui: { date: day },
    actions: {},
    commit: async (change) => change(s),
    modal: (title, body, onSave) => {
      save = onSave;
      return (form = recipeForm());
    },
  });
  actions.planRecipe(s.recipes[0].id, {
    closest: () => ({ querySelector: () => ({ elements: { count: { value: "2" } } }) }),
  });
  const reuseHidden = () => form.querySelector("#extra-portions").hidden;
  const laterHidden = () => form.querySelector("#later").hidden;
  assert.equal(reuseHidden(), true);
  form.set({ count: "3", reuse: "Choisir un créneau" });
  assert.deepEqual([reuseHidden(), laterHidden()], [false, false]);
  form.set({ total: "3" });
  assert.deepEqual([reuseHidden(), laterHidden()], [true, true]);
  await save({ date: day, slot: "Soir", count: "3", total: "3", mine: "1", reuse: "Choisir un créneau", later: next, laterSlot: "Midi" });
  assert.equal(s.meals.length, 1);
});

test("A dish already eaten keeps its own ingredients without changing the recipe", () => {
  const s = initial();
  const recipe = s.recipes[0];
  const original = structuredClone(recipe);
  const added = s.foods.find((f) => f.kcal && f.unit === "g" && !recipe.lines.some((l) => l.food === f.id));
  s.lots.push({ id: id(), food: added.id, place: "Frigo", until: "", qty: 100 });
  const eaten = {
    date: day, slot: "Soir", name: "Ma variante", total: 2, mine: 1,
    lines: [{ food: added.id, qty: 250 }],
  };
  const meal = logMeal(s, recipe, eaten, day);
  assert.deepEqual(recipe, original);
  assert.equal(meal.name, "Ma variante");
  assert.equal(summary(s, day, day).actual, (added.kcal * 2.5) / 2);
  assert.equal(available(s, added.id), 0);
  assert.equal(remaining(s, s.batches[0]), 0);
  validate(s, day);
  assert.throws(() => logMeal(s, recipe, { ...eaten, date: next }, day), /futur/);
  assert.throws(() => logMeal(s, recipe, { ...eaten, lines: [] }, day), /ingrédient/);
});
test("Meal selection lists favourite recipes first, each group by name", () => {
  const s = initial();
  const names = s.recipes.map((r) => r.name).toSorted((a, b) => a.localeCompare(b, "fr"));
  const favourites = [names.at(-2), names.at(-1)];
  for (const r of s.recipes) r.fav = favourites.includes(r.name);
  const html = mealSelection(s, {
    mealSelection: { date: day, slot: "Midi" },
    filter: "",
    query: "",
  });
  const ids = [...html.matchAll(/recipe\/([^"]+)"/g)].map(([, key]) => key);
  assert.deepEqual(
    ids.map((key) => s.recipes.find((r) => r.id === key).name),
    [...favourites, ...names.slice(0, -2)],
  );
});

test("Recipe searches combine name and ingredient terms with the active filter", () => {
  const s = initial();
  const recipe = s.recipes[0];
  recipe.name = "Bol maison";
  recipe.fav = true;
  s.foods.find((food) => food.id === recipe.lines[0].food).name = "Épinards";
  const results = () => recipeEntries(s, "fav", 2, "epinards BOL");
  assert.deepEqual(results().map(({ r }) => r.id), [recipe.id]);
  recipe.fav = false;
  assert.deepEqual(results(), []);
});

test("Local profiles retain recipes and batch history when upgrading legacy photos", () => {
  const data = initial(true);
  const original = structuredClone(data);
  for (const recipe of data.recipes) recipe.photo = "";
  for (const batch of data.batches) batch.photo = "0";
  data.recipes[0].photo = "data:image/webp;base64,UklGRg==";
  const photos = extractLegacyPhotos(data);
  assert.deepEqual(data, original);
  assert.equal(photos.size, 1);
  assert.equal(photos.get(data.recipes[0].id).size, 4);
  assert.equal(extractLegacyPhotos(data), undefined);
});

test("Storage suggestions preserve manual choices and undo each batch independently", () => {
  const items = ["a", "b", "c", "d"].map((key) => ({ key, food: key }));
  const lots = [
    { food: "a", place: "Frigo" },
    { food: "b", place: "Placard" },
    { food: "b", place: "Frigo" },
    { food: "c", place: "Removed" },
  ];
  const draft = storageDraft(items, lots, ["Frigo", "Placard"]);
  draft.assign(["a", "d"], "Placard");
  assert.deepEqual(draft.suggested(), ["b"]);
  draft.auto();
  assert.equal(draft.place("b"), "Frigo");
  assert.equal(draft.place("a"), "Placard");
  assert.equal(draft.place("c"), undefined);
  draft.assign(["a", "c"], "Frigo");
  draft.undo();
  assert.equal(draft.place("a"), "Placard");
  assert.equal(draft.place("c"), undefined);
  draft.undo();
  assert.equal(draft.count(), 2);
  draft.undo();
  assert.equal(draft.count(), 0);
  assert.equal(draft.canUndo(), false);
});
