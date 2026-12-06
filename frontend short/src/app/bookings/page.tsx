
"use client";

import { useCallback, useEffect, useState } from "react";

const API_URL = "http://localhost:3001";

type Booking = {
  id: number;
  ownerId: number;
  petId: number;
  serviceId: number;
  bookingDate: string;
  bookingTime: string;
  status: "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED" | "COMPLETED";
  notes: string | null;
  cancellationRequestStatus?: "NONE" | "REQUESTED" | "APPROVED" | "REJECTED";
  cancellationReason?: string | null;
  cancellationAdminNote?: string | null;
  refundStatus?: "NONE" | "REQUESTED" | "APPROVED" | "REJECTED" | "PROCESSED";
  refundReason?: string | null;
  refundAdminNote?: string | null;
  refundTransactionReference?: string | null;
  rebookedFromBookingId?: number | null;
  pet?: { name: string };
  service?: {
    name: string;
    price: number;
    durationMinutes: number;
    category?: string;
  };
  provider?: { fullName: string };
};

function formatDate(date: string) {
  const parsed = new Date(`${date}T00:00:00`);
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

function getStatusStyle(status: string) {
  switch (status) {
    case "CONFIRMED":
    case "APPROVED":
    case "PROCESSED":
      return "bg-[#C8E283] text-[#240702]";
    case "PENDING":
    case "REQUESTED":
      return "bg-[#FFBE6B] text-[#240702]";
    case "REJECTED":
      return "bg-red-100 text-red-800";
    case "CANCELLED":
      return "bg-gray-200 text-gray-700";
    case "COMPLETED":
      return "bg-[#E6D7FF] text-[#310E68]";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [unauthorized, setUnauthorized] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadBookings = useCallback(async () => {
    try {
      setError("");

      const response = await fetch(`${API_URL}/bookings/my`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (response.status === 401 || response.status === 403) {
        setUnauthorized(true);
        return;
      }

      if (!response.ok) {
        throw new Error("Could not load your bookings. Please try again.");
      }

      setBookings(await response.json());
      setUnauthorized(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading bookings.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function requestRefund(bookingId: number) {
    const reason = window.prompt(
      "Please explain why you are requesting a refund (at least 5 characters):",
    );

    if (reason === null) return;

    if (reason.trim().length < 5) {
      setError("Please enter a refund reason of at least 5 characters.");
      return;
    }

    setBusyId(bookingId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API_URL}/bookings/${bookingId}/refund-request`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: reason.trim() }),
        },
      );

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.message || "Unable to submit refund request.");
      }

      setNotice("Your refund request has been submitted for admin review.");
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refund request failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#FBFBE8] text-[#240702]">
      <header className="flex flex-wrap items-center justify-between gap-4 bg-[#240702] px-6 py-5 text-white md:px-16">
        <a href="/" className="text-2xl font-black">
          PawCare<span className="text-[#F26419]">Hub.</span>
        </a>

        <nav className="flex items-center gap-6 font-bold">
          <a href="/services" className="hover:text-[#FFBE6B]">
            Services
          </a>
          <a href="/dashboard" className="hover:text-[#FFBE6B]">
            Dashboard
          </a>
        </nav>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="text-4xl font-black">My Bookings</h1>

        <p className="mt-3 text-[#6B5148]">
          View your pet care appointments, cancellation decisions, and refund progress.
        </p>

        <a
          href="/services"
          className="mt-7 inline-block rounded-full bg-[#F26419] px-6 py-3 font-bold text-white transition hover:bg-[#d9500e]"
        >
          + Book a Service
        </a>

        {notice && (
          <div className="mt-6 rounded-2xl bg-[#C8E283] p-4 font-semibold">
            {notice}
          </div>
        )}

        {loading && (
          <div className="mt-10 rounded-3xl bg-white p-8 text-center shadow-sm">
            <p className="font-semibold">Loading your bookings...</p>
          </div>
        )}

        {unauthorized && (
          <div className="mt-10 rounded-3xl bg-white p-8 text-center shadow-sm">
            <h2 className="text-2xl font-black">Please log in</h2>
            <p className="mt-3 text-[#6B5148]">
              You need to log in to view your bookings.
            </p>
            <a
              href="/login"
              className="mt-5 inline-block rounded-full bg-[#F26419] px-6 py-3 font-bold text-white"
            >
              Login
            </a>
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-3xl border border-red-200 bg-red-50 p-6 text-red-800">
            <p className="font-semibold">{error}</p>
            <button
              onClick={() => void loadBookings()}
              className="mt-3 font-bold underline"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && !unauthorized && bookings.length === 0 && (
          <div className="mt-10 rounded-3xl bg-white p-10 text-center shadow-sm">
            <h2 className="mt-4 text-2xl font-black">No bookings yet</h2>
            <p className="mt-3 text-[#6B5148]">
              Your pet's appointments will appear here after you book a service.
            </p>
            <a
              href="/services"
              className="mt-6 inline-block rounded-full bg-[#F26419] px-6 py-3 font-bold text-white"
            >
              Explore Services
            </a>
          </div>
        )}

        {!loading && !error && !unauthorized && bookings.length > 0 && (
          <div className="mt-10 space-y-5">
            {bookings.map((booking) => (
              <article
                key={booking.id}
                className="rounded-3xl bg-white p-7 shadow-sm transition hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-[#F26419]">
                      Booking #{booking.id}
                    </p>

                    <h2 className="mt-2 text-2xl font-black">
                      {booking.service?.name ?? "Service"}
                    </h2>

                    <p className="mt-3 text-[#6B5148]">
                      Pet: {booking.pet?.name ?? "Pet"}
                    </p>
                    <p className="mt-1 text-[#6B5148]">
                      Date: {formatDate(booking.bookingDate)}
                    </p>
                    <p className="mt-1 text-[#6B5148]">
                      Time: {formatTime(booking.bookingTime)}
                    </p>

                    {booking.provider?.fullName && (
                      <p className="mt-1 text-[#6B5148]">
                        Provider: {booking.provider.fullName}
                      </p>
                    )}

                    {booking.service?.price !== undefined && (
                      <p className="mt-2 font-bold text-[#240702]">
                        Listed price: ৳{Number(booking.service.price).toLocaleString("en-BD")}
                      </p>
                    )}

                    {booking.notes && (
                      <p className="mt-3 text-sm text-[#6B5148]">
                        Notes: {booking.notes}
                      </p>
                    )}

                    {booking.rebookedFromBookingId && (
                      <p className="mt-2 text-sm font-semibold text-[#6B5148]">
                        Rebooked from booking #{booking.rebookedFromBookingId}
                      </p>
                    )}
                  </div>

                  <span
                    className={`${getStatusStyle(booking.status)} rounded-full px-4 py-2 text-sm font-bold`}
                  >
                    {booking.status}
                  </span>
                </div>

                {booking.cancellationRequestStatus &&
                  booking.cancellationRequestStatus !== "NONE" && (
                    <div className="mt-6 rounded-2xl bg-[#FBFBE8] p-5">
                      <h3 className="font-black">Veterinarian cancellation</h3>
                      <p className="mt-2">
                        Request status:{" "}
                        <strong>{booking.cancellationRequestStatus}</strong>
                      </p>

                      {booking.cancellationReason && (
                        <p className="mt-1 text-sm text-[#6B5148]">
                          Reason: {booking.cancellationReason}
                        </p>
                      )}

                      {booking.cancellationAdminNote && (
                        <p className="mt-1 text-sm text-[#6B5148]">
                          Admin note: {booking.cancellationAdminNote}
                        </p>
                      )}

                      {booking.cancellationRequestStatus === "REQUESTED" && (
                        <p className="mt-3 text-sm font-semibold text-[#6B5148]">
                          Waiting for admin approval. Your appointment is still confirmed.
                        </p>
                      )}

                      {booking.cancellationRequestStatus === "REJECTED" && (
                        <p className="mt-3 text-sm font-semibold text-[#6B5148]">
                          The cancellation was rejected. Your appointment remains confirmed.
                        </p>
                      )}

                      {booking.cancellationRequestStatus === "APPROVED" && (
                        <div className="mt-4 space-y-3">
                          <p className="font-semibold text-[#6B5148]">
                            Your appointment was cancelled with admin approval. Choose what you want to do next.
                          </p>

                          <a
                            href={`/services?rebookFrom=${booking.id}`}
                            className="inline-block rounded-full bg-[#240702] px-5 py-3 font-bold text-white"
                          >
                            Book another veterinarian
                          </a>

                          {(!booking.refundStatus || booking.refundStatus === "NONE" ||
                            booking.refundStatus === "REJECTED") && (
                            <div>
                              <button
                                disabled={busyId === booking.id}
                                onClick={() => void requestRefund(booking.id)}
                                className="rounded-full bg-[#FAD4E8] px-5 py-3 font-bold disabled:opacity-50"
                              >
                                {booking.refundStatus === "REJECTED"
                                  ? "Submit another refund request"
                                  : "Request a refund"}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                {booking.refundStatus &&
                  booking.refundStatus !== "NONE" && (
                    <div className="mt-4 rounded-2xl bg-[#FBFBE8] p-5">
                      <h3 className="font-black">Refund tracking</h3>
                      <span
                        className={`mt-2 inline-block rounded-full px-4 py-2 text-sm font-bold ${getStatusStyle(booking.refundStatus)}`}
                      >
                        {booking.refundStatus}
                      </span>

                      {booking.refundAdminNote && (
                        <p className="mt-2 text-sm text-[#6B5148]">
                          Admin note: {booking.refundAdminNote}
                        </p>
                      )}

                      {booking.refundTransactionReference && (
                        <p className="mt-2 text-sm text-[#6B5148]">
                          Transaction reference: {booking.refundTransactionReference}
                        </p>
                      )}

                      {booking.refundStatus === "APPROVED" && (
                        <p className="mt-2 text-sm font-semibold text-[#6B5148]">
                          Approved. Awaiting actual payment processing.
                        </p>
                      )}

                      {booking.refundStatus === "PROCESSED" && (
                        <p className="mt-2 text-sm font-semibold text-[#6B5148]">
                          The refund has been marked as processed by the administrator.
                        </p>
                      )}
                    </div>
                  )}

                {busyId === booking.id && (
                  <p className="mt-3 text-sm font-semibold text-[#6B5148]">
                    Submitting your request...
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
