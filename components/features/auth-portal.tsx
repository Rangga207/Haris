"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { STRINGS } from "@/lib/constants/strings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { getEmergencyPhone } from "@/lib/constants/navigation";
import {
  ShieldAlert,
  Asterisk,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  MapPin,
  Clock,
} from "lucide-react";

interface AuthPortalProps {
  initialMode?: "login" | "register";
}

const WORKFLOW_STAGES = [
  {
    id: "report",
    step: "01",
    tabLabel: "Report",
    actor: "Student & Staff",
    ticketStatus: "Submitted",
    badgeTone: "bg-ivory text-ink border-borderline",
    headline: "Snap a photo & pick the room",
    detail:
      "Log lighting, AC, plumbing, or safety issues in under 30 seconds from mobile or web.",
    slaLabel: "Instant Ticket ID",
    progressPct: 25,
  },
  {
    id: "dispatch",
    step: "02",
    tabLabel: "Triage",
    actor: "Facilities Dispatcher",
    ticketStatus: "Assigned • 30m SLA",
    badgeTone: "bg-semantic-red-light text-[#7D1F19] border-semantic-red-border",
    headline: "Prioritize safety & route by trade",
    detail:
      "Critical hazards escalate automatically while duplicate detection keeps queues focused.",
    slaLabel: "Trade Matched",
    progressPct: 50,
  },
  {
    id: "repair",
    step: "03",
    tabLabel: "Fix",
    actor: "Field Technician",
    ticketStatus: "In Progress",
    badgeTone: "bg-burgundy/15 text-burgundy border-burgundy/30",
    headline: "Resolve on-site with photo proof",
    detail:
      "Technicians inspect location details, log repair notes, and upload after-fix evidence.",
    slaLabel: "Live Timeline",
    progressPct: 75,
  },
  {
    id: "verify",
    step: "04",
    tabLabel: "Verify",
    actor: "Unit Head & Reporter",
    ticketStatus: "Resolved & Rated",
    badgeTone: "bg-semantic-green-light text-[#1F4B36] border-semantic-green-border",
    headline: "Confirm completion & rate service",
    detail:
      "Reporters verify the fix or reopen within 3 days while leadership tracks campus SLA health.",
    slaLabel: "Audit Complete",
    progressPct: 100,
  },
];

