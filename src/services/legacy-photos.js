import { validate } from "../core/schema.js";

// IndexedDB returns a private copy. The caller commits the cleaned document
// and its extracted images together, only after validation succeeds.
export function extractLegacyPhotos(data) {
  if (!Array.isArray(data?.recipes) || !Array.isArray(data.batches)) return;
  const photos = new Map();
  let changed = false;
  function extract(dish, recipeId) {
    if (!dish || !Object.hasOwn(dish, "photo")) return;
    const value = dish.photo;
    // Empty strings and single digits used to select bundled placeholders.
    if (typeof value !== "string" || value.length > 200000)
      throw Error("Ancienne photo invalide.");
    if (!/^[0-7]?$/.test(value)) {
      if (!/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))
        throw Error("Ancienne photo invalide.");
      if (recipeId && !photos.has(recipeId)) {
        const bytes = Uint8Array.from(atob(value.split(",")[1]), (c) =>
          c.charCodeAt(0),
        );
        photos.set(recipeId, new Blob([bytes], { type: "image/webp" }));
      }
    }
    delete dish.photo;
    changed = true;
  }
  const ids = new Set(data.recipes.map((recipe) => recipe?.id));
  for (const recipe of data.recipes) extract(recipe, recipe?.id);
  for (const batch of data.batches)
    extract(batch, ids.has(batch?.recipe) ? batch.recipe : null);
  if (!changed) return;
  validate(data);
  return photos;
}
