"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { useUser } from "@/components/AppShell";
import { api, ApiError, type GrowwStatus, type User } from "@/lib/api";
import { timeAgo } from "@/lib/format";

const noopSubscribe = () => () => {};
const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong");

export default function SettingsPage() {
  const welcome = useSyncExternalStore(
    noopSubscribe,
    () => new URLSearchParams(window.location.search).has("welcome"),
    () => false,
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      {welcome && (
        <p className="rounded-lg bg-accent-soft px-4 py-3 text-sm text-accent">
          Welcome to Finolo! Connect your Groww account below to get your first analysis.
        </p>
      )}
      <GrowwSection />
      <PreferencesSection />
      <SecuritySection />
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="card p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Notice({ kind, children }: { kind: "ok" | "err"; children: ReactNode }) {
  return (
    <p
      role={kind === "err" ? "alert" : "status"}
      className={`rounded-lg px-3 py-2 text-sm ${kind === "err" ? "bg-negative-soft text-negative" : "bg-accent-soft text-accent"}`}
    >
      {children}
    </p>
  );
}

function GrowwSection() {
  const router = useRouter();
  const [status, setStatus] = useState<GrowwStatus | null>(null);
  const [method, setMethod] = useState<"totp" | "api_key">("totp");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    api.get<GrowwStatus>("/groww/status").then(setStatus).catch(() => undefined);
  }, []);

  async function connect(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg(null);
    try {
      const s = await api.post<GrowwStatus>("/groww/connect", {
        method,
        api_key: String(f.get("api_key") ?? ""),
        secret: String(f.get("secret") ?? ""),
      });
      setStatus(s);
      setEditing(false);
      setMsg({ kind: "ok", text: "Groww connected and holdings imported." });
      router.push("/dashboard");
    } catch (err) {
      setMsg({ kind: "err", text: errMsg(err) });
    } finally {
      setBusy(false);
    }
  }

  async function useDemo() {
    setBusy(true);
    try {
      setStatus(await api.post<GrowwStatus>("/groww/demo"));
      router.push("/dashboard");
    } catch (err) {
      setMsg({ kind: "err", text: errMsg(err) });
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!confirm("Disconnect Groww? Your stored credentials and imported holdings will be deleted.")) return;
    await api.del("/groww/connect");
    setStatus(await api.get<GrowwStatus>("/groww/status"));
    setMsg({ kind: "ok", text: "Groww disconnected and credentials deleted." });
  }

  if (!status) return <Section title="Groww account">Loading…</Section>;

  const showForm = !status.connected || editing;

  return (
    <Section
      title="Groww account"
      description="Finolo reads your holdings (read-only) through the official Groww Trade API. It never places orders."
    >
      {status.connected && !editing && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
          <div>
            <p className="font-medium">
              {status.method === "demo" ? "Demo portfolio" : `Connected via ${status.method === "totp" ? "TOTP" : "API key"}`}
              <span
                className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                  status.status === "error" ? "bg-negative-soft text-negative" : "bg-accent-soft text-accent"
                }`}
              >
                {status.status === "error" ? "Needs attention" : "Active"}
              </span>
            </p>
            <p className="text-sm text-muted">Last synced {timeAgo(status.last_synced_at)}</p>
            {status.last_error && <p className="mt-1 text-sm text-negative">{status.last_error}</p>}
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={() => setEditing(true)}>
              {status.method === "demo" ? "Connect real account" : "Update credentials"}
            </button>
            <button className="btn-danger" onClick={disconnect}>
              Disconnect
            </button>
          </div>
        </div>
      )}

      {showForm && (
        <div className="space-y-5">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>
              Make sure you have an active <b className="text-text">Trading API subscription</b> on Groww.
            </li>
            <li>
              Open{" "}
              <a className="text-accent underline" href="https://groww.in/trade-api/api-keys" target="_blank" rel="noreferrer">
                groww.in/trade-api/api-keys
              </a>{" "}
              and log in.
            </li>
            <li>
              {method === "totp" ? (
                <>
                  Open the dropdown next to <b className="text-text">Generate API key</b>, choose{" "}
                  <b className="text-text">Generate TOTP token</b>, and copy the TOTP token and TOTP secret.
                </>
              ) : (
                <>
                  Click <b className="text-text">Generate API key</b> and copy the key and secret. Groww requires you to
                  approve this key on that page <b className="text-text">every day</b> before Finolo can sync.
                </>
              )}
            </li>
          </ol>

          <div role="radiogroup" aria-label="Connection method" className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["totp", "TOTP (recommended)", "No daily approval needed"],
                ["api_key", "API key + secret", "Requires daily approval on Groww"],
              ] as const
            ).map(([value, label, hint]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={method === value}
                onClick={() => setMethod(value)}
                className={`rounded-lg border p-3 text-left ${method === value ? "border-accent bg-accent-soft" : "border-border hover:bg-surface-2"}`}
              >
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-xs text-muted">{hint}</span>
              </button>
            ))}
          </div>

          <form onSubmit={connect} className="space-y-4" autoComplete="off">
            <div>
              <label className="label" htmlFor="api_key">
                {method === "totp" ? "TOTP token" : "API key"}
              </label>
              <input id="api_key" name="api_key" required minLength={8} className="input font-mono" spellCheck={false} />
            </div>
            <div>
              <label className="label" htmlFor="secret">
                {method === "totp" ? "TOTP secret" : "API secret"}
              </label>
              <input id="secret" name="secret" type="password" required minLength={8} className="input font-mono" spellCheck={false} />
              <p className="mt-1 text-xs text-muted">Encrypted before it is stored. You can delete it anytime by disconnecting.</p>
            </div>
            {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={busy}>
                {busy ? "Verifying with Groww…" : "Connect Groww"}
              </button>
              {editing && (
                <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
                  Cancel
                </button>
              )}
              {status.demo_available && status.method !== "demo" && (
                <button type="button" className="btn-secondary" onClick={useDemo} disabled={busy}>
                  Try with a demo portfolio
                </button>
              )}
            </div>
          </form>
        </div>
      )}
      {!showForm && msg && <div className="mt-3"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
    </Section>
  );
}

function PreferencesSection() {
  const { user, setUser } = useUser();
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg(null);
    try {
      const u = await api.patch<User>("/auth/me", {
        full_name: String(f.get("full_name") ?? ""),
        lookback_days: Number(f.get("lookback")),
      });
      setUser(u);
      setMsg({ kind: "ok", text: "Preferences saved." });
    } catch (err) {
      setMsg({ kind: "err", text: errMsg(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Profile & analysis" description="Default lookback window for your portfolio analytics.">
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="full_name">
            Full name
          </label>
          <input id="full_name" name="full_name" defaultValue={user.full_name} maxLength={120} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="lookback">
            Lookback window
          </label>
          <select id="lookback" name="lookback" defaultValue={String(user.lookback_days)} className="input">
            {[
              [90, "3 months"],
              [180, "6 months"],
              [365, "1 year"],
              [730, "2 years"],
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        {msg && (
          <div className="sm:col-span-2">
            <Notice kind={msg.kind}>{msg.text}</Notice>
          </div>
        )}
        <div className="sm:col-span-2">
          <button className="btn-primary" disabled={busy}>
            Save preferences
          </button>
        </div>
      </form>
    </Section>
  );
}

function SecuritySection() {
  const router = useRouter();
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setMsg(null);
    try {
      await api.post("/auth/change-password", {
        current_password: String(f.get("current") ?? ""),
        new_password: String(f.get("new") ?? ""),
      });
      form.reset();
      setMsg({ kind: "ok", text: "Password changed. Other devices have been signed out." });
    } catch (err) {
      setMsg({ kind: "err", text: errMsg(err) });
    }
  }

  async function logoutAll() {
    await api.post("/auth/logout-all");
    router.replace("/login");
  }

  async function deleteAccount() {
    if (!confirm("Permanently delete your Finolo account, Groww credentials and all analyses? This cannot be undone.")) return;
    await api.del("/auth/me");
    router.replace("/");
  }

  return (
    <Section title="Security">
      <form onSubmit={changePassword} className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="current">
            Current password
          </label>
          <input id="current" name="current" type="password" required className="input" autoComplete="current-password" />
        </div>
        <div>
          <label className="label" htmlFor="new">
            New password
          </label>
          <input id="new" name="new" type="password" required minLength={8} className="input" autoComplete="new-password" />
        </div>
        {msg && (
          <div className="sm:col-span-2">
            <Notice kind={msg.kind}>{msg.text}</Notice>
          </div>
        )}
        <div className="sm:col-span-2">
          <button className="btn-primary">Change password</button>
        </div>
      </form>
      <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-6">
        <button className="btn-secondary" onClick={logoutAll}>
          Sign out of all devices
        </button>
        <button className="btn-danger" onClick={deleteAccount}>
          Delete account
        </button>
      </div>
    </Section>
  );
}
