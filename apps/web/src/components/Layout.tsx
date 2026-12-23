import type { ReactNode } from "react";
import { useDelivery } from "../context/DeliveryContext";
import { CartDrawer } from "./CartDrawer";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { MobileBottomNav } from "./MobileBottomNav";
import { PinCheckModal } from "./PinCheckModal";

export function Layout({ children }: { children: ReactNode }) {
  const { health } = useDelivery();

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F4F4F2] text-[#12141A] dark:bg-[#05070C] dark:text-[#F8FAFC]">
      <Header />
      <main className="flex-1 w-full pb-28 md:pb-12">{children}</main>
      <Footer health={health} />
      <PinCheckModal />
      <CartDrawer />
      <MobileBottomNav />
    </div>
  );
}
