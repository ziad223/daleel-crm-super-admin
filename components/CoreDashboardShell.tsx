"use client";

import React, { useState } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import CoreCompanyModal from "@/components/modals/CoreCompanyModal";
import { ProviderAuthorizationProvider } from "@/components/auth/ProviderAuthorizationProvider";
import { ProviderRouteGuard } from "@/components/auth/CapabilityGuard";

export default function CoreDashboardShell({ children }: { children: React.ReactNode }) {
  const { locale } = useLanguage();
  
  // Separate states for desktop and mobile sidebar visibility to prevent SSR/hydration flashes
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  const handleToggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setMobileOpen(!mobileOpen);
    } else {
      setDesktopCollapsed(!desktopCollapsed);
    }
  };

  return <ProviderAuthorizationProvider>{(
    <div className="min-h-screen bg-[var(--bg-canvas)] overflow-x-hidden print:bg-white print:overflow-visible">
      <Sidebar 
        mobileOpen={mobileOpen} 
        desktopCollapsed={desktopCollapsed} 
        onClose={() => setMobileOpen(false)} 
      />
      
      <div 
        style={{
          paddingLeft: !desktopCollapsed ? (locale === "ar" ? 0 : 260) : 0,
          paddingRight: !desktopCollapsed ? (locale === "ar" ? 260 : 0) : 0
        }}
        className="max-lg:!p-0 print:!p-0 min-h-screen flex flex-col transition-all duration-300 ease-in-out"
      >
        <Header onOpenSidebar={handleToggleSidebar} />
        <main className="p-4 sm:p-6 lg:p-7 print:p-0 flex-1 w-full max-w-full overflow-hidden print:overflow-visible">
          <ProviderRouteGuard>{children}</ProviderRouteGuard>
        </main>
      </div>
      
      <CoreCompanyModal />
    </div>
  )}</ProviderAuthorizationProvider>;
}

