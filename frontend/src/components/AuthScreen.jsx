import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext.jsx";
import { forgotPassword, resetPassword } from "../api.js";
import TradingBackground from "./TradingBackground.jsx";

const FIELD =
  "w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-400 backdrop-blur-sm transition focus:border-accent-glow/60 focus:bg-white/10 focus:outline-none focus:ring-2 focus:ring-accent/30";

export default function AuthScreen() {
  const { login, signup } = useAuth();
  // "login" | "signup" | "forgot" | "reset"
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [busy, setBusy] = useState(false);

  const isSignup = mode === "signup";

  const go = (next) => {
    setMode(next);
    setError(null);
    setSuccess(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error("Password must be at least 8 characters.");
        await signup(email.trim(), password);
      } else if (mode === "forgot") {
        const res = await forgotPassword(email.trim());
        setSuccess(res.message || "If an account exists, a reset code has been sent.");
        setCode("");
        setPassword("");
        setMode("reset");
      } else if (mode === "reset") {
        if (password.length < 8) throw new Error("New password must be at least 8 characters.");
        await resetPassword(email.trim(), code.trim(), password);
        setSuccess("Password updated. Please log in with your new password.");
        setPassword("");
        setCode("");
        setMode("login");
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const titles = {
    login: "Sign in to your dashboard.",
    signup: "Create an account to track your watchlist.",
    forgot: "Enter your email to receive a reset code.",
    reset: "Enter the code we emailed and a new password.",
  };

  const buttonLabel = {
    login: "Log in",
    signup: "Create account",
    forgot: "Send reset code",
    reset: "Reset password",
  };

  return (
    <div className="relative grid min-h-screen place-items-center px-4 py-10">
      <TradingBackground interactive />
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent2 shadow-lg shadow-accent/30 ring-1 ring-white/10">
            <TrendingUp className="h-7 w-7 text-white" />
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white drop-shadow">
            IndiSwing <span className="bg-gradient-to-r from-accent-glow to-accent2-glow bg-clip-text text-transparent">AI</span>
          </h1>
          <p className="mt-1 text-sm text-slate-300/80">{titles[mode]}</p>
        </div>

        <div className="glass p-7">
          {(mode === "login" || mode === "signup") && (
            <div className="mb-5 inline-flex w-full rounded-xl border border-white/10 bg-white/5 p-1 backdrop-blur-sm">
              {[
                { id: "login", label: "Log in" },
                { id: "signup", label: "Sign up" },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => go(m.id)}
                  className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition ${
                    mode === m.id
                      ? "bg-gradient-to-r from-accent to-accent2 text-white shadow-lg shadow-accent/25"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {(mode === "forgot" || mode === "reset") && (
            <button
              onClick={() => go("login")}
              className="mb-4 flex items-center gap-1.5 text-xs text-slate-400 transition hover:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to log in
            </button>
          )}

          {success && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-400">Email</span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={FIELD}
                />
              </div>
            </label>

            {mode === "reset" && (
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-400">Reset code</span>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="6-digit code"
                    className={`${FIELD} tracking-[0.3em]`}
                  />
                </div>
              </label>
            )}

            {mode !== "forgot" && (
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-400">
                  {mode === "reset" ? "New password" : "Password"}
                </span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="password"
                    required
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "login" ? "••••••••" : "At least 8 characters"}
                    className={FIELD}
                  />
                </div>
              </label>
            )}

            {mode === "login" && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => go("forgot")}
                  className="text-xs text-accent-glow transition hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent2 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/30 transition hover:brightness-110 hover:shadow-accent/40 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {buttonLabel[mode]}
            </button>

            {mode === "reset" && (
              <button
                type="button"
                onClick={() => go("forgot")}
                className="w-full text-center text-xs text-slate-400 transition hover:text-slate-200"
              >
                Didn't get a code? Resend
              </button>
            )}
          </form>
        </div>

        <p className="mt-4 text-center text-xs text-slate-500">
          For educational use only — not investment advice.
        </p>
      </div>
    </div>
  );
}
