import { DashboardSidebar } from "@/components";

export default function AdminSettingsPage() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const authConfigured = Boolean(process.env.NEXTAUTH_SECRET);

  return (
    <div className="mx-auto flex max-w-screen-2xl bg-white max-xl:flex-col">
      <DashboardSidebar />
      <main className="w-full p-6">
        <h1 className="text-3xl font-semibold text-gray-900">Settings</h1>
        <p className="mt-2 text-gray-600">
          Read-only environment status. Secrets are never displayed in the browser.
        </p>
        <div className="mt-8 grid max-w-3xl gap-4">
          <Setting label="API URL" value={apiUrl} ok />
          <Setting
            label="MongoDB connection"
            value={databaseConfigured ? "Configured" : "Missing"}
            ok={databaseConfigured}
          />
          <Setting
            label="Authentication secret"
            value={authConfigured ? "Configured" : "Missing"}
            ok={authConfigured}
          />
          <Setting
            label="Payment provider"
            value="Not configured — orders use manual payment confirmation"
            ok={false}
          />
        </div>
      </main>
    </div>
  );
}

function Setting({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <section className="flex items-center justify-between rounded-lg border p-5 shadow-sm">
      <div>
        <h2 className="font-semibold text-gray-900">{label}</h2>
        <p className="mt-1 text-sm text-gray-600">{value}</p>
      </div>
      <span className={`badge ${ok ? "badge-success" : "badge-warning"}`}>
        {ok ? "Ready" : "Attention"}
      </span>
    </section>
  );
}
