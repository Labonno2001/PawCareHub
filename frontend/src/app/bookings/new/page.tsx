
"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const API_URL = "http://localhost:3001";

interface Pet {
  id: number;
  name: string;
  species: string;
  breed?: string | null;
}

interface Service {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  durationMinutes: number;
}

function getLocalDateString() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function NewBookingPage() {
  const router = useRouter();

  const [service, setService] = useState<Service | null>(null);
  const [pets, setPets] = useState<Pet[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [rebookFromBookingId, setRebookFromBookingId] = useState<number | null>(null);

  const [petId, setPetId] = useState("");
  const [bookingDate, setBookingDate] = useState("");
  const [bookingTime, setBookingTime] = useState("");
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const selectedServiceId = new URLSearchParams(
      window.location.search,
    ).get("serviceId");

    if (!selectedServiceId || !/^\d+$/.test(selectedServiceId)) {
      setError("No valid service was selected. Please choose a service first.");
      setLoading(false);
      return;
    }

    setServiceId(selectedServiceId);
    const rebookFrom = new URLSearchParams(window.location.search).get("rebookFrom");
    if (rebookFrom && /^\d+$/.test(rebookFrom)) setRebookFromBookingId(Number(rebookFrom));

    async function loadBookingData() {
      try {
        const [petsResponse, serviceResponse] = await Promise.all([
          fetch(`${API_URL}/pets`, {
            credentials: "include",
            cache: "no-store",
          }),
          fetch(`${API_URL}/services/${selectedServiceId}`, {
            credentials: "include",
            cache: "no-store",
          }),
        ]);

        if (petsResponse.status === 401 || petsResponse.status === 403) {
          const redirect = `/bookings/new?serviceId=${selectedServiceId}`;
          router.replace(`/login?redirect=${encodeURIComponent(redirect)}`);
          return;
        }

        if (!petsResponse.ok) {
          throw new Error("Unable to load your pets. Please try again.");
        }

        if (!serviceResponse.ok) {
          throw new Error(
            "This service is unavailable. It may have been removed or deactivated.",
          );
        }

        const petsData: Pet[] = await petsResponse.json();
        const serviceData: Service = await serviceResponse.json();

        setPets(petsData);
        setService(serviceData);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load booking information.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadBookingData();
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setNotice("");

    if (!serviceId || !petId || !bookingDate || !bookingTime) {
      setError("Please complete all required fields.");
      return;
    }

    if (bookingDate < getLocalDateString()) {
      setError("Please choose today or a future date.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/bookings`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          petId: Number(petId),
          serviceId: Number(serviceId),
          bookingDate,
          bookingTime,
          notes: notes.trim() || undefined,
          rebookedFromBookingId: rebookFromBookingId ?? undefined,
        }),
      });

      const data = await response.json().catch(() => null);

      if (response.status === 401 || response.status === 403) {
        const redirect = `/bookings/new?serviceId=${serviceId}`;
        router.replace(`/login?redirect=${encodeURIComponent(redirect)}`);
        return;
      }

      if (!response.ok) {
        const message = Array.isArray(data?.message)
          ? data.message.join(" ")
          : data?.message;

        throw new Error(
          message || "Unable to create your booking. Please try again.",
        );
      }

      setNotice(rebookFromBookingId
        ? "Your replacement appointment request was submitted. It is linked to your cancelled appointment."
        : "Your booking request was submitted successfully.");
      router.push("/bookings");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while creating your booking.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FBFBE8]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#E6D7FF] border-t-[#F26419]" />
          <p className="mt-4 font-semibold text-[#6B5148]">
            Preparing your booking...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FBFBE8] text-[#240702]">
      <header className="flex items-center justify-between bg-[#240702] px-6 py-5 text-white md:px-16">
        <Link href="/" className="text-2xl font-black">
          PawCare<span className="text-[#F26419]">Hub.</span>
        </Link>

        <Link
          href="/bookings"
          className="font-semibold transition-colors hover:text-[#FFA364]"
        >
          My Bookings
        </Link>
      </header>

      <section className="mx-auto max-w-3xl px-6 py-12">
        <Link
          href="/services"
          className="text-sm font-bold text-[#F26419] hover:underline"
        >
          ← Back to Services
        </Link>

        <h1 className="mt-5 text-3xl font-black md:text-4xl">
          Book a Pet Care Service
        </h1>

        <p className="mt-3 text-[#6B5148]">
          Choose your pet and preferred appointment time.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-2xl bg-[#FAD4E8] p-4 text-sm font-semibold text-[#240702]"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-6 rounded-2xl bg-[#C8E283] p-4 text-sm font-semibold"
          >
            {notice}
          </div>
        )}

        {!service && !error ? null : service ? (
          <div className="mt-8 rounded-3xl bg-[#E6D7FF] p-6">
            <p className="text-sm font-bold uppercase tracking-wider text-[#6B5148]">
              Selected Service
            </p>

            <h2 className="mt-2 text-2xl font-black">{service.name}</h2>

            <p className="mt-2 leading-7 text-[#513B32]">
              {service.description}
            </p>

            <div className="mt-4 flex flex-wrap gap-5">
              <p className="font-black">
                ৳{Number(service.price).toLocaleString("en-BD")}
              </p>
              <p className="text-sm font-semibold text-[#513B32]">
                {service.durationMinutes} minutes
              </p>
            </div>
          </div>
        ) : null}

        {service && (
          <form
            onSubmit={handleSubmit}
            className="mt-8 space-y-6 rounded-3xl bg-white p-6 shadow-sm md:p-8"
          >
            <div>
              <label
                htmlFor="pet"
                className="mb-2 block text-sm font-bold"
              >
                Select Your Pet *
              </label>

              {pets.length > 0 ? (
                <select
                  id="pet"
                  required
                  value={petId}
                  onChange={(event) => setPetId(event.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-[#F26419]"
                >
                  <option value="">Choose a pet</option>
                  {pets.map((pet) => (
                    <option key={pet.id} value={pet.id}>
                      {pet.name} ({pet.species})
                      {pet.breed ? ` - ${pet.breed}` : ""}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-xl bg-[#FAD4E8] p-4">
                  <p className="font-semibold">
                    You haven't added any pets yet.
                  </p>
                  <Link
                    href="/pets"
                    className="mt-2 inline-block font-bold text-[#A33A0A] underline"
                  >
                    Add your pet before booking
                  </Link>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="bookingDate"
                className="mb-2 block text-sm font-bold"
              >
                Preferred Date *
              </label>

              <input
                id="bookingDate"
                type="date"
                required
                min={getLocalDateString()}
                value={bookingDate}
                onChange={(event) => setBookingDate(event.target.value)}
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#F26419]"
              />
            </div>

            <div>
              <label
                htmlFor="bookingTime"
                className="mb-2 block text-sm font-bold"
              >
                Preferred Time *
              </label>

              <input
                id="bookingTime"
                type="time"
                required
                value={bookingTime}
                onChange={(event) => setBookingTime(event.target.value)}
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#F26419]"
              />

              <p className="mt-2 text-xs text-gray-500">
                Select your preferred appointment start time. The server will
                check for scheduling conflicts.
              </p>
            </div>

            <div>
              <label
                htmlFor="notes"
                className="mb-2 block text-sm font-bold"
              >
                Additional Notes (Optional)
              </label>

              <textarea
                id="notes"
                rows={4}
                maxLength={1000}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Tell the provider about your pet's needs..."
                className="w-full resize-y rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#F26419]"
              />

              <p className="mt-1 text-right text-xs text-gray-400">
                {notes.length}/1000
              </p>
            </div>

            <button
            
              type="submit"
              disabled={submitting || pets.length === 0}
              className="w-full rounded-xl bg-[#F26419] px-6 py-4 font-bold text-white transition-colors hover:bg-[#d94e0b] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Submitting Booking..." : "Confirm Booking Request"}
            </button>

            <p className="text-center text-xs text-gray-500">
              Your booking will be submitted as pending until the provider
              responds.
            </p>
          </form>
        )}
      </section>
    </main>
  );
}
