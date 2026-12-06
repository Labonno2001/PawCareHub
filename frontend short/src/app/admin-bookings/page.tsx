
"use client";

import { useCallback, useEffect, useState } from "react";

const API_URL = "http://localhost:3001";

interface Booking {
  id: number;
  status: string;
  bookingDate: string;
  bookingTime: string;
  cancellationRequestStatus: string;
  cancellationReason?: string | null;
  cancellationAdminNote?: string | null;
  refundStatus: string;
  refundReason?: string | null;
  refundAdminNote?: string | null;
  refundTransactionReference?: string | null;
  pet?: { name: string };
  owner?: { fullName: string; email: string };
  provider?: { fullName: string; email: string };
  service?: { name: string; price: number };
}

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadBookings = useCallback(async () => {
    try {
      setError("");

      const response = await fetch(`${API_URL}/bookings/admin/all`, {
        credentials: "include",
        cache: "no-store",
      });

      if (response.status === 401 || response.status === 403) {
        window.location.href = "/login?redirect=%2Fadmin-bookings";
        return;
      }

      if (!response.ok) {
        throw new Error("Unable to load bookings. Check your admin access.");
      }

      setBookings(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function sendAction(
    id: number,
    endpoint: string,
    body: Record<string, string>,
    successMessage: string,
  ) {
    setBusyId(id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${API_URL}/bookings/${id}/${endpoint}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.message || "The action could not be completed.");
      }

      setNotice(successMessage);
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The action failed.");
    } finally {
      setBusyId(null);
    }
  }

  function reviewCancellation(id: number, decision: "APPROVE" | "REJECT") {
    const note = window.prompt(
      `Optional admin note for ${decision.toLowerCase()}ing this cancellation:`,
    );

    if (note === null) return;

    void sendAction(
      id,
      "cancellation-review",
      { decision, note: note.trim() },
      `Cancellation request ${decision.toLowerCase()}d.`,
    );
  }

  function reviewRefund(id: number, decision: "APPROVE" | "REJECT") {
    const note = window.prompt(
      `Optional admin note for ${decision.toLowerCase()}ing this refund:`,
    );

    if (note === null) return;

    void sendAction(
      id,
      "refund-review",
      { decision, note: note.trim() },
      `Refund request ${decision.toLowerCase()}d.`,
    );
  }

  function processRefund(id: number) {
    const reference = window.prompt(
      "Enter the actual payment gateway/bank transaction reference after sending the refund:",
    );

    if (reference === null) return;

    if (!reference.trim()) {
      setError("A transaction reference is required.");
      return;
    }

    void sendAction(
      id,
      "refund-process",
      { transactionReference: reference.trim() },
      "Refund marked as processed.",
    );
  }

  function statusLabel(value?: string) {
    return (value || "NONE").replaceAll("_", " ");
  }

  function statusStyle(status: string) {
    if (status === "APPROVED" || status === "PROCESSED" || status === "CONFIRMED") {
      return "bg-[#C8E283]";
    }
    if (status === "REJECTED" || status === "CANCELLED") {
      return "bg-[#FAD4E8]";
    }
    if (status === "REQUESTED" || status === "PENDING") {
      return "bg-[#FFBE6B]";
    }
    return "bg-[#E6D7FF]";
  }

  return (
    <main className="min-h-screen bg-[#FBFBE8] text-[#240702]">
      <header className="flex justify-between bg-[#240702] px-6 py-5 text-white">
        <a href="/" className="text-2xl font-black">
          PawCare<span className="text-[#F26419]">Hub.</span>
        </a>
        <a href="/admin-dashboard" className="font-bold">
          Dashboard
        </a>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-12">
        <h1 className="text-4xl font-black">Booking Management 📋</h1>
        <p className="mt-3 text-[#6B5148]">
          Review appointments, veterinarian cancellation requests, and owner refund requests.
        </p>

        {error && (
          <p className="mt-6 rounded-xl bg-[#FAD4E8] p-4 font-semibold text-[#7A173D]">
            {error}
          </p>
        )}

        {notice && (
          <p className="mt-6 rounded-xl bg-[#C8E283] p-4 font-semibold">
            {notice}
          </p>
        )}

        {loading ? (
          <p className="mt-8 font-semibold">Loading bookings...</p>
        ) : bookings.length === 0 ? (
          <p className="mt-8 rounded-2xl bg-white p-8 text-[#6B5148]">
            No bookings found.
          </p>
        ) : (
          <div className="mt-8 space-y-6">
            {bookings.map((booking) => (
              <article
                key={booking.id}
                className="rounded-3xl bg-white p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-2xl font-black">
                    {booking.pet?.name || "Pet"} — Booking #{booking.id}
                  </h2>
                  <span
                    className={`rounded-full px-4 py-2 text-sm font-bold ${statusStyle(booking.status)}`}
                  >
                    {statusLabel(booking.status)}
                  </span>
                </div>

                <div className="mt-4 grid gap-2 text-[#6B5148] sm:grid-cols-2">
                  <p><strong>Owner:</strong> {booking.owner?.fullName || "—"}</p>
                  <p><strong>Owner email:</strong> {booking.owner?.email || "—"}</p>
                  <p><strong>Provider:</strong> {booking.provider?.fullName || "—"}</p>
                  <p><strong>Service:</strong> {booking.service?.name || "—"}</p>
                  <p><strong>Date:</strong> {booking.bookingDate}</p>
                  <p><strong>Time:</strong> {booking.bookingTime}</p>
                  {booking.service && (
                    <p><strong>Listed service price:</strong> ৳{booking.service.price}</p>
                  )}
                </div>

                <div className="mt-6 rounded-2xl bg-[#FBFBE8] p-5">
                  <h3 className="text-lg font-black">Cancellation request</h3>
                  <p className="mt-2">
                    Status: <strong>{statusLabel(booking.cancellationRequestStatus)}</strong>
                  </p>
                  {booking.cancellationReason && (
                    <p className="mt-2 text-sm text-[#6B5148]">
                      Reason: {booking.cancellationReason}
                    </p>
                  )}
                  {booking.cancellationAdminNote && (
                    <p className="mt-1 text-sm text-[#6B5148]">
                      Admin note: {booking.cancellationAdminNote}
                    </p>
                  )}

                  {booking.cancellationRequestStatus === "REQUESTED" && (
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        disabled={busyId === booking.id}
                        onClick={() => reviewCancellation(booking.id, "APPROVE")}
                        className="rounded-full bg-[#C8E283] px-5 py-2 font-bold disabled:opacity-50"
                      >
                        Approve cancellation
                      </button>
                      <button
                        disabled={busyId === booking.id}
                        onClick={() => reviewCancellation(booking.id, "REJECT")}
                        className="rounded-full bg-[#FAD4E8] px-5 py-2 font-bold disabled:opacity-50"
                      >
                        Reject cancellation
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 rounded-2xl bg-[#FBFBE8] p-5">
                  <h3 className="text-lg font-black">Refund request</h3>
                  <p className="mt-2">
                    Status: <strong>{statusLabel(booking.refundStatus)}</strong>
                  </p>
                  {booking.refundReason && (
                    <p className="mt-2 text-sm text-[#6B5148]">
                      Reason: {booking.refundReason}
                    </p>
                  )}
                  {booking.refundAdminNote && (
                    <p className="mt-1 text-sm text-[#6B5148]">
                      Admin note: {booking.refundAdminNote}
                    </p>
                  )}
                  {booking.refundTransactionReference && (
                    <p className="mt-1 text-sm text-[#6B5148]">
                      Transaction reference: {booking.refundTransactionReference}
                    </p>
                  )}

                  {booking.refundStatus === "REQUESTED" && (
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        disabled={busyId === booking.id}
                        onClick={() => reviewRefund(booking.id, "APPROVE")}
                        className="rounded-full bg-[#C8E283] px-5 py-2 font-bold disabled:opacity-50"
                      >
                        Approve refund
                      </button>
                      <button
                        disabled={busyId === booking.id}
                        onClick={() => reviewRefund(booking.id, "REJECT")}
                        className="rounded-full bg-[#FAD4E8] px-5 py-2 font-bold disabled:opacity-50"
                      >
                        Reject refund
                      </button>
                    </div>
                  )}

                  {booking.refundStatus === "APPROVED" && (
                    <div className="mt-4">
                      <p className="text-sm font-semibold text-[#6B5148]">
                        Approved, but not yet marked as paid. Only process this after the actual refund has been sent.
                      </p>
                      <button
                        disabled={busyId === booking.id}
                        onClick={() => processRefund(booking.id)}
                        className="mt-3 rounded-full bg-[#240702] px-5 py-2 font-bold text-white disabled:opacity-50"
                      >
                        Record completed refund
                      </button>
                    </div>
                  )}
                </div>

                {busyId === booking.id && (
                  <p className="mt-4 text-sm font-semibold text-[#6B5148]">
                    Saving changes...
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
