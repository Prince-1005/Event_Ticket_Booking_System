import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { presentApiError } from "../api/errors";
import { PageTransition, useDocumentTitle } from "../components/motion/MotionPrimitives";
import { BrutalistButton } from "../components/primitives/BrutalistButton";
import { BrutalistInput } from "../components/primitives/BrutalistInputs";
import { ErrorState } from "../components/primitives/FeedbackStates";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { isPasswordStrong, passwordPolicyStatus } from "../utils/format";

export function LoginPage() {
  useDocumentTitle("ACCESS TERMINAL");
  const navigate = useNavigate();
  const location = useLocation();
  const { login, demoMode, setDemoMode } = useAuth();
  const { notify } = useToast();

  const redirectTo = (location.state as { from?: string } | null)?.from || "/events";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState<{ email?: boolean; password?: boolean }>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorInfo, setErrorInfo] = useState<{ title: string; summary: string } | null>(null);

  const emailError =
    touched.email && (!email.trim() || !email.includes("@")) ? "Enter a valid email address." : undefined;
  const passwordError = touched.password && !password ? "Password is required." : undefined;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched({ email: true, password: true });
    if (!email.trim() || !email.includes("@") || !password) return;

    setSubmitting(true);
    setErrorInfo(null);
    try {
      const user = await login(email.trim(), password);
      notify("ACCESS GRANTED", `Signed in as ${user.name} (${user.role.toUpperCase()}).`, "success");
      navigate(user.role === "admin" && redirectTo === "/events" ? "/admin" : redirectTo, {
        replace: true,
      });
    } catch (err) {
      setErrorInfo(presentApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  function fillSandboxAccount(kind: "user" | "admin") {
    setDemoMode(true);
    setErrorInfo(null);
    if (kind === "admin") {
      setEmail("prakash@google.com");
      setPassword("Admin$Password1");
    } else {
      setEmail("prashant@anthropic.com");
      setPassword("FSAfweiub$242398y");
    }
  }

  return (
    <PageTransition>
      <div id="main-content" className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-6">
        <div className="border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-[8px_8px_0_var(--border-ink)] space-y-6">
          <div className="border-b-2 border-[var(--border-ink)] pb-4 space-y-1">
            <div className="font-mono-tech text-xs font-extrabold uppercase text-[var(--accent-signal)]">
              GATE // 01 AUTHENTICATION
            </div>
            <h1 tabIndex={-1} className="font-display text-6xl sm:text-7xl uppercase leading-[0.88]">
              ACCESS
              <br />
              THE EVENTS
            </h1>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <BrutalistInput
              label="EMAIL"
              fieldNumber="01 //"
              type="email"
              autoComplete="email"
              required
              value={email}
              onBlur={() => setTouched((t) => ({ ...t, email: true }))}
              onChange={(e) => setEmail(e.target.value)}
              error={emailError}
              placeholder="prashant@anthropic.com"
            />

            <BrutalistInput
              label="PASSWORD"
              fieldNumber="02 //"
              type="password"
              autoComplete="current-password"
              enablePasswordToggle
              required
              value={password}
              onBlur={() => setTouched((t) => ({ ...t, password: true }))}
              onChange={(e) => setPassword(e.target.value)}
              error={passwordError}
              placeholder="Enter passphrase"
            />

            {errorInfo ? <ErrorState title={errorInfo.title} summary={errorInfo.summary} /> : null}

            <BrutalistButton type="submit" variant="accent" size="lg" fullWidth loading={submitting}>
              <span>ENTER PLATFORM</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </BrutalistButton>
          </form>

          {/* Sandbox & Backend Switch Box */}
          <div className="border-2 border-[var(--border-ink)] bg-[var(--bg-primary)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-xs">
              <span className="font-extrabold uppercase">
                SANDBOX CREDENTIALS ({demoMode ? "DEMO ACTIVE" : "ENABLE DEMO TO PREVIEW OFFLINE"})
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <BrutalistButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fillSandboxAccount("user")}
              >
                AUTOFILL USER (PRASHANT)
              </BrutalistButton>
              <BrutalistButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fillSandboxAccount("admin")}
              >
                AUTOFILL ADMIN (PRAKASH)
              </BrutalistButton>
            </div>
          </div>

          <div className="pt-2 border-t-2 border-[var(--border-ink)] flex flex-wrap justify-between items-center gap-2 font-mono-tech text-xs">
            <span className="text-[var(--ink-muted)]">NO TERMINAL PASS YET?</span>
            <Link to="/register" className="font-extrabold uppercase underline hover:text-[var(--accent-signal)]">
              CREATE YOUR PASS &rarr;
            </Link>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}

