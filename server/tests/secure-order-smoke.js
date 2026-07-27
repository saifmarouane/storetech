const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });
const { encode } = require("../../node_modules/next-auth/jwt");

const baseUrl = "http://127.0.0.1:3001/api";

async function json(url, options = {}) {
  const response = await fetch(url, options);
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  return { response, body };
}

async function run() {
  const token = await encode({
    secret: process.env.NEXTAUTH_SECRET,
    token: { id: "order-audit-admin", email: process.env.ADMIN_EMAIL, role: "admin" },
  });
  const adminHeaders = {
    "Content-Type": "application/json",
    Cookie: `next-auth.session-token=${encodeURIComponent(token)}`,
  };
  const publicHeaders = { "Content-Type": "application/json" };
  const suffix = Date.now();

  const { body: category } = await json(`${baseUrl}/categories`, {
    method: "POST", headers: adminHeaders,
    body: JSON.stringify({ name: `Order Audit ${suffix}` }),
  });
  const { body: merchant } = await json(`${baseUrl}/merchants`, {
    method: "POST", headers: adminHeaders,
    body: JSON.stringify({ name: `Order Merchant ${suffix}`, status: "ACTIVE" }),
  });
  const { body: product } = await json(`${baseUrl}/products`, {
    method: "POST", headers: adminHeaders,
    body: JSON.stringify({
      merchantId: merchant.id, categoryId: category.id,
      slug: `secure-order-${suffix}`, title: `Secure Order Product ${suffix}`,
      mainImage: "", price: 125, description: "Secure order test product",
      manufacturer: "Audit", inStock: 5,
    }),
  });

  const { response: orderResponse, body: order } = await json(`${baseUrl}/orders`, {
    method: "POST", headers: publicHeaders,
    body: JSON.stringify({
      name: "Audit", lastname: "Customer", phone: "0612345678",
      email: `order-${suffix}@example.com`, company: "Audit Company",
      adress: "123 Audit Street", apartment: "1", postalCode: "20000",
      status: "tampered", total: 1, city: "Casablanca", country: "Morocco",
      orderNotice: "", items: [{ productId: product.id, quantity: 2 }],
    }),
  });
  if (orderResponse.status !== 201 || order.subtotal !== 250) {
    throw new Error(`Secure order creation failed: ${orderResponse.status} ${JSON.stringify(order)}`);
  }

  const { body: storedOrder } = await json(`${baseUrl}/orders/${order.id}`, {
    headers: { Cookie: adminHeaders.Cookie },
  });
  const { body: updatedProduct } = await json(`${baseUrl}/products/${product.id}`);
  if (storedOrder.total !== 250 || storedOrder.status !== "pending" || updatedProduct.inStock !== 3) {
    throw new Error("Server price, forced status, or stock decrement is incorrect");
  }

  const unauthorizedLine = await fetch(`${baseUrl}/order-product`, {
    method: "POST", headers: publicHeaders,
    body: JSON.stringify({ customerOrderId: order.id, productId: product.id, quantity: 1 }),
  });
  if (unauthorizedLine.status !== 401) {
    throw new Error(`Expected order-product status 401, got ${unauthorizedLine.status}`);
  }

  const deleteOrder = await fetch(`${baseUrl}/orders/${order.id}`, {
    method: "DELETE", headers: { Cookie: adminHeaders.Cookie },
  });
  if (deleteOrder.status !== 204) throw new Error(`Order cleanup failed: ${deleteOrder.status}`);

  const { body: restoredProduct } = await json(`${baseUrl}/products/${product.id}`);
  if (restoredProduct.inStock !== 5) {
    throw new Error(`Stock was not restored: ${restoredProduct.inStock}`);
  }

  for (const url of [
    `${baseUrl}/products/${product.id}`,
    `${baseUrl}/categories/${category.id}`,
    `${baseUrl}/merchants/${merchant.id}`,
  ]) {
    const response = await fetch(url, { method: "DELETE", headers: { Cookie: adminHeaders.Cookie } });
    if (response.status !== 204) throw new Error(`Cleanup failed: ${url}`);
  }

  console.log("Secure order passed: server pricing, forced status, atomic stock, private lines, stock restoration");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
