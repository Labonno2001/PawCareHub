
"use client";

import { useCallback, useEffect, useState } from "react";

const API_URL = "http://localhost:3001";

interface Booking {
  id: number;
  status: "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED" | "COMPLETED";
  bookingDate: string;
  bookingTime: string;
  notes?: string | null;
  cancellationRequestStatus?: "NONE" | "REQUESTED" | "APPROVED" | "REJECTED";
  cancellationReason?: string | null;
  pet?: { name: string };
  owner?: { fullName: string; email: string };
  service?: { name: string; category: string; durationMinutes: number };
}

export default function ProviderBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadBookings = useCallback(async () => {
    try {
      setError("");
      const response = await fetch(`${API_URL}/bookings/provider`, {
        credentials: "include",
        cache: "no-store",
      });

      if (response.status === 401 || response.status === 403) {
        window.location.href = "/login?redirect=%2Fprovider-bookings";
        return;
      }

      if (!response.ok) throw new Error("Unable to load your bookings.");

      setBookings(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function updateStatus(id: number, status: string) {
    setBusyId(id);
    setError("");

    try {
      const response = await fetch(`${API_URL}/bookings/${id}/status`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || "Unable to update booking.");
      }

      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function requestCancellation(id: number) {
    const reason = window.prompt(
      "Explain why you need to cancel this appointment (at least 5 characters):",
    );

    if (reason === null) return;
    if (reason.trim().length < 5) {
      setError("Please provide a cancellation reason of at least 5 characters.");
      return;
    }

    setBusyId(id);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/bookings/${id}/cancellation-request`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: reason.trim() }),
        },
      );

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || "Unable to submit cancellation request.");
      }

      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setBusyId(null);
    }
  }

  function label(status: string) {
    return status.replaceAll("_", " ");
  }

  return (
    <main className="min-h-screen bg-[#FBFBE8] text-[#240702]">
      <header className="flex justify-between bg-[#240702] px-6 py-5 text-white">
        <a href="/" className="text-2xl font-black">
          PawCare<span className="text-[#F26419]">Hub.</span>
        </a>
        <a href="/provider-dashboard" className="font-bold">Dashboard</a>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-12">
        <h1 className="text-4xl font-black">Service Bookings 📋</h1>
        <p className="mt-3 text-[#6B5148]">
          Manage appointments and submit cancellation requests for admin review.
        </p>

        {error && (
          <p className="mt-6 rounded-xl bg-[#FAD4E8] p-4 font-semibold text-[#7A173D]">
            {error}
          </p>
        )}

        {loading ? (
          <p className="mt-8 font-semibold">Loading bookings...</p>
        ) : bookings.length === 0 ? (
          <p className="mt-8 rounded-2xl bg-white p-8 text-[#6B5148]">
            You don't have any bookings yet.
          </p>
        ) : (
          <div className="mt-8 space-y-5">
            {bookings.map((booking) => (
              <article key={booking.id} className="rounded-3xl bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-2xl font-black">
                    {booking.pet?.name || "Pet"} — Booking #{booking.id}
                  </h2>
                  <span className="rounded-full bg-[#E6D7FF] px-4 py-2 text-sm font-bold">
                    {label(booking.status)}
                  </span>
                </div>

                <div className="mt-4 space-y-2 text-[#6B5148]">
                  <p><strong>Owner:</strong> {booking.owner?.fullName || "Unknown"}</p>
                  <p><strong>Owner email:</strong> {booking.owner?.email || "—"}</p>
                  <p><strong>Service:</strong> {booking.service?.name || "—"}</p>
                  <p><strong>Date:</strong> {booking.bookingDate}</p>
                  <p><strong>Time:</strong> {booking.bookingTime}</p>
                  {booking.notes && <p><strong>Notes:</strong> {booking.notes}</p>}
                </div>

                {booking.cancellationRequestStatus &&
                  booking.cancellationRequestStatus !== "NONE" && (
                    <div className="mt-4 rounded-xl bg-[#FFF1D6] p-4">
                      <p className="font-bold">
                        Cancellation request: {label(booking.cancellationRequestStatus)}
                      </p>
                      {booking.cancellationReason && (
                        <p className="mt-1 text-sm text-[#6B5148]">
                          Reason: {booking.cancellationReason}
                        </p>
                      )}
                      {booking.cancellationRequestStatus === "REQUESTED" && (
                        <p className="mt-2 text-sm font-semibold">
                          The appointment remains confirmed until an admin decides.
                        </p>
                      )}
                    </div>
                  )}

                <div className="mt-6 flex flex-wrap gap-3">
                  {booking.status === "PENDING" && (
                    <>
                      <button
                        disabled={busyId === booking.id}
                        onClick={() => updateStatus(booking.id, "CONFIRMED")}
                        className="rounded-full bg-[#C8E283] px-5 py-2 font-bold disabled:opacity-50"
                      >
                        Confirm
                      </button>
                      <button
                        disabled={busyId === booking.id}
                        onClick={() => updateStatus(booking.id, "REJECTED")}
                        className="rounded-full bg-[#FAD4E8] px-5 py-2 font-bold disabled:opacity-50"
                      >
                        Decline
                      </button>
                    </>
                  )}

                  {booking.status === "CONFIRMED" && (
                    <>
                      <button
                        disabled={busyId === booking.id}
                        onClick={() => updateStatus(booking.id, "COMPLETED")}
                        className="rounded-full bg-[#C8E283] px-5 py-2 font-bold disabled:opacity-50"
                      >
                        Mark Completed
                      </button>

                      {(!booking.cancellationRequestStatus ||
                        booking.cancellationRequestStatus === "NONE" ||
                        booking.cancellationRequestStatus === "REJECTED") && (
                        <button
                          disabled={busyId === booking.id}
                          onClick={() => requestCancellation(booking.id)}
                          className="rounded-full bg-[#FAD4E8] px-5 py-2 font-bold disabled:opacity-50"
                        >
                          Request Cancellation
                        </button>
                      )}
                    </>
                  )}

                  {busyId === booking.id && (
                    <span className="self-center text-sm text-[#6B5148]">
                      Updating...
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
