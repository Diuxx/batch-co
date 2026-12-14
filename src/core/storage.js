// A session only tracks destinations. Quantities stay in the form until submit.
export function storageDraft(items, lots, places) {
  const last = new Map(lots.map((lot) => [lot.food, lot.place]));
  const assigned = new Map();
  const history = [];

  function move(keys, destination) {
    const previous = new Map();
    for (const key of keys) {
      const place = destination(key);
      if (!places.includes(place) || assigned.get(key) === place) continue;
      previous.set(key, assigned.get(key));
      assigned.set(key, place);
    }
    if (previous.size) history.push(previous);
  }

  const suggestions = new Map(
    items
      .filter((item) => item.food)
      .map((item) => [item.key, last.get(item.food)]),
  );
  const suggested = () =>
    [...suggestions.keys()].filter(
      (key) => !assigned.has(key) && places.includes(suggestions.get(key)),
    );
  return {
    place: (key) => assigned.get(key),
    count: () => assigned.size,
    canUndo: () => history.length > 0,
    assign: (keys, place) => move(keys, () => place),
    suggested,
    auto: () => move(suggested(), (key) => suggestions.get(key)),
    undo() {
      for (const [key, place] of history.pop() ?? []) {
        if (place === undefined) assigned.delete(key);
        else assigned.set(key, place);
      }
    },
  };
}