export function AuthPortal({ initialMode = "login" }: AuthPortalProps) {
  const router = useRouter();
  const { error: toastError, success: toastSuccess } = useToast();

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [isExplorerPaused, setIsExplorerPaused] = useState(false);

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Registration state
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Auto-advance Workflow Explorer cleanly unless paused by hover/focus
  useEffect(() => {
    if (isExplorerPaused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = setInterval(() => {
      setActiveStageIdx((prev) => (prev + 1) % WORKFLOW_STAGES.length);
    }, 4500);

    return () => clearInterval(timer);
  }, [isExplorerPaused]);

  const activeStage = WORKFLOW_STAGES[activeStageIdx];
  const emergencyPhone = getEmergencyPhone();
  const telHref = `tel:${emergencyPhone.split("/")[0].replace(/[^+\d]/g, "")}`;

  // Clean password validation indicators
  const hasMinLen = regPassword.length >= 8;
  const hasMixedCase = /[A-Z]/.test(regPassword) && /[a-z]/.test(regPassword);
  const hasNumber = /[0-9]/.test(regPassword);
  const strengthScore = [hasMinLen, hasMixedCase, hasNumber].filter(Boolean).length;
  const passwordsMatch =
    regConfirmPassword.length > 0 && regPassword === regConfirmPassword;

  const switchMode = (nextMode: "login" | "register") => {
    setMode(nextMode);
    setErrorMessage("");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.message || STRINGS.auth.invalidCredentials);
        toastError(data.message || STRINGS.auth.invalidCredentials);
        setIsLoading(false);
        return;
      }

      toastSuccess(`Welcome back, ${data.user.name}`);

      const role = data.user.role;
      let targetPath = "/requests";
      if (role === "ADMIN") targetPath = "/inbox";
      else if (role === "TECHNICIAN") targetPath = "/jobs";
      else if (role === "UNIT_HEAD") targetPath = "/dashboard";

      router.push(targetPath);
      router.refresh();
    } catch {
      setErrorMessage("Network error. Please try again.");
      toastError("Network error. Please try again.");
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!hasMinLen || !hasMixedCase || !hasNumber) {
      const msg = "Use 8+ chars with uppercase, lowercase, and a number.";
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    if (regPassword !== regConfirmPassword) {
      const msg = "Passwords do not match.";
      setErrorMessage(msg);
      toastError(msg);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim(),
          phone: regPhone.trim() || undefined,
          password: regPassword,
          confirmPassword: regConfirmPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        const msg = data.message || "Registration failed.";
        setErrorMessage(msg);
        toastError(msg);
        setIsLoading(false);
        return;
      }

      toastSuccess(`Welcome to CampusFix, ${data.user.name}!`);
      router.push("/requests");
      router.refresh();
    } catch {
      setErrorMessage("Network error during registration.");
      toastError("Network error. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory cf-architectural-grid flex flex-col relative overflow-x-clip">
      {/* Subtle Synais Architectural Circuit Lines */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 520"
        fill="none"
        className="hidden lg:block pointer-events-none select-none absolute inset-x-0 top-16 w-full max-w-6xl mx-auto opacity-45"
      >
        <path
          d="M60 150 H350 V90 H640 V210 H980"
          stroke="#B9AD9B"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <path d="M110 360 H420 V260 H790" stroke="#B9AD9B" strokeWidth="1" />
        <circle cx="60" cy="150" r="4" fill="#B9AD9B" />
        <circle cx="350" cy="90" r="4" fill="#4A201D" />
        <circle cx="640" cy="210" r="4" fill="#B9AD9B" />
        <circle cx="420" cy="260" r="4" fill="#B9AD9B" />
      </svg>

      {/* Clean, Proportionate Top Navbar (Responsive on 390px Mobile & Desktop) */}
      <header className="relative z-10 w-full border-b border-borderline bg-paper/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-shrink-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-sm bg-espresso flex items-center justify-center text-paper shadow-sm">
              <Asterisk className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="font-serif text-xl sm:text-2xl tracking-tight text-ink leading-none">
                CampusFix.
              </span>
              <span className="hidden md:inline text-xs text-muted border-l border-borderline pl-2.5">
                {STRINGS.app.facilitiesUnit}
              </span>
            </div>
          </div>

          <a
            href={telHref}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-sm bg-semantic-red-light border border-semantic-red-border text-[#7D1F19] text-[11px] sm:text-xs font-medium min-w-0 max-w-[54vw] sm:max-w-none hover:bg-semantic-red-border/35 transition-colors"
            title={`Campus Emergency: ${emergencyPhone}`}
          >
            <span className="relative flex h-2 w-2 flex-shrink-0" aria-hidden="true">
              <span className="cf-live-dot absolute inline-flex h-full w-full rounded-full bg-semantic-red opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-semantic-red" />
            </span>
            <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0 hidden sm:inline" aria-hidden="true" />
            <span className="hidden sm:inline flex-shrink-0">Emergency:</span>
            <span className="font-semibold tabular-nums truncate">
              {emergencyPhone.split("/")[0].trim()}
            </span>
          </a>
        </div>
      </header>

      {/* Main Split Architectural Layout (Form First on Mobile, Balanced 7:5 on Desktop) */}
      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-10 lg:py-12 flex items-center focus:outline-none"
      >
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Editorial Hero & Auto-Sliding Workflow Showcase */}
          <section
            aria-label="How CampusFix works"
            className="order-2 lg:order-1 lg:col-span-7 space-y-6 sm:space-y-7 cf-animate-enter"
          >
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-sm border border-borderline bg-paper text-[11px] font-semibold uppercase tracking-[0.12em] text-muted shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-semantic-green" aria-hidden="true" />
                Institutional Service Portal
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[3.4rem] font-semibold tracking-tight text-ink leading-[1.06]">
                Structured Campus{" "}
                <span className="font-serif italic font-normal text-taupe block sm:inline">
                  Facility Care.
                </span>
              </h1>

              <p className="text-sm sm:text-base text-muted max-w-xl leading-relaxed">
                Report facility problems in seconds, route work to the right trade, and follow every repair live to verified sign-off.
              </p>
            </div>

            {/* Auto-Sliding Deep Espresso Workflow Explorer */}
            <div
              onMouseEnter={() => setIsExplorerPaused(true)}
              onMouseLeave={() => setIsExplorerPaused(false)}
              onFocus={() => setIsExplorerPaused(true)}
              onBlur={() => setIsExplorerPaused(false)}
              className="rounded-md bg-espresso text-paper border border-espresso-light shadow-editorial-lg overflow-hidden"
            >
              {/* Top Step Tabs + Auto-Slide Status */}
              <div className="px-4 sm:px-6 pt-3.5 pb-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-stone inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-1.5 rounded-full transition-colors ${
                      isExplorerPaused ? "bg-stone" : "bg-semantic-green cf-pulse-urgent"
                    }`}
                  />
                  Workflow Explorer
                </span>

                <div
                  role="tablist"
                  aria-label="CampusFix workflow stages"
                  className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full"
                >
                  {WORKFLOW_STAGES.map((stage, idx) => {
                    const selected = idx === activeStageIdx;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveStageIdx(idx)}
                        className={`px-2.5 py-1 rounded-sm text-xs font-medium transition-all whitespace-nowrap min-h-[30px] ${
                          selected
                            ? "bg-paper text-espresso font-semibold shadow-sm"
                            : "text-stone hover:text-paper hover:bg-white/10"
                        }`}
                      >
                        <span className="opacity-65 mr-1 tabular-nums">{stage.step}</span>
                        {stage.tabLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Smooth Transitioning Stage Slide */}
              <div
                key={activeStage.id}
                className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center cf-stage-swap"
              >
                <div className="sm:col-span-7 space-y-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-stone block">
                    {activeStage.actor}
                  </span>
                  <h2 className="font-serif text-2xl sm:text-[1.8rem] leading-tight text-paper">
                    {activeStage.headline}
                  </h2>
                  <p className="text-xs sm:text-sm text-stone/90 leading-relaxed">
                    {activeStage.detail}
                  </p>
                </div>

                {/* Live Editorial Ticket Card Preview */}
                <div className="sm:col-span-5 rounded-md bg-paper text-ink p-4 border border-borderline shadow-editorial space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-burgundy tabular-nums">
                      CF-2026-042
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-sm text-[10px] font-semibold border ${activeStage.badgeTone}`}
                    >
                      {activeStage.ticketStatus}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-ink">Electrical & HVAC</p>
                    <p className="text-[11px] text-muted flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-burgundy" aria-hidden="true" />
                      ENG-A • Lab 101
                    </p>
                  </div>
                  <div className="pt-2 border-t border-borderline flex items-center justify-between text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-burgundy" aria-hidden="true" />
                      {activeStage.slaLabel}
                    </span>
                    <span className="font-semibold text-burgundy tabular-nums">
                      Stage {activeStage.step}/04
                    </span>
                  </div>
                </div>
              </div>

              {/* Clean Progress Rail */}
              <div className="h-1 w-full bg-white/10">
                <div
                  className="h-full bg-stone transition-all duration-500 ease-out"
                  style={{ width: `${activeStage.progressPct}%` }}
                />
              </div>
            </div>
          </section>

          {/* Right Serene Production Auth Card (Sign In + Registration) */}
          <section
            aria-label={mode === "login" ? "Sign in" : "Create account"}
            className="order-1 lg:order-2 lg:col-span-5 cf-animate-enter cf-animate-delay-1"
          >
            <div className="relative overflow-hidden rounded-md border border-borderline bg-paper shadow-editorial-lg p-5 sm:p-8 space-y-5">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-burgundy via-stone to-transparent"
              />
              {/* Segmented Sign In / Register Tabs */}
              <div
                role="tablist"
                aria-label="Authentication options"
                className="grid grid-cols-2 gap-1 rounded-sm border border-borderline p-1 bg-ivory text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "login"}
                  onClick={() => switchMode("login")}
                  className={`min-h-[40px] rounded-sm font-semibold transition-all duration-150 ${
                    mode === "login"
                      ? "bg-espresso text-paper shadow-sm"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "register"}
                  onClick={() => switchMode("register")}
                  className={`min-h-[40px] rounded-sm font-semibold transition-all duration-150 ${
                    mode === "register"
                      ? "bg-burgundy text-paper shadow-sm"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Create Account
                </button>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 rounded-sm bg-semantic-red-light border border-semantic-red-border text-[#7D1F19] text-xs font-medium flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {mode === "login" ? (
                <div key="login-panel" className="space-y-5 cf-animate-enter">
                  <div className="space-y-1">
                    <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                      {STRINGS.auth.loginTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-muted">
                      Enter your institutional email and password.
                    </p>
                  </div>

                  <form onSubmit={handleLogin} className="space-y-4">
                    <Input
                      label={STRINGS.auth.emailLabel}
                      type="email"
                      placeholder={STRINGS.auth.emailPlaceholder}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                    />

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="login-password"
                          className="block text-xs font-semibold tracking-wide text-ink"
                        >
                          {STRINGS.auth.passwordLabel}
                          <span aria-hidden="true" className="text-semantic-red ml-1">
                            *
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="text-xs font-medium text-muted hover:text-ink inline-flex items-center gap-1 min-h-[28px] px-1"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Hide</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Show</span>
                            </>
                          )}
                        </button>
                      </div>
                      <input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        placeholder={STRINGS.auth.passwordPlaceholder}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        autoComplete="current-password"
                        className="w-full min-h-[42px] rounded-sm border border-borderline bg-parchment px-3 py-2 text-sm text-ink placeholder:text-taupe/70 focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20 transition-colors"
                      />
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full h-11 text-sm font-semibold gap-2"
                      isLoading={isLoading}
                    >
                      <span>{isLoading ? STRINGS.auth.signingIn : STRINGS.auth.signInButton}</span>
                      {!isLoading && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                    </Button>
                  </form>

                  <div className="pt-4 border-t border-borderline text-center text-xs text-muted space-y-1.5">
                    <p>
                      Student or staff without an account?{" "}
                      <button
                        type="button"
                        onClick={() => switchMode("register")}
                        className="font-semibold text-burgundy hover:underline"
                      >
                        Create reporter account
                      </button>
                    </p>
                    <p className="text-[11px]">
                      Staff and technician access is managed by Facilities Admin.
                    </p>
                  </div>
                </div>
              ) : (
                <div key="register-panel" className="space-y-4 cf-animate-enter">
                  <div className="space-y-1">
                    <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                      Create account
                    </h2>
                    <p className="text-xs sm:text-sm text-muted">
                      Register as a campus reporter to submit and track requests.
                    </p>
                  </div>

                  <form onSubmit={handleRegister} className="space-y-3.5">
                    <Input
                      label="Full Name"
                      type="text"
                      placeholder="e.g. Nadia Putri"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      required
                      autoComplete="name"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label="Email"
                        type="email"
                        placeholder="name@campusfix.edu"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        required
                        autoComplete="email"
                      />
                      <Input
                        label="Phone (Optional)"
                        type="tel"
                        placeholder="+62 812..."
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        autoComplete="tel"
                      />
                    </div>

                    {/* Password + Minimal 3-Bar Strength Meter */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="reg-password"
                          className="block text-xs font-semibold tracking-wide text-ink"
                        >
                          Password
                          <span aria-hidden="true" className="text-semantic-red ml-1">
                            *
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowRegPassword((prev) => !prev)}
                          className="text-xs font-medium text-muted hover:text-ink inline-flex items-center gap-1 min-h-[26px] px-1"
                          aria-label={showRegPassword ? "Hide password" : "Show password"}
                        >
                          {showRegPassword ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Hide</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Show</span>
                            </>
                          )}
                        </button>
                      </div>
                      <input
                        id="reg-password"
                        type={showRegPassword ? "text" : "password"}
                        placeholder="8+ chars (A-z & 0-9)"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        required
                        autoComplete="new-password"
                        className="w-full min-h-[42px] rounded-sm border border-borderline bg-parchment px-3 py-2 text-sm text-ink placeholder:text-taupe/70 focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20 transition-colors"
                      />

                      <div className="grid grid-cols-3 gap-1.5 pt-1" aria-hidden="true">
                        {[1, 2, 3].map((step) => (
                          <span
                            key={step}
                            className={`h-1 rounded-full transition-colors duration-200 ${
                              strengthScore >= step
                                ? strengthScore === 3
                                  ? "bg-semantic-green"
                                  : "bg-semantic-amber"
                                : "bg-borderline"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-muted">
                        Use 8+ chars with upper, lower, and a number.
                      </p>
                    </div>

                    <Input
                      label="Confirm Password"
                      type={showRegPassword ? "text" : "password"}
                      placeholder="Re-enter password"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      error={
                        regConfirmPassword.length > 0 && !passwordsMatch
                          ? "Passwords do not match"
                          : undefined
                      }
                      required
                      autoComplete="new-password"
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full h-11 text-sm font-semibold gap-2"
                      isLoading={isLoading}
                    >
                      <span>{isLoading ? "Creating account..." : "Create Account"}</span>
                      {!isLoading && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                    </Button>
                  </form>

                  <p className="pt-3 border-t border-borderline text-center text-xs text-muted">
                    Already registered?{" "}
                    <button
                      type="button"
                      onClick={() => switchMode("login")}
                      className="font-semibold text-burgundy hover:underline"
                    >
                      Sign in
                    </button>
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Institutional Footer Bar */}
      <footer className="relative z-10 border-t border-borderline bg-paper/70 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-muted">
          <p className="text-center sm:text-left">
            © {new Date().getFullYear()}{" "}
            <span className="font-semibold text-ink">CampusFix</span>
            <span aria-hidden="true" className="mx-1.5 text-stone-deep">·</span>
            {STRINGS.app.facilitiesUnit}
          </p>
          <p className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-semantic-green" aria-hidden="true" />
            Service desk operational
            <span aria-hidden="true" className="mx-1 text-stone-deep">/</span>
            Secure sign-in
          </p>
        </div>
      </footer>
    </div>
  );
}
