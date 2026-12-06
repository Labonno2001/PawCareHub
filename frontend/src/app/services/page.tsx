
"use client";

import Link from "next/link";

import { useEffect, useMemo, useState } from "react";

const API_URL = "http://127.0.0.1:3001";

type ServiceCategory =
  | "VETERINARY"
  | "GROOMING"
  | "BOARDING"
  | "WELLNESS";

interface Service {
  id: number;
  name: string;
  category: ServiceCategory;
  description?: string;
  price: number;
  durationMinutes: number;
  isActive: boolean;
}

const categoryInfo: Record<
  ServiceCategory,
  {
    title: string;
    subtitle: string;
    icon: string;
  }
> = {
  VETERINARY: {
    title: "Veterinary Care",
    subtitle:
      "Professional veterinary checkups and medical care to keep your pet healthy.",
    icon: "🩺",
  },
  GROOMING: {
    title: "Pet Grooming",
    subtitle:
      "Bathing, trimming and grooming services to keep your pet clean and comfortable.",
    icon: "✂️",
  },
  BOARDING: {
    title: "Pet Boarding",
    subtitle:
      "A safe and comfortable place for your pet while you are away.",
    icon: "🏡",
  },
  WELLNESS: {
    title: "Pet Wellness",
    subtitle:
      "Preventive care and wellness services for a happier, healthier pet.",
    icon: "💚",
  },
};

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [rebookFromBookingId, setRebookFromBookingId] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] =
    useState<ServiceCategory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Read the category selected on the homepage.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const category = params.get("category");

    if (
      category &&
      Object.prototype.hasOwnProperty.call(categoryInfo, category)
    ) {
      setSelectedCategory(category as ServiceCategory);
    } else {
      setSelectedCategory(null);
    }
  }, []);

  // Load actual services from the backend.
  useEffect(() => {
    let isMounted = true;

    async function fetchServices() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_URL}/services`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(
            "Unable to load services. Please try again.",
          );
        }

        const result = await response.json();

        const serviceList: Service[] = Array.isArray(result)
          ? result
          : Array.isArray(result.services)
            ? result.services
            : [];

        if (isMounted) {
          setServices(
            serviceList.filter(
              (service) => service.isActive === true,
            ),
          );
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while loading services.",
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    const rebookFrom = new URLSearchParams(window.location.search).get("rebookFrom");
    if (rebookFrom && /^\d+$/.test(rebookFrom)) setRebookFromBookingId(Number(rebookFrom));

    fetchServices();

    return () => {
      isMounted = false;
    };
  }, []);

  // Show only services matching the selected category.
  const filteredServices = useMemo(() => {
    if (!selectedCategory) {
      return services;
    }

    return services.filter(
      (service) => service.category === selectedCategory,
    );
  }, [services, selectedCategory]);

  const currentCategory = selectedCategory
    ? categoryInfo[selectedCategory]
    : null;

  function formatPrice(price: number) {
    return `৳${Number(price).toLocaleString("en-BD")}`;
  }

  return (
    <main className="min-h-screen bg-[#faf9f6]">
      {/* Page header */}
      <section className="border-b border-orange-100 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-14 md:py-16">
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-orange-600">
            PAWCARE HUB / SERVICES
          </p>

          <div className="flex items-start gap-4">
            {currentCategory && (
              <span className="text-4xl md:text-5xl">
                {currentCategory.icon}
              </span>
            )}

            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-gray-950 md:text-5xl">
                {currentCategory
                  ? currentCategory.title
                  : "Explore Our Pet Care Services"}
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-7 text-gray-600 md:text-lg">
                {currentCategory
                  ? currentCategory.subtitle
                  : "Find trusted care for every stage of your pet's life. Explore our available services and choose the right care for your companion."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Service listing */}
      <section className="mx-auto min-h-[430px] max-w-7xl px-6 py-12 md:py-16">
        {!loading && !error && (
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-950">
              {currentCategory
                ? `Available ${currentCategory.title} Services`
                : "Available Services"}
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              {filteredServices.length}{" "}
              {filteredServices.length === 1
                ? "service"
                : "services"}{" "}
              available
            </p>
          </div>
        )}

        {/* Loading state */}
        {loading && (
          <div className="flex min-h-64 flex-col items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-100 border-t-orange-600" />

            <p className="mt-4 text-sm text-gray-500">
              Finding the best care for your pet...
            </p>
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
            <div className="mb-3 text-3xl">⚠️</div>

            <h3 className="font-bold text-red-800">
              Unable to load services
            </h3>

            <p className="mt-2 text-sm text-red-700">
              {error}
            </p>

            <p className="mt-2 text-xs text-red-600">
              Check that the PawCare Hub backend is running.
            </p>
          </div>
        )}

        {/* Service cards */}
        {!loading && !error && filteredServices.length > 0 && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredServices.map((service) => {
              const info = categoryInfo[service.category];

              return (
                <article
                  key={service.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-orange-200 hover:shadow-xl"
                >
                  {/* Card category */}
                  <div className="flex items-center justify-between border-b border-gray-100 bg-[#fffaf3] px-6 py-5">
                    <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-800">
                      {info?.title ?? service.category}
                    </span>

                    <span className="text-2xl">
                      {info?.icon ?? "🐾"}
                    </span>
                  </div>

                  {/* Card content */}
                  <div className="flex flex-1 flex-col p-6">
                    <h3 className="text-xl font-bold text-gray-950 transition group-hover:text-orange-700">
                      {service.name}
                    </h3>

                    <p className="mt-3 flex-1 text-sm leading-7 text-gray-600">
                      {service.description ||
                        "Professional care from the PawCare Hub team."}
                    </p>

                    {/* Price and duration */}
                    <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-5">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
                          Service price
                        </p>

                        <p className="mt-1 text-2xl font-extrabold text-orange-600">
                          {formatPrice(service.price)}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
                          Duration
                        </p>

                        <p className="mt-2 font-semibold text-gray-800">
                          {service.durationMinutes} minutes
                        </p>
                      </div>
                    </div>
                    {(!rebookFromBookingId || service.category === "VETERINARY") && (
                      <Link
                        href={`/bookings/new?serviceId=${service.id}${rebookFromBookingId ? `&rebookFrom=${rebookFromBookingId}` : ""}`}
                        className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-700"
                      >
                        {rebookFromBookingId ? "Choose this veterinarian" : "Book this service"}
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && filteredServices.length === 0 && (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-20 text-center">
            <div className="mb-5 text-5xl">
              {currentCategory?.icon ?? "🐾"}
            </div>

            <h3 className="text-xl font-bold text-gray-900">
              No services available yet
            </h3>

            <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-gray-500">
              {currentCategory
                ? `There are currently no active ${currentCategory.title.toLowerCase()} services. Please check back later.`
                : "There are currently no active services. Please check back later."}
            </p>

            <p className="mt-3 text-xs text-gray-400">
              Please contact the PawCare Hub team for assistance.
            </p>
          </div>
        )}
      </section>

      {/* Footer message */}
      <section className="border-t border-orange-100 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-10 text-center">
          <h2 className="text-xl font-bold text-gray-950">
            Your pet deserves the best care
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            PawCare Hub — caring for your pets, every step of the way.
          </p>
        </div>
      </section>
    </main>
  );
}
