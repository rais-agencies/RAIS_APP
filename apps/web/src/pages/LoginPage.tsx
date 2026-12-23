import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  UserPlus,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { RaisLogo } from "../components/RaisLogo";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, loadingAuth, login, register } = useAuth();

  const initialMode =
    location.pathname === "/register" || searchParams.get("mode") === "register"
      ? "register"
      : "login";
  const nextPath = searchParams.get("next") || "/account";

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [showRecoveryHelp, setShowRecoveryHelp] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(
      location.pathname === "/register" || searchParams.get("mode") === "register"
        ? "register"
        : "login",
    );
  }, [location.pathname, searchParams]);

  useEffect(() => {
    if (!loadingAuth && user) {
      if (user.role === "ADMIN" && nextPath === "/account") {
        navigate("/admin", { replace: true });
      } else {
        navigate(nextPath, { replace: true });
      }
    }
  }, [loadingAuth, user, nextPath, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === "login") {
        const loggedUser = await login(identifier, password);
        if (loggedUser.role === "ADMIN" && nextPath === "/account") {
          navigate("/admin");
        } else {
          navigate(nextPath);
        }
      } else {
        await register({
          fullName,
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          password,
        });
        navigate(nextPath);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 pt-8 sm:pt-12">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
        <div className="bg-[#070A11] p-6 text-white space-y-3">
          <RaisLogo tone="light" />
          <div className="inline-flex items-center gap-2 rounded-full bg-[#E5B842]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#E5B842]">
            <Lock className="h-3.5 w-3.5" />
            RAIS Customer &amp; Partner Access
          </div>
          <h1 className="text-2xl font-extrabold">
            {mode === "login" ? "Sign in to RAIS Store" : "Create Retail Account"}
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            {mode === "login"
              ? "Manage saved addresses, wishlist items, or check wholesale approval."
              : "Register as a retail customer first — you can apply for wholesale pricing right after."}
          </p>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition cursor-pointer ${
                mode === "login"
                  ? "bg-[#070A11] text-[#E5B842]"
                  : "text-slate-600 hover:text-[#070A11]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition cursor-pointer ${
                mode === "register"
                  ? "bg-[#070A11] text-[#E5B842]"
                  : "text-slate-600 hover:text-[#070A11]"
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <>
                <div>
                  <label
                    htmlFor="reg-fullname"
                    className="block text-xs font-bold text-[#070A11]"
                  >
                    Full Name *
                  </label>
                  <input
                    id="reg-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name or store contact"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-phone"
                    className="block text-xs font-bold text-[#070A11]"
                  >
                    10-Digit Mobile Number
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-bold text-[#070A11]"
                  >
                    Email Address (or provide Mobile above)
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@business.com"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                  />
                </div>
              </>
            )}

            {mode === "login" && (
              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-bold text-[#070A11]"
                >
                  Email or 10-Digit Mobile Number *
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Email or mobile number"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-bold text-[#070A11]"
                >
                  Password *
                </label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => setShowRecoveryHelp((v) => !v)}
                    className="text-xs font-semibold text-slate-600 hover:text-[#070A11] underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative mt-1">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={mode === "register" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "register"
                      ? "Minimum 8 characters"
                      : "Enter password"
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-3.5 pr-11 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-[#070A11]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {showRecoveryHelp && mode === "login" && (
                <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                  Need help resetting your password? Call or WhatsApp RAIS
                  support on{" "}
                  <a href="tel:9347453135" className="font-bold underline">
                    9347453135
                  </a>{" "}
                  with your registered phone number or email.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#070A11] px-4 py-3 text-sm font-bold text-[#E5B842] hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
            >
              {mode === "login" ? (
                <>
                  <span>{submitting ? "Signing in..." : "Sign In"}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  <span>
                    {submitting ? "Creating Account..." : "Create Account"}
                  </span>
                </>
              )}
            </button>
          </form>

          <div className="border-t border-slate-100 pt-4 space-y-2 text-center text-xs text-slate-500">
            <div>
              Want wholesale B2B pricing?{" "}
              <Link
                to="/wholesale"
                className="whitespace-nowrap font-bold text-[#070A11] underline decoration-[#E5B842]"
              >
                Wholesale Registration
              </Link>
            </div>
            <div className="text-[11px] leading-relaxed text-slate-400">
              By signing in, you agree to our{" "}
              <Link to="/terms" className="underline hover:text-[#070A11]">
                Terms
              </Link>{" "}
              &amp;{" "}
              <Link to="/privacy" className="underline hover:text-[#070A11]">
                Privacy Policy
              </Link>
              .
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
