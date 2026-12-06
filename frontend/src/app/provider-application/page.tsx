
"use client";

import { useState } from "react";
import Link from "next/link";
import { usePawCare } from "@/context/PawCareContext";

const API_URL = "http://localhost:3001";

const categories = [
  { value: "VETERINARY", label: "Veterinary Care" },
  { value: "GROOMING", label: "Pet Grooming" },
  { value: "BOARDING", label: "Pet Boarding" },
  { value: "WELLNESS", label: "Pet Wellness" },
];

export default function ProviderApplicationPage() {
  const { state, authLoading, updateUser } = usePawCare();
  const currentUser = state.currentUser;

  const [businessName, setBusinessName] = useState("");
  const [serviceCategory, setServiceCategory] = useState("GROOMING");
  const [businessAddress, setBusinessAddress] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!currentUser) {
      setError("Please log in before submitting an application.");
      return;
    }

    if (currentUser.role !== "owner") {
      setError("Only pet owner accounts can apply to become providers.");
      return;
    }

    if (
      currentUser.providerApplicationStatus === "PENDING" ||
      currentUser.providerApplicationStatus === "APPROVED"
    ) {
      setError("You already have a pending or approved application.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/users/provider-application`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          businessName: businessName.trim(),
          serviceCategory,
          businessAddress: businessAddress.trim(),
          businessDescription: businessDescription.trim(),
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          typeof data?.message === "string"
            ? data.message
            : "Unable to submit your application. Please try again."
        );
      }

      updateUser({
        id: currentUser.id,
        providerApplicationStatus: "PENDING",
      });

      setSuccess(
        "Your provider application has been submitted successfully. It is now awaiting admin review."
      );

      setBusinessName("");
      setBusinessAddress("");
      setBusinessDescription("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FBFBE8]">
        <p className="font-bold text-[#240702]">
          Loading your account...
        </p>
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FBFBE8] px-6">
        <section className="max-w-lg rounded-3xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-3xl font-black text-[#240702]">
            Login Required
          </h1>
          <p className="mt-3 text-[#6B5148]">
            Please log in to your pet owner account before applying to become a provider.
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

  if (currentUser.role !== "owner") {
    return (
      <main className="min-h-screen bg-[#FBFBE8] px-6 py-16">
        <section className="mx-auto max-w-xl rounded-3xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-3xl font-black text-[#240702]">
            Provider Application
          </h1>
          <p className="mt-4 text-[#6B5148]">
            This application is available to pet owner accounts only.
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

  const applicationStatus =
    currentUser.providerApplicationStatus ?? "NOT_APPLIED";

  return (
    <main className="min-h-screen bg-[#FBFBE8] text-[#240702]">
      <header className="flex flex-wrap items-center justify-between gap-4 bg-[#240702] px-6 py-5 text-white">
        <Link href="/" className="text-2xl font-black">
          PawCare<span className="text-[#F26419]">Hub.</span>
        </Link>

        <Link href="/dashboard" className="font-bold hover:text-[#FFA364]">
          Dashboard
        </Link>
      </header>

      <section className="mx-auto max-w-3xl px-6 py-12">
        <div className="mb-8">
          <p className="font-bold uppercase tracking-widest text-[#F26419]">
            Partner with PawCareHub
          </p>

          <h1 className="mt-2 text-4xl font-black">
            Become a Service Provider
          </h1>

          <p className="mt-3 text-[#6B5148]">
            Tell us about your business. Our admin team will review your application before provider access is granted.
          </p>
        </div>

        {applicationStatus === "PENDING" && (
          <div className="mb-8 rounded-3xl border border-[#FFA364] bg-[#FFF1E6] p-6">
            <h2 className="text-xl font-black">
              Application Under Review
            </h2>
            <p className="mt-2 text-[#6B5148]">
              Your application has been submitted and is awaiting admin approval. You cannot publish services until it is approved.
            </p>
          </div>
        )}

        {applicationStatus === "APPROVED" && (
          <div className="mb-8 rounded-3xl bg-[#EAF4D5] p-6">
            <h2 className="text-xl font-black">
              Application Approved!
            </h2>
            <p className="mt-2 text-[#6B5148]">
              Your provider account is approved. You can now manage your services.
            </p>
            <Link
              href="/provider-services"
              className="mt-5 inline-block rounded-full bg-[#240702] px-6 py-3 font-bold text-white"
            >
              Manage Services
            </Link>
          </div>
        )}

        {applicationStatus === "REJECTED" && (
          <div className="mb-8 rounded-3xl bg-[#FAD4E8] p-6">
            <h2 className="text-xl font-black">
              Previous Application Rejected
            </h2>
            <p className="mt-2 text-[#6B5148]">
              You may submit a new application with updated business information.
            </p>
          </div>
        )}

        {(applicationStatus === "NOT_APPLIED" ||
          applicationStatus === "REJECTED") && (
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-3xl bg-white p-6 shadow-sm sm:p-9"
          >
            <div>
              <label
                htmlFor="businessName"
                className="mb-2 block font-bold"
              >
                Business Name
              </label>
              <input
                id="businessName"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Enter your business name"
                className="w-full rounded-xl border border-[#E8DCD5] px-4 py-3 outline-none focus:border-[#F26419]"
              />
            </div>

            <div>
              <label
                htmlFor="serviceCategory"
                className="mb-2 block font-bold"
              >
                Service Category
              </label>
              <select
                id="serviceCategory"
                required
                value={serviceCategory}
                onChange={(e) => setServiceCategory(e.target.value)}
                className="w-full rounded-xl border border-[#E8DCD5] bg-white px-4 py-3 outline-none focus:border-[#F26419]"
              >
                {categories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="businessAddress"
                className="mb-2 block font-bold"
              >
                Business Address
              </label>
              <textarea
                id="businessAddress"
                required
                minLength={5}
                maxLength={250}
                rows={3}
                value={businessAddress}
                onChange={(e) => setBusinessAddress(e.target.value)}
                placeholder="Enter your complete business address"
                className="w-full rounded-xl border border-[#E8DCD5] px-4 py-3 outline-none focus:border-[#F26419]"
              />
            </div>

            <div>
              <label
                htmlFor="businessDescription"
                className="mb-2 block font-bold"
              >
                Business Description
              </label>
              <textarea
                id="businessDescription"
                required
                minLength={10}
                maxLength={1000}
                rows={5}
                value={businessDescription}
                onChange={(e) => setBusinessDescription(e.target.value)}
                placeholder="Describe your experience, services, and what makes your business special."
                className="w-full rounded-xl border border-[#E8DCD5] px-4 py-3 outline-none focus:border-[#F26419]"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FAD4E8] p-4 text-sm font-semibold text-[#7A173E]"
              >
                {error}
              </div>
            )}

            {success && (
              <div
                role="status"
                className="rounded-xl bg-[#EAF4D5] p-4 text-sm font-semibold text-[#31520C]"
              >
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#F26419] px-6 py-4 font-black text-white transition hover:bg-[#D94F0C] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Provider Application"}
            </button>

            <p className="text-center text-sm text-[#6B5148]">
              Your application will be reviewed by an administrator.
            </p>
          </form>
        )}
      </section>
    </main>
  );
}
