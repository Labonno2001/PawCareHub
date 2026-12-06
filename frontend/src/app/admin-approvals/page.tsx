
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePawCare } from "@/context/PawCareContext";

const API_URL = "http://localhost:3001";

type ProviderApplication = {
  id: number;
  businessName: string;
  serviceCategory: string;
  businessAddress: string;
  businessDescription: string;
  status: string;
  createdAt: string;
  applicant: {
    id: number;
    fullName: string;
    email: string;
    phone: string;
  } | null;
};

export default function AdminApprovalsPage() {
  const { state, authLoading } = usePawCare();
  const currentUser = state.currentUser;

  const [applications, setApplications] = useState<ProviderApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");

  const isAdmin = currentUser?.role === "admin";

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/users/admin/provider-applications`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        },
      );

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new Error("Your admin session is not authorized. Please log in again.");
        }
        throw new Error("Could not load provider applications.");
      }

      const data = await response.json();
      setApplications(data.applications ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && isAdmin) {
      loadApplications();
    }
  }, [authLoading, isAdmin, loadApplications]);

  async function reviewApplication(
    applicationId: number,
    decision: "approve" | "reject",
  ) {
    const confirmed = window.confirm(
      decision === "approve"
        ? "Approve this provider application? The applicant will become a service provider."
        : "Reject this provider application?",
    );

    if (!confirmed) return;

    setActionId(applicationId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API_URL}/users/admin/provider-applications/${applicationId}/${decision}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || `Could not ${decision} this application.`,
        );
      }

      setNotice(
        decision === "approve"
          ? "Application approved. The applicant is now a service provider."
          : "Application rejected successfully.",
      );

      await loadApplications();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "The action failed.",
      );
    } finally {
      setActionId(null);
    }
  }

  if (authLoading) {
    return (
      <main className="min-h-screen bg-[#FBFBE8] p-10 text-center text-[#240702]">
        Checking your admin session...
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="min-h-screen bg-[#FBFBE8] p-10 text-center text-[#240702]">
        <h1 className="text-2xl font-black">Login required</h1>
        <p className="mt-3">Please log in to access admin approvals.</p>
        <Link
          href="/login"
          className="mt-5 inline-block rounded-full bg-[#F26419] px-6 py-3 font-bold text-white"
        >
          Go to login
        </Link>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="min-h-screen bg-[#FBFBE8] p-10 text-center text-[#240702]">
        <h1 className="text-2xl font-black">Access denied</h1>
        <p className="mt-3">Only administrators can review provider applications.</p>
        <Link href="/" className="mt-5 inline-block font-bold text-[#F26419]">
          Return home
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FBFBE8] text-[#240702]">
      <header className="flex flex-wrap items-center justify-between gap-4 bg-[#240702] px-6 py-5 text-white">
        <Link href="/" className="text-2xl font-black">
          PawCare<span className="text-[#F26419]">Hub.</span>
        </Link>
        <Link href="/admin-dashboard" className="font-bold hover:text-[#FFA364]">
          Admin Dashboard
        </Link>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-bold uppercase tracking-widest text-[#F26419]">
              Administration
            </p>
            <h1 className="mt-2 text-3xl font-black sm:text-4xl">
              Provider Applications
            </h1>
            <p className="mt-3 text-[#6B5148]">
              Review applications before granting service provider access.
            </p>
          </div>

          <button
            onClick={loadApplications}
            disabled={loading}
            className="rounded-full border-2 border-[#240702] px-5 py-3 font-bold disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div className="mt-8 flex items-center gap-3 rounded-2xl bg-[#E6D7FF] p-5">
          <span className="text-3xl font-black">{applications.length}</span>
          <span className="font-bold">Pending applications</span>
        </div>

        {notice && (
          <div className="mt-6 rounded-2xl bg-[#C8E283] p-4 font-bold">
            {notice}
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-2xl bg-[#FAD4E8] p-4 text-[#6B172D]">
            <p className="font-bold">{error}</p>
            <button
              onClick={loadApplications}
              className="mt-2 font-bold underline"
            >
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <p className="py-12 text-center font-bold">Loading applications...</p>
        ) : applications.length === 0 && !error ? (
          <div className="mt-8 rounded-3xl bg-white p-10 text-center shadow-sm">
            <h2 className="text-2xl font-black">No pending applications</h2>
            <p className="mt-3 text-[#6B5148]">
              New provider applications will appear here when submitted.
            </p>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {applications.map((application) => (
              <article
                key={application.id}
                className="rounded-3xl border border-[#E8DFD4] bg-white p-6 shadow-sm sm:p-8"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="rounded-full bg-[#FFA364] px-4 py-2 text-xs font-black uppercase">
                      {application.status}
                    </span>
                    <h2 className="mt-4 text-2xl font-black">
                      {application.businessName}
                    </h2>
                    <p className="mt-1 font-bold text-[#F26419]">
                      {application.serviceCategory}
                    </p>
                  </div>

                  <span className="text-sm text-[#6B5148]">
                    Application #{application.id}
                  </span>
                </div>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div>
                    <p className="text-sm font-bold text-[#6B5148]">
                      Applicant
                    </p>
                    <p className="mt-1 font-black">
                      {application.applicant?.fullName ?? "Unavailable"}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm font-bold text-[#6B5148]">
                      Email
                    </p>
                    <p className="mt-1 break-all">
                      {application.applicant?.email ?? "Unavailable"}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm font-bold text-[#6B5148]">
                      Phone
                    </p>
                    <p className="mt-1">
                      {application.applicant?.phone ?? "Unavailable"}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm font-bold text-[#6B5148]">
                      Business address
                    </p>
                    <p className="mt-1">{application.businessAddress}</p>
                  </div>
                </div>

                <div className="mt-6">
                  <p className="text-sm font-bold text-[#6B5148]">
                    Business description
                  </p>
                  <p className="mt-2 leading-relaxed">
                    {application.businessDescription}
                  </p>
                </div>

                <p className="mt-5 text-xs text-[#6B5148]">
                  Submitted: {new Date(application.createdAt).toLocaleString()}
                </p>

                <div className="mt-7 flex flex-wrap gap-3">
                  <button
                    onClick={() => reviewApplication(application.id, "approve")}
                    disabled={actionId !== null}
                    className="rounded-full bg-[#240702] px-6 py-3 font-bold text-white hover:bg-[#310E68] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {actionId === application.id ? "Processing..." : "Approve"}
                  </button>

                  <button
                    onClick={() => reviewApplication(application.id, "reject")}
                    disabled={actionId !== null}
                    className="rounded-full border-2 border-[#F26419] px-6 py-3 font-bold text-[#F26419] hover:bg-[#FAD4E8] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
