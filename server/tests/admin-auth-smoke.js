const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });
const { encode } = require("../../node_modules/next-auth/jwt");

const baseUrl = "http://localhost:3001/api";

async function run() {
  const anonymousResponse = await fetch(`${baseUrl}/categories`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "unauthorized-audit" }),
  });

  if (anonymousResponse.status !== 401) {
    throw new Error(`Expected anonymous status 401, got ${anonymousResponse.status}`);
  }

  const token = await encode({
    secret: process.env.NEXTAUTH_SECRET,
    token: {
      id: "audit-admin",
      email: process.env.ADMIN_EMAIL,
      role: "admin",
    },
  });

  const cookie = `next-auth.session-token=${encodeURIComponent(token)}`;
  const suffix = Date.now();
  const name = `secured-audit-${suffix}`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: cookie,
  };

  const csrfResponse = await fetch(`${baseUrl}/categories`, {
    method: "POST",
    headers: {
      ...headers,
      Origin: "https://malicious.example",
    },
    body: JSON.stringify({ name: `csrf-audit-${suffix}` }),
  });
  if (csrfResponse.status !== 403) {
    throw new Error(`Expected invalid origin status 403, got ${csrfResponse.status}`);
  }

  const createResponse = await fetch(`${baseUrl}/categories`, {
    method: "POST",
    headers,
    body: JSON.stringify({ name }),
  });

  if (createResponse.status !== 201) {
    throw new Error(
      `Expected admin create status 201, got ${createResponse.status}: ${await createResponse.text()}`
    );
  }

  const category = await createResponse.json();
  const merchantResponse = await fetch(`${baseUrl}/merchants`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: `Audit Merchant ${suffix}`,
      email: `merchant-${suffix}@example.com`,
      status: "ACTIVE",
    }),
  });

  if (merchantResponse.status !== 201) {
    throw new Error(`Expected merchant status 201, got ${merchantResponse.status}`);
  }

  const merchant = await merchantResponse.json();
  const productResponse = await fetch(`${baseUrl}/products`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      merchantId: merchant.id,
      categoryId: category.id,
      slug: `audit-product-${suffix}`,
      title: `Audit Product ${suffix}`,
      mainImage: "",
      price: 125,
      description: "Temporary audit product",
      manufacturer: "Audit",
      inStock: 2,
    }),
  });

  if (productResponse.status !== 201) {
    throw new Error(`Expected product status 201, got ${productResponse.status}`);
  }

  const product = await productResponse.json();
  const updateResponse = await fetch(`${baseUrl}/products/${product.id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ ...product, title: `Updated Audit Product ${suffix}` }),
  });

  if (updateResponse.status !== 200) {
    throw new Error(`Expected product update status 200, got ${updateResponse.status}`);
  }

  const userResponse = await fetch(`${baseUrl}/users`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      email: `audit-user-${suffix}@example.com`,
      password: "AuditPassword_123!",
      role: "user",
    }),
  });

  if (userResponse.status !== 201) {
    throw new Error(`Expected user status 201, got ${userResponse.status}`);
  }

  const user = await userResponse.json();
  const ordersResponse = await fetch(`${baseUrl}/orders`, {
    headers: { Cookie: cookie },
  });

  if (ordersResponse.status !== 200) {
    throw new Error(`Expected orders status 200, got ${ordersResponse.status}`);
  }

  const cleanup = [
    [`${baseUrl}/users/${user.id}`, 204],
    [`${baseUrl}/products/${product.id}`, 204],
    [`${baseUrl}/categories/${category.id}`, 204],
    [`${baseUrl}/merchants/${merchant.id}`, 204],
  ];

  for (const [url, expectedStatus] of cleanup) {
    const response = await fetch(url, {
      method: "DELETE",
      headers: { Cookie: cookie },
    });
    if (response.status !== expectedStatus) {
      throw new Error(`Cleanup failed for ${url}: ${response.status}`);
    }
  }

  console.log(
    "Admin CRUD smoke test passed: auth, CSRF origin, categories, merchants, products, users, orders, cleanup"
  );
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
