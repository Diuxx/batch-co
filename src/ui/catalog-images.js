import sheets from "../catalog/images.json" with { type: "json" };

// Each WebP is a 5 × 5 grid in reading order. Names are stable across
// existing profiles, whereas the importer generates fresh local IDs.
function indexTiles(files) {
  const tiles = new Map();
  for (const [file, names] of Object.entries(files)) {
    names.forEach((name, index) => {
      const x = (index % 5) * 25;
      const y = Math.floor(index / 5) * 25;
      tiles.set(name.toLowerCase(), `url('./${file}') ${x}% ${y}% / 500% 500%`);
    });
  }
  return tiles;
}

const ingredients = indexTiles(sheets.ingredients);
const recipes = indexTiles(sheets.recipes);

function thumbnail(tiles, name, fallback = "") {
  const background = tiles.get(name.trim().toLowerCase());
  if (!background) return fallback;
  return `<span class="catalog-thumbnail" aria-hidden="true">${fallback}<span style="background:${background}"></span></span>`;
}

export const ingredientThumbnail = (food) => thumbnail(ingredients, food.name);
export const recipeThumbnail = (recipe, fallback) =>
  thumbnail(recipes, recipe.name, fallback);
