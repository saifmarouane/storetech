const fs = require("fs/promises");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });
const { encode } = require("../../node_modules/next-auth/jwt");

const api = "http://localhost:3001/api";
const frontend = "http://localhost:3000";

async function expectStatus(response, expected, label) {
  if (response.status !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${response.status}`);
  }
  return response;
}

async function cleanupStale(headers) {
  const products = await (await fetch(`${api}/products?mode=admin`)).json();
  for (const product of products.filter((item) =>
    item.slug?.startsWith("sync-product-")
  )) {
    await fetch(`${api}/products/${product.id}`, {
      method: "DELETE",
      headers: { Cookie: headers.Cookie },
    });
  }

  const categories = await (await fetch(`${api}/categories`)).json();
  for (const category of categories.filter((item) =>
    item.name?.startsWith("sync-category-")
  )) {
    await fetch(`${api}/categories/${category.id}`, {
      method: "DELETE",
      headers: { Cookie: headers.Cookie },
    });
  }

  const merchants = await (await fetch(`${api}/merchants`)).json();
  for (const merchant of merchants.filter((item) =>
    item.name?.startsWith("Sync Merchant")
  )) {
    await fetch(`${api}/merchants/${merchant.id}`, {
      method: "DELETE",
      headers: { Cookie: headers.Cookie },
    });
  }
}

async function run() {
  const token = await encode({
    secret: process.env.NEXTAUTH_SECRET,
    token: { id: "audit-admin", email: process.env.ADMIN_EMAIL, role: "admin" },
  });
  const cookie = `next-auth.session-token=${encodeURIComponent(token)}`;
  const headers = { "Content-Type": "application/json", Cookie: cookie };
  await cleanupStale(headers);
  const suffix = Date.now();
  const categoryName = `sync-category-${suffix}`;
  const slug = `sync-product-${suffix}`;
  const title = `Sync Product ${suffix}`;

  const category = await (
    await expectStatus(
      await fetch(`${api}/categories`, {
        method: "POST",
        headers,
        body: JSON.stringify({ name: categoryName }),
      }),
      201,
      "category create"
    )
  ).json();

  const merchant = await (
    await expectStatus(
      await fetch(`${api}/merchants`, {
        method: "POST",
        headers,
        body: JSON.stringify({ name: `Sync Merchant ${suffix}` }),
      }),
      201,
      "merchant create"
    )
  ).json();

  const source = await fs.readFile(
    path.join(__dirname, "..", "..", "public", "32.jpg")
  );
  const form = new FormData();
  form.append(
    "uploadedFile",
    new Blob([source], { type: "image/jpeg" }),
    "sync.jpg"
  );
  const uploaded = await (
    await expectStatus(
      await fetch(`${api}/main-image`, {
        method: "POST",
        headers: { Cookie: cookie },
        body: form,
      }),
      201,
      "image upload"
    )
  ).json();

  const product = await (
    await expectStatus(
      await fetch(`${api}/products`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          merchantId: merchant.id,
          categoryId: category.id,
          slug,
          title,
          mainImage: uploaded.path,
          price: 199,
          description: "Searchable synchronization description",
          manufacturer: "Sync Audit",
          inStock: 4,
        }),
      }),
      201,
      "product create"
    )
  ).json();

  const gallery = await (
    await expectStatus(
      await fetch(`${api}/images`, {
        method: "POST",
        headers,
        body: JSON.stringify({ productID: product.id, image: uploaded.path }),
      }),
      201,
      "gallery create"
    )
  ).json();

  const catalog = await (await fetch(`${api}/products?page=1`)).json();
  if (!catalog.some((item) => item.id === product.id)) {
    throw new Error("Product missing from catalog");
  }

  const filtered = await (
    await fetch(
      `${api}/products?filters[category][$equals]=${categoryName}&page=1`
    )
  ).json();
  if (!filtered.some((item) => item.id === product.id)) {
    throw new Error("Product missing from category filter");
  }

  const search = await (
    await fetch(`${api}/search?query=${encodeURIComponent("synchronization")}`)
  ).json();
  if (!search.some((item) => item.id === product.id)) {
    throw new Error("Product missing from search");
  }

  const bySlug = await (
    await expectStatus(await fetch(`${api}/slugs/${slug}`), 200, "slug lookup")
  ).json();
  if (bySlug.id !== product.id || bySlug.category?.id !== category.id) {
    throw new Error("Slug response is not synchronized");
  }

  const galleryItems = await (await fetch(`${api}/images/${product.id}`)).json();
  if (!galleryItems.some((item) => item.imageID === gallery.imageID)) {
    throw new Error("Gallery image missing");
  }

  const updatedTitle = `${title} Updated`;
  await expectStatus(
    await fetch(`${api}/products/${product.id}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ ...product, title: updatedTitle, price: 249 }),
    }),
    200,
    "product update"
  );
  const updated = await (await fetch(`${api}/slugs/${slug}`)).json();
  if (updated.title !== updatedTitle || updated.price !== 249) {
    throw new Error("Updated product not visible through slug API");
  }

  for (const [url, marker] of [
    [`${frontend}/product/${slug}`, updatedTitle],
    [`${frontend}/shop/${categoryName}`, updatedTitle],
    [`${frontend}/search?search=synchronization`, updatedTitle],
  ]) {
    const response = await fetch(url);
    const html = await response.text();
    if (!response.ok || !html.includes(marker)) {
      throw new Error(`Frontend render failed for ${url}: ${response.status}`);
    }
  }

  await fetch(`${api}/products/${product.id}`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });
  await fetch(`${api}/categories/${category.id}`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });
  await fetch(`${api}/merchants/${merchant.id}`, {
    method: "DELETE",
    headers: { Cookie: cookie },
  });

  const missing = await fetch(`${api}/slugs/${slug}`);
  if (missing.status !== 404) throw new Error("Deleted product is still visible");

  console.log(
    "Frontend synchronization passed: catalog, category, search, slug, image, update, render, delete"
  );
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
