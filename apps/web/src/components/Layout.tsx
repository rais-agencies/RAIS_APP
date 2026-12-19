import type { ReactNode } from "react";
import { useDelivery } from "../context/DeliveryContext";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { PinCheckModal } from "./PinCheckModal";

export function Layout({ children }: { children: ReactNode }) {
  const { health } = useDelivery();

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#070A11]">
      <Header />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8">
        {children}
      </main>
      <Footer health={health} />
      <PinCheckModal />
    </div>
  );
}
