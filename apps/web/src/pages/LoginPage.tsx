import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AlertCircle, ArrowRight, Lock, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, register } = useAuth();

  const initialMode =
    searchParams.get("mode") === "register" ? "register" : "login";
  const nextPath = searchParams.get("next") || "/account";

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === "login") {
        const loggedUser = await login(identifier, password);
        if (loggedUser.role === "ADMIN" && nextPath === "/account") {
          navigate("/admin/wholesale");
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
        <div className="bg-[#070A11] p-6 text-white">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#E5B842]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#E5B842]">
            <Lock className="h-3.5 w-3.5" />
            RAIS Customer &amp; Partner Access
          </div>
          <h1 className="mt-3 text-2xl font-extrabold">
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
              <label
                htmlFor="auth-password"
                className="block text-xs font-bold text-[#070A11]"
              >
                Password *
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === "register" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === "register" ? "Minimum 8 characters" : "Enter password"
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
              />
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

          <div className="border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
            Want wholesale B2B pricing?{" "}
            <Link
              to="/wholesale"
              className="font-bold text-[#070A11] underline decoration-[#E5B842]"
            >
              Learn about Wholesale Registration
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
