"use client";

import React, { useState } from "react";
import { RoutesProvider } from "@/components/providers/RoutesProvider";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { AddRouteModal } from "@/components/routes/AddRouteModal";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <RoutesProvider>
      <div className="min-h-screen flex canvas-grid text-[#F5F7FA]">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
        <div className="flex-1 flex flex-col min-w-0 min-h-screen">
          <TopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
          <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-6 sm:pt-7 pb-10 max-w-[1380px] w-full mx-auto scroll-mt-20">
            {children}
          </main>
        </div>
        <AddRouteModal />
      </div>
    </RoutesProvider>
  );
}
