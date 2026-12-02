export async function prepareImageForUpload(
  file: File,
  maxWidth = 1600,
  quality = 0.82,
): Promise<File> {
  const lowerName = file.name.toLowerCase();
  if (
    file.type === "image/svg+xml" ||
    lowerName.endsWith(".svg") ||
    file.type === "image/gif" ||
    lowerName.endsWith(".gif")
  ) {
    return file;
  }

  if (
    typeof createImageBitmap !== "function" ||
    typeof document === "undefined"
  ) {
    return file;
  }

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), "image/webp", quality),
    );
    if (!blob) return file;

    // Keep original if it was already WebP and smaller after no resize
    if (file.type === "image/webp" && scale === 1 && blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}
