import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Lock,
  ShieldAlert,
} from "lucide-react";
import {
  BUSINESS_TYPES,
  formatWholesaleStatus,
  type BusinessType,
} from "@rais/shared";
import { WholesalePageSkeleton } from "../components/Skeletons";
import { useAuth } from "../context/AuthContext";
import { submitWholesaleApplication } from "../lib/api";

const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  RESTAURANT: "Restaurant",
  CAFE: "Cafe / Coffee Shop",
  QSR: "QSR / Fast Food Center",
  RETAIL_SHOP: "Retail Shop / Supermarket",
  DISTRIBUTOR: "Distributor / Caterer",
  OTHER: "Other Commercial Food Business",
};

export function WholesalePage() {
  const { user, wholesaleApplication, loadingAuth, refreshAccount } = useAuth();

  const [businessName, setBusinessName] = useState("");
  const [contactPerson, setContactPerson] = useState(user?.fullName ?? "");
  const [mobile, setMobile] = useState(user?.phone ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [businessType, setBusinessType] = useState<BusinessType>("RESTAURANT");
  const [businessAddress, setBusinessAddress] = useState("");
  const [pincode, setPincode] = useState("516269");
  const [gstNumber, setGstNumber] = useState("");
  const [verificationNotes, setVerificationNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [reapplyMode, setReapplyMode] = useState(false);

  useEffect(() => {
    if (!user) return;
    setContactPerson((prev) => prev || user.fullName);
    setMobile((prev) => prev || user.phone || "");
    setEmail((prev) => prev || user.email || "");
  }, [user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await submitWholesaleApplication({
        businessName,
        contactPerson,
        mobile,
        email: email.trim() || undefined,
        businessType,
        businessAddress,
        pincode,
        gstNumber: gstNumber.trim() || undefined,
        verificationNotes: verificationNotes.trim() || undefined,
      });
      await refreshAccount();
      setReapplyMode(false);
      setSuccessMsg(
        "Your wholesale application has been submitted and is awaiting RAIS Admin verification.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not submit wholesale application",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-8">
      <div className="rounded-2xl bg-[#070A11] p-6 sm:p-10 text-white">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#E5B842]/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#E5B842]">
          <Building2 className="h-3.5 w-3.5" />
          Business Customer?
        </div>
        <h1 className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight">
          Unlock Special Wholesale Pricing.
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-300 leading-relaxed">
          Supply your restaurant, cafe, QSR kitchen, retail store, or catering
          operation directly from RAIS Agencies, Rayachoty. Carton rates,
          minimum quantities, and volume pricing unlock automatically upon
          admin approval.
        </p>
      </div>

      {loadingAuth ? (
        <WholesalePageSkeleton />
      ) : !user ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center space-y-4">
          <Lock className="mx-auto h-10 w-10 text-[#C59824]" />
          <h2 className="text-xl font-extrabold text-[#070A11]">
            Sign in or create a customer account first
          </h2>
          <p className="mx-auto max-w-md text-sm text-slate-600">
            Business applications are tied to your verified RAIS account so you
            can track approval status and access wholesale rates once approved.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/login?next=/wholesale"
              className="rounded-xl bg-[#070A11] px-5 py-3 text-sm font-bold text-[#E5B842]"
            >
              Sign In
            </Link>
            <Link
              to="/login?mode=register&next=/wholesale"
              className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold text-[#070A11] hover:bg-slate-50"
            >
              Create Account
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Existing Application Status Card */}
          {wholesaleApplication && !reapplyMode && (
            <div
              className={`rounded-3xl border p-6 sm:p-8 space-y-4 ${
                wholesaleApplication.status === "APPROVED"
                  ? "border-emerald-200 bg-emerald-50/70"
                  : wholesaleApplication.status === "PENDING"
                    ? "border-amber-200 bg-amber-50/70"
                    : "border-rose-200 bg-rose-50/70"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-sm font-extrabold text-[#070A11]">
                  {wholesaleApplication.status === "APPROVED" ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : wholesaleApplication.status === "PENDING" ? (
                    <Clock className="h-5 w-5 text-amber-600" />
                  ) : (
                    <ShieldAlert className="h-5 w-5 text-rose-600" />
                  )}
                  <span>
                    Application Status:{" "}
                    {formatWholesaleStatus(wholesaleApplication.status)}
                  </span>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-700 border border-slate-200">
                  {wholesaleApplication.businessName}
                </span>
              </div>

              <p className="text-sm text-slate-700">
                {wholesaleApplication.status === "APPROVED"
                  ? "Your business account is approved! Wholesale trade rates are now unlocked across the catalogue wherever configured by RAIS Admin."
                  : wholesaleApplication.status === "PENDING"
                    ? "RAIS Agencies is reviewing your business application. Wholesale prices remain locked until approval."
                    : wholesaleApplication.status === "SUSPENDED"
                      ? "Your wholesale access is currently suspended. Contact RAIS support on 9347453135 for review."
                      : "Your previous application was rejected."}
              </p>

              {wholesaleApplication.rejectionReason && (
                <div className="rounded-xl bg-white/80 p-3 text-xs text-slate-700 border border-slate-200">
                  <strong>Reviewer Note:</strong>{" "}
                  {wholesaleApplication.rejectionReason}
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                {wholesaleApplication.status === "APPROVED" && (
                  <Link
                    to="/catalog"
                    className="rounded-xl bg-[#070A11] px-5 py-2.5 text-xs font-bold text-[#E5B842]"
                  >
                    Browse Wholesale Catalogue
                  </Link>
                )}
                {wholesaleApplication.status === "REJECTED" && (
                  <button
                    type="button"
                    onClick={() => setReapplyMode(true)}
                    className="rounded-xl bg-[#070A11] px-5 py-2.5 text-xs font-bold text-[#E5B842] cursor-pointer"
                  >
                    Submit Updated Application
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Application Form */}
          {(!wholesaleApplication || reapplyMode) && (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-[#EAE9E4] bg-white p-6 sm:p-8 shadow-xs space-y-5"
            >
              <div>
                <h2 className="text-xl font-extrabold text-[#070A11]">
                  Wholesale Business Application
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  All fields marked with * are required for admin verification.
                </p>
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

              {successMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="biz-name"
                    className="block text-xs font-bold text-[#070A11]"
                  >
                    Business / Outlet Name *
                  </label>
                  <input
                    id="biz-name"
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Royal Crust Pizzeria"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="biz-type"
                    className="block text-xs font-bold text-[#070A11]"
                  >
                    Business Type *
                  </label>
                  <select
                    id="biz-type"
                    value={businessType}
                    onChange={(e) =>
                      setBusinessType(e.target.value as BusinessType)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                  >
                    {BUSINESS_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {BUSINESS_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="biz-contact"
                    className="block text-xs font-bold text-[#070A11]"
                  >
                    Contact Person *
                  </label>
                  <input
                    id="biz-contact"
                    type="text"
                    required
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="biz-mobile"
                    className="block text-xs font-bold text-[#070A11]"
                  >
                    10-Digit Business Mobile *
                  </label>
                  <input
                    id="biz-mobile"
                    type="tel"
                    inputMode="numeric"
                    required
                    maxLength={10}
                    value={mobile}
                    onChange={(e) =>
                      setMobile(e.target.value.replace(/[^0-9]/g, "").slice(0, 10))
                    }
                    placeholder="9876543210"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="biz-email"
                    className="block text-xs font-bold text-[#070A11]"
                  >
                    Business Email (Optional)
                  </label>
                  <input
                    id="biz-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="orders@outlet.com"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="biz-pincode"
                    className="block text-xs font-bold text-[#070A11]"
                  >
                    6-Digit Business PIN Code *
                  </label>
                  <input
                    id="biz-pincode"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={6}
                    value={pincode}
                    onChange={(e) =>
                      setPincode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="biz-address"
                  className="block text-xs font-bold text-[#070A11]"
                >
                  Complete Business Address *
                </label>
                <textarea
                  id="biz-address"
                  required
                  rows={2}
                  value={businessAddress}
                  onChange={(e) => setBusinessAddress(e.target.value)}
                  placeholder="Door No., Street, Landmark, Town/City, District"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="biz-gst"
                    className="block text-xs font-bold text-[#070A11]"
                  >
                    GST Number (Optional, 15 characters)
                  </label>
                  <input
                    id="biz-gst"
                    type="text"
                    maxLength={15}
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                    placeholder="37AAAAA0000A1Z5"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm uppercase focus:border-[#070A11] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="biz-notes"
                    className="block text-xs font-bold text-[#070A11]"
                  >
                    Verification Info / Monthly Volume (Optional)
                  </label>
                  <input
                    id="biz-notes"
                    type="text"
                    value={verificationNotes}
                    onChange={(e) => setVerificationNotes(e.target.value)}
                    placeholder="FSSAI / Shop license ref or primary products needed"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#070A11] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-[#070A11] px-6 py-3 text-sm font-bold text-[#E5B842] hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? "Submitting Application..."
                  : "Submit Wholesale Application"}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
