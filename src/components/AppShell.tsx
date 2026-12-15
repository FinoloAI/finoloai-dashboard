"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError, type User } from "@/lib/api";
import { Disclaimer, Logo } from "./Logo";

type Ctx = { user: User; setUser: (u: User) => void };
const UserContext = createContext<Ctx | null>(null);

export function useUser(): Ctx {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser must be used inside AppShell");
  return ctx;
}

const NAV = [
  { href: "/dashboard", label: "Portfolio" },
  { href: "/screener", label: "Screener" },
  { href: "/lab", label: "Strategy Lab" },
  { href: "/methodology", label: "Methodology" },
  { href: "/settings", label: "Settings" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    api
      .get<User>("/auth/me")
      .then(setUser)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.replace("/login");
      });
  }, [router]);

  async function logout() {
    await api.post("/auth/logout").catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  if (!user) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted" aria-busy="true">
        Loading your workspace…
      </div>
    );
  }

  return (
    <UserContext.Provider value={{ user, setUser }}>
      <header className="sticky top-0 z-10 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-6">
            <Logo href="/dashboard" />
            <nav className="flex gap-1 overflow-x-auto">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                    pathname.startsWith(n.href) ? "bg-surface-2 text-text" : "text-muted hover:text-text"
                  }`}
                >
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted sm:inline">{user.full_name || user.email}</span>
            <button onClick={logout} className="btn-secondary px-3 py-1.5">
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
          <Disclaimer />
        </div>
      </footer>
    </UserContext.Provider>
  );
}
