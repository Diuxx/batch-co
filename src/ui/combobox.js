const LIMIT = 50;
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

const parts = (combo) => ({
  items: JSON.parse(combo.dataset.items),
  text: combo.querySelector(".combo-input"),
  value: combo.querySelector("input[type=hidden]"),
  list: combo.querySelector(".combo-list"),
  popup: combo.querySelector("wa-popup"),
});

function setValue(combo, value) {
  const { value: control } = parts(combo);
  if (control.value === value) return;
  control.value = value;
  control.dispatchEvent(new Event("change", { bubbles: true }));
}

function close(combo) {
  const { list, text, popup } = parts(combo);
  list.hidden = true;
  popup.active = false;
  text.setAttribute("aria-expanded", "false");
}

function choose(combo, option) {
  const { text } = parts(combo);
  setValue(combo, option.dataset.value);
  text.value = option.dataset.label;
  text.setCustomValidity("");
  close(combo);
}

function open(combo, query) {
  const { items, list, text, popup } = parts(combo);
  const found = filterItems(items, query);
  list.replaceChildren(
    ...found.slice(0, LIMIT).map(([value, label]) => {
      const option = document.createElement("li");
      option.setAttribute("role", "option");
      option.dataset.value = value;
      option.dataset.label = label;
      option.textContent = label;
      return option;
    }),
  );
  if (!found.length || found.length > LIMIT) {
    const note = document.createElement("li");
    note.className = "combo-note";
    note.setAttribute("aria-disabled", "true");
    note.textContent = found.length
      ? found.length - LIMIT + " autres résultats · continue à écrire"
      : "Aucun résultat";
    list.append(note);
  }
  list.querySelector("[role=option]")?.classList.add("active");
  list.hidden = false;
  popup.anchor = text;
  popup.active = true;
  text.setAttribute("aria-expanded", "true");
}

function move(combo, step) {
  const options = [...parts(combo).list.querySelectorAll("[role=option]")];
  if (!options.length) return;
  const at = options.findIndex((o) => o.classList.contains("active"));
  options[at]?.classList.remove("active");
  const next = options[(at + step + options.length) % options.length];
  next.classList.add("active");
  next.scrollIntoView({ block: "nearest" });
}

// An unmatched or emptied text never leaves a stale choice behind.
function settle(combo) {
  const { text } = parts(combo);
  close(combo);
  if (!text.value.trim()) text.value = "";
}

function onKeydown(e) {
  const combo = e.target.closest?.(".combo");
  if (!combo || !e.target.classList.contains("combo-input")) return;
  const { list } = parts(combo);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    if (list.hidden) open(combo, "");
    else move(combo, e.key === "ArrowDown" ? 1 : -1);
  } else if (e.key === "Enter" && !list.hidden) {
    e.preventDefault();
    const active = list.querySelector(".active");
    if (active) choose(combo, active);
  } else if (e.key === "Escape" && !list.hidden) {
    e.preventDefault();
    e.stopPropagation();
    settle(combo);
  }
}

/** Wires every `.combo` of the document, including those added later. */
export function initCombobox(root = document) {
  // Capture phase so Escape closes the list before it closes the dialog.
  root.addEventListener("keydown", onKeydown, true);
  root.addEventListener("input", (e) => {
    const combo = e.target.closest?.(".combo");
    if (!combo || !e.target.classList.contains("combo-input")) return;
    setValue(combo, "");
    e.target.setCustomValidity(
      !combo.dataset.allowCustom && e.target.value.trim()
        ? "Sélectionne un ingrédient dans la liste ou efface la saisie."
        : "",
    );
    open(combo, e.target.value);
  });
  root.addEventListener("focusin", (e) => {
    const combo = e.target.closest?.(".combo");
    if (!combo || !e.target.classList.contains("combo-input")) return;
    e.target.select();
    open(combo, "");
  });
  root.addEventListener("focusout", (e) => {
    const combo = e.target.closest?.(".combo");
    if (combo && e.target.classList.contains("combo-input")) settle(combo);
  });
  // Keeps focus in the input so focusout does not discard the click.
  root.addEventListener("mousedown", (e) => {
    const option = e.target.closest?.(".combo [role=option]");
    if (!option) return;
    e.preventDefault();
    choose(option.closest(".combo"), option);
  });
}

/** Adds an entry to a combobox (also inside a <template>) and selects it. */
export function addOption(combo, value, label, select = false) {
  const { items } = parts(combo);
  if (!items.some(([v]) => v === value)) {
    items.push([value, label]);
    combo.dataset.items = JSON.stringify(items);
  }
  if (!select) return;
  setValue(combo, value);
  parts(combo).text.value = label;
  parts(combo).text.setCustomValidity("");
}
