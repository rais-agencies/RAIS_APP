import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { CheckCircle2, PhoneCall, ShieldAlert, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { submitAccountDeletionRequest } from "../lib/api";

export function DeleteAccountPage() {
  const { user, loadingAuth, refreshAccount } = useAuth();
  const [reason, setReason] = useState("");
  const [confirmCheck, setConfirmCheck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirmCheck) {
      setError("Please check the confirmation box before submitting.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await submitAccountDeletionRequest(reason.trim() || undefined);
      setSubmittedMessage(res.message);
      await refreshAccount();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to process account deletion request.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="overflow-hidden rounded-3xl border border-[#EAE9E4] bg-white shadow-sm">
        <div className="bg-[#070A11] px-6 py-8 text-white sm:px-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-200">
            <Trash2 className="h-3.5 w-3.5" />
            Account &amp; Data Deletion Portal
          </div>
          <h1 className="mt-3 text-2xl font-extrabold">
            Request RAIS Account Deletion
          </h1>
          <p className="mt-1.5 text-xs text-slate-300">
            Permanent deletion request workflow for RAIS Agencies Web &amp; Google Play Store app (
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-[#E5B842]">
              com.raisagencies.store
            </code>
            ).
          </p>
        </div>

        <div className="space-y-6 p-6 text-sm text-[#374151] sm:p-8">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold">
              <ShieldAlert className="h-4 w-4 text-amber-700" />
              What happens when your account is deleted
            </div>
            <p>
              • Your login credentials, active mobile/web sessions, saved delivery addresses,
              and wishlist items are permanently deactivated and queued for deletion within 30 days.
            </p>
            <p>
              • Completed invoice/tax records required under Indian GST accounting rules are
              retained only for statutory compliance and are never used for marketing.
            </p>
          </div>

          {submittedMessage ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 space-y-2">
              <div className="flex items-center gap-2 font-extrabold">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                Deletion Request Recorded
              </div>
              <p className="text-xs sm:text-sm">{submittedMessage}</p>
              <Link
                to="/"
                className="inline-flex rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842]"
              >
                Return to Home
              </Link>
            </div>
          ) : !loadingAuth && user ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-xl border border-[#EAE9E4] bg-[#F7F7F5] p-3.5 text-xs">
                Signed in as{" "}
                <strong className="text-[#070A11]">{user.fullName}</strong> (
                {user.phone || user.email})
              </div>

              <div>
                <label
                  htmlFor="del-reason"
                  className="block text-xs font-bold text-[#070A11]"
                >
                  Reason for deletion (optional)
                </label>
                <textarea
                  id="del-reason"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional feedback..."
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#171717] cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmCheck}
                  onChange={(e) => setConfirmCheck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-rose-600"
                />
                <span>
                  I confirm that I want to delete my RAIS Agencies account and sign out of all
                  devices immediately.
                </span>
              </label>

              {error && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                {submitting ? "Submitting Request..." : "Confirm Account Deletion"}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#EAE9E4] bg-[#F7F7F5] p-5 space-y-3">
                <h2 className="text-sm font-extrabold text-[#070A11]">
                  Option 1 — Instant Self-Service Deletion
                </h2>
                <p className="text-xs text-[#525252]">
                  Sign in with your registered mobile number or email to revoke active
                  sessions and submit an instant deletion request on this page.
                </p>
                <Link
                  to="/login?next=/delete-account"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#070A11] px-4 py-2.5 text-xs font-bold text-[#E5B842]"
                >
                  Sign In to Delete Account
                </Link>
              </div>

              <div className="rounded-2xl border border-[#EAE9E4] bg-white p-5 space-y-3">
                <h2 className="text-sm font-extrabold text-[#070A11]">
                  Option 2 — Direct Offline / Support Verification
                </h2>
                <p className="text-xs text-[#525252]">
                  If you uninstalled the app or lost password access, contact RAIS
                  Agencies Desk from your registered mobile number and request account
                  deletion:
                </p>
                <a
                  href="tel:9347453135"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#070A11] px-4 py-2 text-xs font-bold text-[#070A11] hover:bg-[#070A11] hover:text-white transition"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Call / WhatsApp +91 9347453135
                </a>
              </div>
            </div>
          )}

          <div className="border-t border-[#EAE9E4] pt-4 text-xs text-[#737373]">
            See also:{" "}
            <Link to="/privacy" className="font-bold text-[#070A11] underline decoration-[#E5B842]">
              Privacy Policy
            </Link>{" "}
            ·{" "}
            <Link to="/terms" className="font-bold text-[#070A11] underline decoration-[#E5B842]">
              Terms &amp; Refunds
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
