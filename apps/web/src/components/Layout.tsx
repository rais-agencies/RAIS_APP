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
    <div id="top" className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#171717] dark:bg-[#070A11] dark:text-[#F8FAFC]">
      <Header />
      <main className="flex-1 w-full pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-12">{children}</main>
      <Footer health={health} />
      <PinCheckModal />
      <CartDrawer />
      <MobileBottomNav />
    </div>
  );
}
