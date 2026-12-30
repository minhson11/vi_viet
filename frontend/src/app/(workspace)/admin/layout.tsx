"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { AdminGuard } from "@/features/auth/components/auth-guard";
import { WorkspaceSidebarProvider } from "@/components/layout/workspace-sidebar-context";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isLoginPage = pathname === "/admin/dang-nhap";

  // Trang đăng nhập Admin hiển thị toàn màn hình, không bọc Sidebar hay Guard
  if (isLoginPage) {
    return <>{children}</>;
  }

  return (
    <AdminGuard>
      <WorkspaceSidebarProvider>
        <div className="min-h-screen flex bg-background">
          {/* Responsive Sidebar (Drawer on mobile/tablet, fixed on lg+) */}
          <AdminSidebar />

          {/* Main Content Area */}
          <main className="flex-1 flex flex-col min-w-0 lg:pl-64">
            {children}
          </main>
        </div>
      </WorkspaceSidebarProvider>
    </AdminGuard>
  );
}
