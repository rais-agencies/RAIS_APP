import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { useDelivery } from "../context/DeliveryContext";
import { CartDrawer } from "./CartDrawer";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { MobileBottomNav } from "./MobileBottomNav";
import { PinCheckModal } from "./PinCheckModal";

export function Layout({ children }: { children: ReactNode }) {
  const { health } = useDelivery();
  const { pathname, hash } = useLocation();
  const lastPathRef = useRef(pathname);
  const [hasNavigated, setHasNavigated] = useState(false);

  useEffect(() => {
    if (lastPathRef.current !== pathname) {
      lastPathRef.current = pathname;
      setHasNavigated(true);
      if (!hash) {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    }
  }, [pathname, hash]);

  return (
    <div id="top" className="min-h-screen flex flex-col overflow-x-clip bg-[#F4F4F2] text-[#12141A] dark:bg-[#05070C] dark:text-[#F8FAFC]">
      <Header />
      <main className="flex-1 min-w-0 w-full overflow-x-clip pb-28 md:pb-12 print:pb-0">
        <div
          key={hasNavigated ? pathname : "initial-view"}
          className={hasNavigated ? "animate-page-enter" : undefined}
        >
          {children}
        </div>
      </main>
      <Footer health={health} />
      <PinCheckModal />
      <CartDrawer />
      <MobileBottomNav />
    </div>
  );
}
