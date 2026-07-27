"use client";

import { DashboardSidebar } from "@/components";
import apiClient from "@/lib/api";
import { useEffect, useState } from "react";

type DashboardStats = {
  products: number;
  categories: number;
  users: number;
  orders: number;
  revenue: number;
};

const emptyStats: DashboardStats = {
  products: 0,
  categories: 0,
  users: 0,
  orders: 0,
  revenue: 0,
};

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(emptyStats);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.get("/api/products?mode=admin").then((response) => response.json()),
      apiClient.get("/api/categories").then((response) => response.json()),
      apiClient.get("/api/users").then((response) => response.json()),
      apiClient.get("/api/orders?limit=100").then((response) => response.json()),
    ])
      .then(([products, categories, users, orderData]) => {
        if (!active) return;
        const orders = Array.isArray(orderData) ? orderData : orderData.orders || [];
        setStats({
          products: Array.isArray(products) ? products.length : 0,
          categories: Array.isArray(categories) ? categories.length : 0,
          users: Array.isArray(users) ? users.length : 0,
          orders: orderData.pagination?.total ?? orders.length,
          revenue: orders.reduce(
            (sum: number, order: { total?: number }) => sum + (order.total || 0),
            0
          ),
        });
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, []);

  const cards = [
    ["Products", stats.products],
    ["Categories", stats.categories],
    ["Users", stats.users],
    ["Orders", stats.orders],
  ];

  return (
    <div className="mx-auto flex max-w-screen-2xl justify-start bg-white max-xl:flex-col">
      <DashboardSidebar />
      <main className="w-full p-6">
        <h1 className="mb-6 text-3xl font-semibold text-gray-900">Dashboard</h1>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(([label, value]) => (
            <section key={label} className="rounded-lg border bg-white p-6 shadow-sm">
              <p className="text-sm font-medium uppercase text-gray-500">{label}</p>
              <p className="mt-2 text-3xl font-bold text-gray-900">
                {loading ? "…" : value}
              </p>
            </section>
          ))}
        </div>
        <section className="mt-6 rounded-lg bg-blue-600 p-8 text-white">
          <p className="text-sm uppercase text-blue-100">Recorded order subtotal</p>
          <p className="mt-2 text-4xl font-bold">
            {loading ? "…" : `$${stats.revenue.toLocaleString()}`}
          </p>
          <p className="mt-2 text-sm text-blue-100">
            Based on the latest 100 orders. Payment is confirmed separately.
          </p>
        </section>
      </main>
    </div>
  );
}
