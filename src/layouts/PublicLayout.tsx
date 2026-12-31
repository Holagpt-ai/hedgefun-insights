import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Header } from "@/components/layout/Header";
import MarketTicker from "@/components/layout/MarketTicker";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { MobileSidebarDrawer } from "@/components/layout/MobileSidebarDrawer";
import { ChatWidget } from "@/components/chatbot/ChatWidget";
import { Footer } from "@/components/layout/Footer";
import { useIsPhone } from "@/components/mobile/useIsPhone";
import { MobileHeader } from "@/components/mobile/MobileHeader";

export default function PublicLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const isPhone = useIsPhone();
  const [chatOpen, setChatOpen] = useState(false);
  const showTicker = pathname === "/watchlist" || pathname.startsWith("/watchlist/");

  return (
    <>
      {isPhone
        ? <MobileHeader onMenuToggle={() => setMobileMenuOpen(true)} />
        : <Header onMenuToggle={() => setMobileMenuOpen(true)} />}
      {showTicker && <MarketTicker />}
      <div className="flex">
        <AppSidebar />
        <main
          className={
            pathname === "/"
              ? "flex-1 min-w-0 pb-16 md:pb-0 bg-[#f4f6f9] dark:bg-background"
              : "flex-1 min-w-0 pb-16 md:pb-0"
          }
        >
          <Outlet />
        </main>
      </div>
      {pathname === "/" ? null : <Footer />}
      {isPhone && pathname !== "/" && <div className="m-nav-spacer" aria-hidden />}
      <MobileBottomNav askOpen={chatOpen} onAskAi={() => setChatOpen(true)} />
      <MobileSidebarDrawer open={mobileMenuOpen} onOpenChange={setMobileMenuOpen} />
      {isPhone
        ? <ChatWidget open={chatOpen} onOpenChange={setChatOpen} hideLauncher />
        : <ChatWidget />}
    </>
  );
}
