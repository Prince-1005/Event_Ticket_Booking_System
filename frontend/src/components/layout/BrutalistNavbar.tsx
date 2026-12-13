import React, { useState } from "react";
import { Link, NavLink, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Menu, Moon, Shield, Sun, Terminal, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { BrutalistButton, BrutalistIconButton } from "../primitives/BrutalistButton";

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const { isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/events" replace />;
  }

  return <>{children}</>;
}

export function BrutalistNavbar() {
  const { user, token, isAuthenticated, isAdmin, logout, theme, toggleTheme, demoMode, setDemoMode } =
    useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  function handleToggleDemoMode() {
    const next = !demoMode;
    setDemoMode(next);
    setDrawerOpen(false);
    if (!next) {
      // Navigate to home BEFORE clearing auth so ProtectedRoute cannot intercept with /login
      navigate("/", { replace: true });
      if (token?.startsWith("demo-jwt-")) {
        queueMicrotask(() => logout());
      }
    }
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center min-h-[40px] px-3 border-2 font-mono-tech text-xs font-extrabold uppercase tracking-wider transition-transform duration-150 ${
      isActive
        ? "border-[var(--border-ink)] bg-[var(--accent-signal)] text-[var(--accent-signal-ink)] shadow-[3px_3px_0_var(--border-ink)]"
        : "border-transparent hover:border-[var(--border-ink)] hover:bg-[var(--bg-surface-alt)]"
    }`;

  return (
    <>
      <a
        href="#main-content"
        className="visually-hidden focus:fixed focus:top-3 focus:left-3 focus:z-[100] brutal-btn bg-[var(--accent-signal)] text-[var(--accent-signal-ink)]"
      >
        SKIP TO MAIN CONTENT
      </a>

      <header className="sticky top-0 z-40 border-b-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Terminal Mark */}
          <Link to="/" className="flex items-center gap-3 shrink-0 group">
            <div className="w-10 h-10 border-2 border-[var(--border-ink)] bg-[var(--ink)] text-[var(--bg-primary)] flex items-center justify-center font-display text-2xl leading-none group-hover:bg-[var(--accent-signal)] group-hover:text-[var(--accent-signal-ink)] transition-colors">
              T00
            </div>
            <div className="hidden sm:block leading-tight">
              <div className="font-display text-2xl tracking-wider leading-none">TICKET//00</div>
              <div className="font-mono-tech text-xs text-[var(--ink-muted)] font-bold">
                EVENT TERMINAL
              </div>
            </div>
          </Link>

          {/* Primary Desktop Navigation */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1.5">
            <NavLink to="/" end className={navLinkClass}>
              INDEX
            </NavLink>
            <NavLink to="/events" className={navLinkClass}>
              EVENTS
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              MY BOOKINGS
            </NavLink>
            {isAdmin ? (
              <NavLink to="/admin" className={navLinkClass}>
                <Shield className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                CONTROL CENTER
              </NavLink>
            ) : null}
          </nav>

          {/* Utility & Auth Cluster */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleDemoMode}
              title="Toggle between FastAPI Live Backend and local Demo Sandbox"
              aria-pressed={demoMode}
              className={`min-h-[38px] px-2.5 border-2 border-[var(--border-ink)] font-mono-tech text-xs font-bold uppercase cursor-pointer inline-flex items-center gap-1.5 ${
                demoMode
                  ? "bg-[var(--status-warning)] text-[var(--status-warning-ink)]"
                  : "bg-[var(--bg-primary)] text-[var(--ink)]"
              }`}
            >
              <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{demoMode ? "DEMO" : "LIVE API"}</span>
            </button>

            <BrutalistIconButton
              label={`Switch theme to ${theme === "paper" ? "dark void" : "light paper"}`}
              onClick={toggleTheme}
              variant="secondary"
              className="min-h-[38px] min-w-[38px]"
            >
              {theme === "paper" ? (
                <Moon className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4" aria-hidden="true" />
              )}
            </BrutalistIconButton>

            {isAuthenticated && user ? (
              <div className="flex items-center gap-2 pl-2 border-l-2 border-[var(--border-ink)]">
                <div className="text-right font-mono-tech text-xs leading-tight">
                  <div className="font-extrabold uppercase truncate max-w-[120px]">{user.name}</div>
                  <div className="text-[var(--accent-signal)] font-bold uppercase">{user.role}</div>
                </div>
                <BrutalistButton variant="secondary" size="sm" onClick={logout}>
                  LOGOUT
                </BrutalistButton>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="brutal-btn bg-[var(--bg-surface)] text-[var(--ink)] min-h-[38px] px-3 text-xs">
                  LOGIN
                </Link>
                <Link
                  to="/register"
                  className="brutal-btn bg-[var(--accent-signal)] text-[var(--accent-signal-ink)] min-h-[38px] px-3 text-xs"
                >
                  PASS
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Utility + Menu Toggle */}
          <div className="flex md:hidden items-center gap-2">
            <BrutalistIconButton
              label={`Switch theme to ${theme === "paper" ? "dark void" : "light paper"}`}
              onClick={toggleTheme}
              variant="secondary"
              className="min-h-[40px] min-w-[40px]"
            >
              {theme === "paper" ? (
                <Moon className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4" aria-hidden="true" />
              )}
            </BrutalistIconButton>

            <BrutalistIconButton
              label={drawerOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((prev) => !prev)}
            >
              {drawerOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </BrutalistIconButton>
          </div>
        </div>

        {/* Mobile Drawer */}
        {drawerOpen ? (
          <div className="md:hidden border-t-[3px] border-[var(--border-ink)] bg-[var(--bg-primary)] p-4 space-y-4">
            <nav aria-label="Mobile" className="flex flex-col gap-2">
              <NavLink to="/" end onClick={() => setDrawerOpen(false)} className={navLinkClass}>
                01 // HOME INDEX
              </NavLink>
              <NavLink to="/events" onClick={() => setDrawerOpen(false)} className={navLinkClass}>
                02 // EVENT DISCOVERY
              </NavLink>
              <NavLink to="/bookings" onClick={() => setDrawerOpen(false)} className={navLinkClass}>
                03 // MY BOOKINGS
              </NavLink>
              {isAdmin ? (
                <NavLink to="/admin" onClick={() => setDrawerOpen(false)} className={navLinkClass}>
                  04 // ADMIN CONTROL CENTER
                </NavLink>
              ) : null}
            </nav>

            <div className="border-t-2 border-[var(--border-ink)] pt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleToggleDemoMode}
                className="brutal-btn bg-[var(--status-warning)] text-[var(--status-warning-ink)] w-full text-xs"
              >
                MODE: {demoMode ? "DEMO SANDBOX (SWITCH TO LIVE)" : "LIVE API (SWITCH TO DEMO)"}
              </button>

              {isAuthenticated && user ? (
                <div className="flex items-center justify-between pt-1">
                  <div className="font-mono-tech text-xs">
                    <strong>{user.name}</strong> ({user.role.toUpperCase()})
                  </div>
                  <BrutalistButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      logout();
                      setDrawerOpen(false);
                    }}
                  >
                    LOGOUT
                  </BrutalistButton>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setDrawerOpen(false)}
                    className="brutal-btn bg-[var(--bg-surface)] text-[var(--ink)] text-xs"
                  >
                    LOGIN
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setDrawerOpen(false)}
                    className="brutal-btn bg-[var(--accent-signal)] text-[var(--accent-signal-ink)] text-xs"
                  >
                    CREATE PASS
                  </Link>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </header>
    </>
  );
}

export function BrutalistFooter() {
  return (
    <footer className="border-t-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 md:grid-cols-3 gap-6 font-mono-tech text-xs">
        <div className="space-y-1.5">
          <div className="font-display text-3xl leading-none">TICKET//00</div>
          <p className="text-[var(--ink-muted)]">
            FUNCTIONAL BRUTALIST EVENT BOOKING TERMINAL &bull; ATOMIC SEAT LOCKING
          </p>
        </div>

        <div className="space-y-1">
          <div className="font-extrabold uppercase">NAVIGATION</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Link to="/" className="hover:text-[var(--accent-signal)] underline">
              INDEX
            </Link>
            <Link to="/events" className="hover:text-[var(--accent-signal)] underline">
              EVENTS
            </Link>
            <Link to="/bookings" className="hover:text-[var(--accent-signal)] underline">
              MY BOOKINGS
            </Link>
            <Link to="/admin" className="hover:text-[var(--accent-signal)] underline">
              ADMIN
            </Link>
          </div>
        </div>

        <div className="md:text-right space-y-1 text-[var(--ink-muted)]">
          <div>STACK: REACT 19 &bull; TAILWIND &bull; FASTAPI &bull; POSTGRES</div>
          <div>SPEC COMPLIANCE: BR-1 TO BR-10 VERIFIED</div>
        </div>
      </div>
    </footer>
  );
}
