const fs = require("fs/promises");
const path = require("path");
const sharp = require("sharp");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });
const { encode } = require("../../node_modules/next-auth/jwt");

const baseUrl = "http://localhost:3001";

async function upload(cookie, buffer, type, previousImage) {
  const form = new FormData();
  form.append("uploadedFile", new Blob([buffer], { type }), "audit-image.jpg");
  if (previousImage) form.append("previousImage", previousImage);

  return fetch(`${baseUrl}/api/main-image`, {
    method: "POST",
    headers: cookie ? { Cookie: cookie } : undefined,
    body: form,
  });
}

async function cleanupStaleAuditData(cookie) {
  const authHeaders = { Cookie: cookie };
  const products = await (await fetch(`${baseUrl}/api/products?mode=admin`)).json();
  for (const product of products.filter((item) =>
    item.slug?.startsWith("image-audit-")
  )) {
    await fetch(`${baseUrl}/api/products/${product.id}`, {
      method: "DELETE",
      headers: authHeaders,
    });
  }

  const categories = await (await fetch(`${baseUrl}/api/categories`)).json();
  for (const category of categories.filter((item) =>
    item.name?.startsWith("image-audit-")
  )) {
    await fetch(`${baseUrl}/api/categories/${category.id}`, {
      method: "DELETE",
      headers: authHeaders,
    });
  }

  const merchants = await (await fetch(`${baseUrl}/api/merchants`)).json();
  for (const merchant of merchants.filter((item) =>
    item.name?.startsWith("Image Audit Merchant")
  )) {
    await fetch(`${baseUrl}/api/merchants/${merchant.id}`, {
      method: "DELETE",
      headers: authHeaders,
    });
  }
}

async function run() {
  const sourcePath = path.join(__dirname, "..", "..", "public", "32.jpg");
  const source = await fs.readFile(sourcePath);
  const token = await encode({
    secret: process.env.NEXTAUTH_SECRET,
    token: {
      id: "audit-admin",
      email: process.env.ADMIN_EMAIL,
      role: "admin",
    },
  });
  const cookie = `next-auth.session-token=${encodeURIComponent(token)}`;
  await cleanupStaleAuditData(cookie);

  const anonymous = await upload(null, source, "image/jpeg");
  if (anonymous.status !== 401) {
    throw new Error(`Expected anonymous status 401, got ${anonymous.status}`);
  }

  const invalid = await upload(cookie, Buffer.from("not an image"), "text/plain");
  if (invalid.status !== 415) {
    throw new Error(`Expected invalid type status 415, got ${invalid.status}`);
  }

  const firstResponse = await upload(cookie, source, "image/jpeg");
  if (firstResponse.status !== 201) {
    throw new Error(`First upload failed: ${await firstResponse.text()}`);
  }
  const first = await firstResponse.json();
  const firstPath = path.join(__dirname, "..", "..", "public", first.path);
  const optimizedBuffer = await fs.readFile(firstPath);
  const firstMetadata = await sharp(optimizedBuffer).metadata();
  if (firstMetadata.format !== "webp") throw new Error("Image was not converted");
  if (firstMetadata.width > 1600 || firstMetadata.height > 1600) {
    throw new Error("Image was not resized");
  }

  const secondResponse = await upload(cookie, source, "image/jpeg");
  if (secondResponse.status !== 201) {
    throw new Error(`Replacement failed: ${await secondResponse.text()}`);
  }
  const second = await secondResponse.json();

  const removeFirstResponse = await fetch(`${baseUrl}/api/main-image`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: JSON.stringify({ path: first.path }),
  });
  if (removeFirstResponse.status !== 204) {
    throw new Error(`Old image deletion failed: ${removeFirstResponse.status}`);
  }

  try {
    await fs.access(firstPath);
    throw new Error("Replaced image was not deleted");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const jsonHeaders = {
    "Content-Type": "application/json",
    Cookie: cookie,
  };
  const suffix = Date.now();
  const categoryResponse = await fetch(`${baseUrl}/api/categories`, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify({ name: `image-audit-${suffix}` }),
  });
  const category = await categoryResponse.json();
  const merchantResponse = await fetch(`${baseUrl}/api/merchants`, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify({ name: `Image Audit Merchant ${suffix}` }),
  });
  const merchant = await merchantResponse.json();
  const productResponse = await fetch(`${baseUrl}/api/products`, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify({
      merchantId: merchant.id,
      categoryId: category.id,
      slug: `image-audit-${suffix}`,
      title: `Image Audit ${suffix}`,
      mainImage: second.path,
      price: 10,
      description: "Image pipeline audit",
      manufacturer: "Audit",
      inStock: 1,
    }),
  });
  const product = await productResponse.json();

  const galleryUpload = await upload(cookie, source, "image/jpeg");
  const galleryFile = await galleryUpload.json();
  const galleryResponse = await fetch(`${baseUrl}/api/images`, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify({ productID: product.id, image: galleryFile.path }),
  });
  if (galleryResponse.status !== 201) {
    throw new Error(`Gallery creation failed: ${galleryResponse.status}`);
  }
  const gallery = await galleryResponse.json();
  const galleryDelete = await fetch(
    `${baseUrl}/api/images/item/${gallery.imageID}`,
    { method: "DELETE", headers: { Cookie: cookie } }
  );
  if (galleryDelete.status !== 204) {
    throw new Error(`Gallery deletion failed: ${galleryDelete.status}`);
  }

  const productDelete = await fetch(`${baseUrl}/api/products/${product.id}`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });
  if (productDelete.status !== 204) {
    throw new Error(
      `Product cleanup failed: ${productDelete.status} ${await productDelete.text()}`
    );
  }
  await fetch(`${baseUrl}/api/categories/${category.id}`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });
  await fetch(`${baseUrl}/api/merchants/${merchant.id}`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });

  for (const relativePath of [second.path, galleryFile.path]) {
    try {
      await fs.access(path.join(__dirname, "..", "..", "public", relativePath));
      throw new Error(`Image file was not deleted: ${relativePath}`);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }

  console.log(
    `Image pipeline passed: auth, validation, crop-ready upload, WebP ${first.width}x${first.height}, replacement, gallery, deletion`
  );
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
