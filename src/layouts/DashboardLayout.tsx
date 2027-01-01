import { useState } from "react";
import { Outlet, Navigate, useLocation } from "react-router-dom";
import { buildLoginPath, currentReturnPath } from "@/lib/auth/auth-return-url";
import { Header } from "@/components/layout/Header";
import MarketTicker from "@/components/layout/MarketTicker";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { ScannerAlertToastListener } from "@/components/scanner-alerts/ScannerAlertToastListener";
import { PriceAlertToastListener } from "@/components/alerts/PriceAlertToastListener";
import { useRobotsNoIndex } from "@/hooks/useRobotsNoIndex";
import { useIsPhone } from "@/components/mobile/useIsPhone";
import { MobileHeader } from "@/components/mobile/MobileHeader";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { ChatWidget } from "@/components/chatbot/ChatWidget";

export default function DashboardLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  useRobotsNoIndex(true);
  const isPhone = useIsPhone();
  const [chatOpen, setChatOpen] = useState(false);
  // These pages pin their own composer to the bottom of the screen.
  const showBottomNav = isPhone && !["/dashboard/ai", "/dashboard/alerts"].includes(location.pathname);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent-blue" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={buildLoginPath(currentReturnPath(location))} replace />;
  }

  return (
    <>
      <ScannerAlertToastListener />
      <PriceAlertToastListener />
      {isPhone
        ? <MobileHeader onMenuToggle={() => setMobileNavOpen(true)} />
        : <Header onMenuToggle={() => setMobileNavOpen(true)} />}
      <MarketTicker />
      <div className="flex">
        {/* Desktop/tablet sidebar — hidden on mobile so it does not reserve width */}
        <div className="hidden md:block">
          <DashboardSidebar />
        </div>
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile-only drawer navigation */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className="p-0 w-[260px] md:hidden h-dvh flex flex-col overflow-y-auto overscroll-contain [&>button]:z-10"
          onClick={(e) => {
            const target = e.target as HTMLElement;
            if (target.closest("a")) setMobileNavOpen(false);
          }}
        >
          <div className="flex-1 min-h-0 pb-[env(safe-area-inset-bottom)]">
            <DashboardSidebar forceExpanded />
          </div>
        </SheetContent>
      </Sheet>
      {showBottomNav && (
        <>
          <div className="m-nav-spacer" aria-hidden />
          <MobileBottomNav askOpen={chatOpen} onAskAi={() => setChatOpen(true)} />
          <ChatWidget open={chatOpen} onOpenChange={setChatOpen} hideLauncher />
        </>
      )}
    </>
  );
}
