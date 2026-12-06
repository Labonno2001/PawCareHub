
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePawCare } from "@/context/PawCareContext";

const API_URL = "http://localhost:3001";

type ServiceCategory =
  | "VETERINARY"
  | "GROOMING"
  | "BOARDING"
  | "WELLNESS";

interface Service {
  id: number;
  name: string;
  category: ServiceCategory;
  description: string;
  price: number;
  durationMinutes: number;
  isActive: boolean;
}

interface ServiceForm {
  name: string;
  category: ServiceCategory;
  description: string;
  price: string;
  durationMinutes: string;
}

const emptyForm: ServiceForm = {
  name: "",
  category: "GROOMING",
  description: "",
  price: "",
  durationMinutes: "60",
};

const categories: { value: ServiceCategory; label: string }[] = [
  { value: "VETERINARY", label: "Veterinary Care" },
  { value: "GROOMING", label: "Pet Grooming" },
  { value: "BOARDING", label: "Pet Boarding" },
  { value: "WELLNESS", label: "Pet Wellness" },
];

function formatPrice(price: number) {
  return `৳${Number(price).toLocaleString("en-BD", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export default function ProviderServicesPage() {
  const { state, authLoading } = usePawCare();
  const currentUser = state.currentUser;

  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingId, setChangingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<ServiceForm>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/services/provider/mine`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          typeof data?.message === "string"
            ? data.message
            : "Unable to load your services.",
        );
      }

      if (!Array.isArray(data)) {
        throw new Error("The server returned an unexpected services response.");
      }

      setServices(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load your services.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && currentUser?.role === "provider") {
      loadServices();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, currentUser?.role, loadServices]);

  function updateForm<K extends keyof ServiceForm>(
    field: K,
    value: ServiceForm[K],
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    setFormOpen(true);
    setError("");
    setNotice("");
  }

  function openEditForm(service: Service) {
    setEditingId(service.id);
    setForm({
      name: service.name,
      category: service.category,
      description: service.description,
      price: String(service.price),
      durationMinutes: String(service.durationMinutes),
    });
    setFormOpen(true);
    setError("");
    setNotice("");
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setNotice("");

    const price = Number(form.price);
    const durationMinutes = Number(form.durationMinutes);

    if (!Number.isFinite(price) || price < 0.01 || price > 1000000) {
      setError("Enter a valid price between ৳0.01 and ৳1,000,000.");
      return;
    }

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 5 ||
      durationMinutes > 1440
    ) {
      setError("Duration must be a whole number between 5 and 1440 minutes.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        description: form.description.trim(),
        price,
        durationMinutes,
      };

      const isEditing = editingId !== null;
      const url = isEditing
        ? `${API_URL}/services/${editingId}`
        : `${API_URL}/services`;

      const response = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          typeof data?.message === "string"
            ? data.message
            : "Unable to save this service.",
        );
      }

      closeForm();
      await loadServices();
      setNotice(isEditing ? "Service updated successfully." : "Service created successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save this service.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleService(service: Service) {
    setChangingId(service.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${API_URL}/services/${service.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !service.isActive }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          typeof data?.message === "string"
            ? data.message
            : "Unable to change service availability.",
        );
      }

      await loadServices();
      setNotice(
        service.isActive
          ? "Service deactivated. It is now hidden from the public catalogue."
          : "Service activated. It is now available in the public catalogue.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to change service availability.",
      );
    } finally {
      setChangingId(null);
    }
  }

  if (authLoading || loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FBFBE8]">
        <p className="font-bold text-[#240702]">Loading your services...</p>
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FBFBE8] px-6">
        <section className="rounded-3xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-3xl font-black">Login Required</h1>
          <p className="mt-3 text-[#6B5148]">
            Log in with your approved provider account to manage services.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-block rounded-full bg-[#F26419] px-7 py-3 font-bold text-white"
          >
            Go to Login
          </Link>
        </section>
      </main>
    );
  }

  if (currentUser.role !== "provider") {
    return (
      <main className="min-h-screen bg-[#FBFBE8] px-6 py-16">
        <section className="mx-auto max-w-xl rounded-3xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-3xl font-black">Provider Access Only</h1>
          <p className="mt-3 text-[#6B5148]">
            Only approved service providers can manage services.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-full bg-[#240702] px-6 py-3 font-bold text-white"
          >
            Return to Dashboard
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FBFBE8] text-[#240702]">
      <header className="flex flex-wrap items-center justify-between gap-4 bg-[#240702] px-6 py-5 text-white">
        <Link href="/" className="text-2xl font-black">
          PawCare<span className="text-[#F26419]">Hub.</span>
        </Link>
        <Link href="/provider-dashboard" className="font-bold hover:text-[#FFA364]">
          Dashboard
        </Link>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-bold uppercase tracking-widest text-[#F26419]">
              Provider Workspace
            </p>
            <h1 className="mt-2 text-4xl font-black">Manage Services</h1>
            <p className="mt-3 text-[#6B5148]">
              Create, edit, and control the availability of your services.
            </p>
          </div>

          <button
            onClick={openCreateForm}
            className="rounded-full bg-[#F26419] px-6 py-3 font-black text-white hover:bg-[#D94F0C]"
          >
            + Add a Service
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-6 rounded-2xl bg-[#FAD4E8] p-4 font-semibold text-[#7A173E]">
            {error}
          </div>
        )}

        {notice && (
          <div role="status" className="mt-6 rounded-2xl bg-[#EAF4D5] p-4 font-semibold text-[#31520C]">
            {notice}
          </div>
        )}

        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="mt-8 space-y-5 rounded-3xl bg-white p-6 shadow-sm sm:p-8"
          >
            <h2 className="text-2xl font-black">
              {editingId === null ? "Create a Service" : "Edit Service"}
            </h2>

            <div>
              <label htmlFor="serviceName" className="mb-2 block font-bold">
                Service Name
              </label>
              <input
                id="serviceName"
                required
                minLength={1}
                maxLength={100}
                value={form.name}
                onChange={(e) => updateForm("name", e.target.value)}
                className="w-full rounded-xl border border-[#E8DCD5] px-4 py-3"
                placeholder="e.g. Full Pet Grooming"
              />
            </div>

            <div>
              <label htmlFor="category" className="mb-2 block font-bold">
                Category
              </label>
              <select
                id="category"
                value={form.category}
                onChange={(e) => updateForm("category", e.target.value as ServiceCategory)}
                className="w-full rounded-xl border border-[#E8DCD5] bg-white px-4 py-3"
              >
                {categories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="description" className="mb-2 block font-bold">
                Description
              </label>
              <textarea
                id="description"
                required
                minLength={1}
                maxLength={2000}
                rows={4}
                value={form.description}
                onChange={(e) => updateForm("description", e.target.value)}
                className="w-full rounded-xl border border-[#E8DCD5] px-4 py-3"
                placeholder="Describe what this service includes."
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="price" className="mb-2 block font-bold">
                  Price (BDT)
                </label>
                <input
                  id="price"
                  type="number"
                  required
                  min="0.01"
                  max="1000000"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => updateForm("price", e.target.value)}
                  className="w-full rounded-xl border border-[#E8DCD5] px-4 py-3"
                  placeholder="e.g. 1200"
                />
              </div>

              <div>
                <label htmlFor="duration" className="mb-2 block font-bold">
                  Duration (minutes)
                </label>
                <input
                  id="duration"
                  type="number"
                  required
                  min="5"
                  max="1440"
                  step="1"
                  value={form.durationMinutes}
                  onChange={(e) => updateForm("durationMinutes", e.target.value)}
                  className="w-full rounded-xl border border-[#E8DCD5] px-4 py-3"
                  placeholder="e.g. 60"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#F26419] px-7 py-3 font-black text-white disabled:opacity-60"
              >
                {saving ? "Saving..." : editingId === null ? "Create Service" : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-full bg-[#E6D7FF] px-7 py-3 font-bold"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="mt-9 space-y-5">
          {services.length === 0 ? (
            <div className="rounded-3xl bg-[#E6D7FF] px-6 py-14 text-center">
              <h2 className="text-2xl font-black">No Services Yet</h2>
              <p className="mt-3 text-[#513B32]">
                Create your first service to make it available to pet owners.
              </p>
            </div>
          ) : (
            services.map((service) => (
              <article
                key={service.id}
                className="rounded-3xl bg-white p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold uppercase tracking-wider text-[#F26419]">
                      {categories.find((item) => item.value === service.category)?.label ?? service.category}
                    </p>
                    <h2 className="mt-1 text-2xl font-black">{service.name}</h2>
                  </div>

                  <span
                    className={`rounded-full px-4 py-2 text-sm font-bold ${
                      service.isActive
                        ? "bg-[#C8E283]"
                        : "bg-[#FAD4E8]"
                    }`}
                  >
                    {service.isActive ? "Active" : "Inactive"}
                  </span>
                </div>

                <p className="mt-4 leading-7 text-[#6B5148]">
                  {service.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-[#6B5148]">
                  <p><strong>Price:</strong> {formatPrice(service.price)}</p>
                  <p><strong>Duration:</strong> {service.durationMinutes} minutes</p>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    onClick={() => openEditForm(service)}
                    className="rounded-full bg-[#E6D7FF] px-5 py-3 font-bold"
                  >
                    Edit
                  </button>

                  <button
                    onClick={() => toggleService(service)}
                    disabled={changingId === service.id}
                    className="rounded-full bg-[#240702] px-5 py-3 font-bold text-white disabled:opacity-60"
                  >
                    {changingId === service.id
                      ? "Updating..."
                      : service.isActive
                        ? "Deactivate"
                        : "Activate"}
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
