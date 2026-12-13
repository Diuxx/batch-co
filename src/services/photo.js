const maxSide = 1200;

export async function compressPhoto(file) {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml")
    throw Error("Choisis un fichier photo.");
  if (file.size > 20 * 1024 * 1024)
    throw Error("Photo trop volumineuse (20 Mio maximum).");

  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error("Photo illisible. Essaie une image JPEG, PNG ou WebP.");
  });
  const canvas = document.createElement("canvas");
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw Error("Traitement photo indisponible.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
  // Some browsers fall back to PNG when WebP encoding is unavailable.
  const encode = (type) =>
    new Promise((resolve) => canvas.toBlob(resolve, type, 0.82));
  let photo = await encode("image/webp");
  if (photo?.type !== "image/webp") photo = await encode("image/jpeg");
  if (!photo) throw Error("Impossible de compresser la photo.");
  return photo;
}