export function RegisterPage() {
  useDocumentTitle("CREATE PASS");
  const navigate = useNavigate();
  const { register } = useAuth();
  const { notify } = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState<{ name?: boolean; email?: boolean; password?: boolean }>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorInfo, setErrorInfo] = useState<{ title: string; summary: string } | null>(null);

  const policy = passwordPolicyStatus(password);
  const nameError = touched.name && !name.trim() ? "Full name cannot be blank." : undefined;
  const emailError =
    touched.email && (!email.trim() || !email.includes("@")) ? "Provide a valid email address." : undefined;
  const passwordError =
    touched.password && !isPasswordStrong(password)
      ? "Password must satisfy all 5 rules listed above."
      : undefined;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true });
    if (!name.trim() || !email.trim() || !email.includes("@") || !isPasswordStrong(password)) {
      return;
    }

    setSubmitting(true);
    setErrorInfo(null);
    try {
      const user = await register(name.trim(), email.trim(), password);
      notify("PASS ISSUED", `Welcome ${user.name}. Account created.`, "success");
      navigate("/events", { replace: true });
    } catch (err) {
      setErrorInfo(presentApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const ruleItems: Array<{ ok: boolean; label: string }> = [
    { ok: policy.minLength, label: "8+ CHARS" },
    { ok: policy.uppercase, label: "UPPERCASE" },
    { ok: policy.lowercase, label: "LOWERCASE" },
    { ok: policy.digit, label: "NUMBER" },
    { ok: policy.special, label: "SYMBOL" },
  ];

  return (
    <PageTransition>
      <div id="main-content" className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="border-[3px] border-[var(--border-ink)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-[8px_8px_0_var(--border-ink)] space-y-6">
          <div className="border-b-2 border-[var(--border-ink)] pb-4 space-y-1">
            <div className="font-mono-tech text-xs font-extrabold uppercase text-[var(--accent-signal)]">
              GATE // 02 NEW REGISTRATION
            </div>
            <h1 tabIndex={-1} className="font-display text-6xl sm:text-7xl uppercase leading-[0.88]">
              CREATE
              <br />
              YOUR PASS
            </h1>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <BrutalistInput
              label="FULL NAME"
              fieldNumber="01 //"
              type="text"
              autoComplete="name"
              required
              value={name}
              onBlur={() => setTouched((t) => ({ ...t, name: true }))}
              onChange={(e) => setName(e.target.value)}
              error={nameError}
              placeholder="Prashant"
            />

            <BrutalistInput
              label="EMAIL ADDRESS"
              fieldNumber="02 //"
              type="email"
              autoComplete="email"
              required
              value={email}
              onBlur={() => setTouched((t) => ({ ...t, email: true }))}
              onChange={(e) => setEmail(e.target.value)}
              error={emailError}
              placeholder="name@company.com"
            />

            <BrutalistInput
              label="PASSPHRASE"
              fieldNumber="03 //"
              type="password"
              autoComplete="new-password"
              enablePasswordToggle
              required
              value={password}
              onBlur={() => setTouched((t) => ({ ...t, password: true }))}
              onChange={(e) => setPassword(e.target.value)}
              error={passwordError}
              placeholder="Create a strong passphrase"
              hint={
                <div className="flex flex-wrap gap-1.5 py-1">
                  {ruleItems.map((r) => (
                    <span
                      key={r.label}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 border border-[var(--border-ink)] text-xs font-bold ${
                        r.ok
                          ? "bg-[var(--status-success)] text-[var(--status-success-ink)]"
                          : "bg-[var(--bg-primary)] text-[var(--ink-muted)]"
                      }`}
                    >
                      {r.ok ? <Check className="w-3 h-3" aria-hidden="true" /> : null}
                      <span>{r.label}</span>
                    </span>
                  ))}
                </div>
              }
            />

            {errorInfo ? <ErrorState title={errorInfo.title} summary={errorInfo.summary} /> : null}

            <BrutalistButton type="submit" variant="accent" size="lg" fullWidth loading={submitting}>
              <span>ISSUE PASS &amp; ENTER</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </BrutalistButton>
          </form>

          <div className="pt-2 border-t-2 border-[var(--border-ink)] flex flex-wrap justify-between items-center gap-2 font-mono-tech text-xs">
            <span className="text-[var(--ink-muted)]">ALREADY REGISTERED?</span>
            <Link to="/login" className="font-extrabold uppercase underline hover:text-[var(--accent-signal)]">
              SIGN IN &rarr;
            </Link>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
