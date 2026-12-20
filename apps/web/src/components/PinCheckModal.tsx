import { useEffect } from "react";
import { X } from "lucide-react";
import { useDelivery } from "../context/DeliveryContext";
import { DeliveryChecker } from "./DeliveryChecker";

export function PinCheckModal() {
  const {
    activeDelivery,
    quickPincodes,
    checkingPin,
    pinError,
    pinModalOpen,
    setPinModalOpen,
    checkPincode,
  } = useDelivery();

  useEffect(() => {
    if (!pinModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPinModalOpen(false);
    };
    const onBackOverlay = (e: Event) => {
      e.preventDefault();
      setPinModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("rais:close-overlay", onBackOverlay);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("rais:close-overlay", onBackOverlay);
    };
  }, [pinModalOpen, setPinModalOpen]);

  if (!pinModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Verify delivery PIN code"
      onClick={(e) => {
        if (e.target === e.currentTarget) setPinModalOpen(false);
      }}
    >
      <div className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <button
          type="button"
          onClick={() => setPinModalOpen(false)}
          aria-label="Close PIN checker modal"
          className="absolute right-4 top-4 z-10 rounded-full border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="p-2 sm:p-4">
          <DeliveryChecker
            result={activeDelivery}
            quickPincodes={quickPincodes}
            isChecking={checkingPin}
            error={pinError}
            onCheckPincode={checkPincode}
          />
        </div>
      </div>
    </div>
  );
}
