const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");
const sharp = require("sharp");

const PUBLIC_DIRECTORY = path.resolve(__dirname, "..", "..", "public");
const PRODUCT_UPLOAD_DIRECTORY = path.join(
  PUBLIC_DIRECTORY,
  "uploads",
  "products"
);
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

async function storeProductImage(file) {
  if (!file) {
    const error = new Error("Image file is required");
    error.statusCode = 400;
    throw error;
  }

  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const error = new Error("Only JPEG, PNG and WebP images are allowed");
    error.statusCode = 415;
    throw error;
  }

  if (file.size > MAX_FILE_SIZE) {
    const error = new Error("Image must not exceed 10 MB");
    error.statusCode = 413;
    throw error;
  }

  await fs.mkdir(PRODUCT_UPLOAD_DIRECTORY, { recursive: true });

  const filename = `${crypto.randomUUID()}.webp`;
  const absolutePath = path.join(PRODUCT_UPLOAD_DIRECTORY, filename);

  const image = sharp(file.data, { failOn: "error" }).rotate();
  const metadata = await image.metadata();

  if (!metadata.width || !metadata.height) {
    const error = new Error("Invalid image file");
    error.statusCode = 400;
    throw error;
  }

  const result = await image
    .resize({
      width: 1600,
      height: 1600,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 82, effort: 4 })
    .toFile(absolutePath);

  return {
    path: `uploads/products/${filename}`,
    width: result.width,
    height: result.height,
    size: result.size,
    format: result.format,
  };
}

async function deleteProductImage(relativePath) {
  if (!relativePath || typeof relativePath !== "string") return false;

  const normalized = relativePath.replaceAll("\\", "/").replace(/^\/+/, "");
  if (!normalized.startsWith("uploads/products/")) return false;

  const absolutePath = path.resolve(PUBLIC_DIRECTORY, normalized);
  if (!absolutePath.startsWith(PRODUCT_UPLOAD_DIRECTORY + path.sep)) {
    return false;
  }

  let deletionPath = `${absolutePath}.deleting-${crypto.randomUUID()}`;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await fs.rename(absolutePath, deletionPath);
      break;
    } catch (error) {
      if (error.code === "ENOENT") return false;
      if (!["EBUSY", "EPERM"].includes(error.code) || attempt === 4) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
    }
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await fs.unlink(deletionPath);
      return true;
    } catch (error) {
      if (error.code === "ENOENT") return true;
      if (!["EBUSY", "EPERM"].includes(error.code) || attempt === 4) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
    }
  }

  return true;
}

module.exports = {
  storeProductImage,
  deleteProductImage,
  MAX_FILE_SIZE,
};
