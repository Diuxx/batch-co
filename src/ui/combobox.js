import controls from "../nz/controls.cjs";

const normalize = (v) =>
  v
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function searchMatcher(query) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return (value) => {
    const label = normalize(value);
    return words.every((word) => label.includes(word));
  };
}

/**
 * Keeps the [value, label] entries containing every word of the query,
 * accent- and case-insensitively. Labels starting with the query come first.
 */
export function filterItems(entries, query) {
  const matches = searchMatcher(query);
  const text = normalize(query).trim();
  return entries
    .filter((entry) => matches(entry[1]))
    .map((entry) => ({ entry, label: normalize(entry[1]) }))
    .sort(
      (a, b) =>
        Number(b.label.startsWith(text)) - Number(a.label.startsWith(text)),
    )
    .map(({ entry }) => entry);
}

function options(entries) {
  return entries.map(([id, label]) => ({ id, label }));
}

// The shared selector owns filtering and keyboard navigation. Web Awesome
// only positions its list in short dialogs and scrolling recipe forms.
const selectors = new WeakMap();
export function initCombobox(root) {
  if (selectors.has(root)) return;
  const input = root.querySelector(".combo-input");
  const list = root.querySelector('[role="listbox"]');
  const popup = root.querySelector("wa-popup");
  const selector = controls.initializeCombobox(root, {
    items: options(JSON.parse(root.dataset.items)),
    empty: "Aucun résultat",
    invalid: "Sélectionne un ingrédient dans la liste ou efface la saisie.",
  });
  popup.anchor = input;
  const observer = new MutationObserver(() => {
    popup.active = !list.hidden;
  });
  observer.observe(list, { attributes: true, attributeFilter: ["hidden"] });
  selectors.set(root, { selector, observer });
  input.addEventListener("focus", () => input.select());
  input.addEventListener("input", () => {
    if (root.dataset.allowCustom || !input.value.trim())
      input.setCustomValidity("");
  });
  input.addEventListener("blur", () => {
    if (!input.value.trim()) input.value = "";
  });
  input.addEventListener("keydown", (event) => {
    if (
      event.key !== "Enter" ||
      event.isComposing ||
      list.hidden ||
      input.hasAttribute("aria-activedescendant")
    )
      return;
    event.preventDefault();
    list.firstElementChild?.click();
  });
}

// A removed row would otherwise stay bound to the recipe form's reset event.
export function disposeCombobox(root) {
  const instance = selectors.get(root);
  if (!instance) return;
  instance.observer.disconnect();
  instance.selector.destroy();
  selectors.delete(root);
}

// Templates carry only the data. A cloned line is mounted when inserted.
export function addOption(root, id, label, select = false) {
  const entries = JSON.parse(root.dataset.items);
  if (!entries.some(([key]) => key === id)) {
    entries.push([id, label]);
    root.dataset.items = JSON.stringify(entries);
  }
  const value = root.querySelector('input[type="hidden"]');
  if (select) value.value = id;
  selectors.get(root)?.selector.setItems(options(entries));
  if (select) value.dispatchEvent(new Event("change", { bubbles: true }));
}
