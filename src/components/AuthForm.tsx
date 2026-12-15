"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { Logo } from "./Logo";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isSignup = mode === "signup";

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const payload: Record<string, string> = {
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
    };
    if (isSignup) {
      payload.full_name = String(form.get("full_name") ?? "").trim();
      if (payload.password !== String(form.get("confirm") ?? "")) {
        setError("Passwords do not match");
        return;
      }
    }
    setBusy(true);
    try {
      await api.post(`/auth/${mode}`, payload);
      router.replace(isSignup ? "/settings?welcome=1" : "/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Network error. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-full flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="card p-6 sm:p-8">
          <h1 className="text-xl font-semibold">{isSignup ? "Create your account" : "Welcome back"}</h1>
          <p className="mt-1 text-sm text-muted">
            {isSignup ? "Start analysing your Groww portfolio in minutes." : "Log in to see your latest analysis."}
          </p>
          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            {isSignup && (
              <div>
                <label htmlFor="full_name" className="label">
                  Full name
                </label>
                <input id="full_name" name="full_name" className="input" autoComplete="name" maxLength={120} />
              </div>
            )}
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <input id="email" name="email" type="email" required className="input" autoComplete="email" />
            </div>
            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={8}
                className="input"
                autoComplete={isSignup ? "new-password" : "current-password"}
              />
              {isSignup && <p className="mt-1 text-xs text-muted">At least 8 characters, mixing letters and numbers.</p>}
            </div>
            {isSignup && (
              <div>
                <label htmlFor="confirm" className="label">
                  Confirm password
                </label>
                <input id="confirm" name="confirm" type="password" required className="input" autoComplete="new-password" />
              </div>
            )}
            {error && (
              <p role="alert" className="rounded-lg bg-negative-soft px-3 py-2 text-sm text-negative">
                {error}
              </p>
            )}
            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy ? "Please wait…" : isSignup ? "Create account" : "Log in"}
            </button>
          </form>
        </div>
        <p className="mt-6 text-center text-sm text-muted">
          {isSignup ? "Already have an account? " : "New to Finolo? "}
          <Link href={isSignup ? "/login" : "/signup"} className="font-medium text-accent hover:underline">
            {isSignup ? "Log in" : "Create an account"}
          </Link>
        </p>
      </div>
    </div>
  );
}
