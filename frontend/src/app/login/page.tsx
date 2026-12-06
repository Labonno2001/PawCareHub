
"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { usePawCare } from "@/context/PawCareContext";

export default function LoginPage() {
  const router = useRouter();
  const { login } = usePawCare();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const user = await login(email.trim(), password);

      const dashboardRoutes: Record<string, string> = {
        owner: "/dashboard",
        vet: "/vet-dashboard",
        provider: "/provider-dashboard",
        admin: "/admin-dashboard",
      };

      const dashboard = dashboardRoutes[user.role];

      if (!dashboard) {
        throw new Error("Your account has an unrecognized role.");
      }

      const params = new URLSearchParams(window.location.search);
      const requestedDestination = params.get("redirect");

      const isSafeLocalPath =
        !!requestedDestination &&
        requestedDestination.startsWith("/") &&
        !requestedDestination.startsWith("//") &&
        !requestedDestination.includes("\\");

      // Only pet owners can proceed to the booking flow.
      const destination =
        user.role === "owner" && isSafeLocalPath
          ? requestedDestination
          : dashboard;

      router.replace(destination);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the server.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FBFBE8] px-6 py-12">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl">
        <a href="/" className="text-2xl font-black text-[#240702]">
          PawCare<span className="text-[#F26419]">Hub.</span>
        </a>

        <h1 className="mt-8 text-3xl font-black text-[#240702]">
          Welcome Back!
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Sign in to continue caring for your pet.
        </p>

        <form onSubmit={handleLogin} className="mt-8 space-y-5">
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-bold">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#F26419]"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-bold">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#F26419]"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm text-red-600"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#F26419] py-3 font-bold text-white hover:bg-[#d94e0b] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-600">
          Don't have an account?{" "}
          <a href="/register" className="font-bold text-[#F26419]">
            Sign up
          </a>
        </p>

        <a href="/" className="mt-6 block text-center text-sm text-gray-500">
          ← Back to Home
        </a>
      </div>
    </main>
  );
}
