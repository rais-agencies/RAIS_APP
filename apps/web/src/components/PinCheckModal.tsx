import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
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

  return (
    <AnimatePresence>
      {pinModalOpen && (
        <motion.div
          key="rais-pin-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Verify delivery PIN code"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPinModalOpen(false);
          }}
        >
          <motion.div
            initial={{ y: 36, opacity: 0.96 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 34 }}
            className="relative max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0D1322] pb-[env(safe-area-inset-bottom)] shadow-2xl"
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-black/15 dark:bg-white/20 sm:hidden" />
            <button
              type="button"
              onClick={() => setPinModalOpen(false)}
              aria-label="Close PIN checker modal"
              className="absolute right-4 top-3.5 sm:top-4 z-10 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#171F2B] p-2 text-slate-600 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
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
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
