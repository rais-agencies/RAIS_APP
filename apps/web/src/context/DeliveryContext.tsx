import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { DeliveryCheckResult, PincodeQuickOption } from "@rais/shared";
import {
  checkDeliveryPincode,
  fetchApiHealth,
  fetchVerifiedPincodes,
  type HealthResponse,
} from "../lib/api";

const PIN_STORAGE_KEY = "rais_selected_pincode";

interface DeliveryContextValue {
  activeDelivery: DeliveryCheckResult | null;
  quickPincodes: PincodeQuickOption[];
  checkingPin: boolean;
  pinError: string | null;
  pinModalOpen: boolean;
  health: HealthResponse | null;
  setPinModalOpen: (open: boolean) => void;
  checkPincode: (pincode: string) => Promise<void>;
}

const DeliveryContext = createContext<DeliveryContextValue | null>(null);

export function DeliveryProvider({ children }: { children: ReactNode }) {
  const [activeDelivery, setActiveDelivery] =
    useState<DeliveryCheckResult | null>(null);
  const [quickPincodes, setQuickPincodes] = useState<PincodeQuickOption[]>([]);
  const [checkingPin, setCheckingPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  const requestSeqRef = useRef(0);

  const checkPincode = useCallback(async (rawPin: string) => {
    const clean = rawPin.trim();
    const seq = ++requestSeqRef.current;
    setCheckingPin(true);
    setPinError(null);
    try {
      const result = await checkDeliveryPincode(clean);
      if (seq !== requestSeqRef.current) return;
      setActiveDelivery(result);
      try {
        window.localStorage.setItem(PIN_STORAGE_KEY, result.pincode);
      } catch {
        // Ignore storage errors in private mode
      }
    } catch (error) {
      if (seq !== requestSeqRef.current) return;
      setPinError(
        error instanceof Error ? error.message : "Failed to verify PIN code",
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setCheckingPin(false);
      }
    }
  }, []);

  useEffect(() => {
    let savedPin = "516269";
    try {
      const stored = window.localStorage.getItem(PIN_STORAGE_KEY);
      if (stored && /^[1-9][0-9]{5}$/.test(stored)) {
        savedPin = stored;
      }
    } catch {
      // Ignore storage errors
    }

    void Promise.all([
      checkPincode(savedPin),
      fetchVerifiedPincodes()
        .then((res) => setQuickPincodes(res.items))
        .catch(() => {}),
      fetchApiHealth()
        .then((h) => setHealth(h))
        .catch(() => {}),
    ]);
  }, [checkPincode]);

  return (
    <DeliveryContext.Provider
      value={{
        activeDelivery,
        quickPincodes,
        checkingPin,
        pinError,
        pinModalOpen,
        health,
        setPinModalOpen,
        checkPincode,
      }}
    >
      {children}
    </DeliveryContext.Provider>
  );
}

export function useDelivery(): DeliveryContextValue {
  const ctx = useContext(DeliveryContext);
  if (!ctx) {
    throw new Error("useDelivery must be used inside DeliveryProvider");
  }
  return ctx;
}
