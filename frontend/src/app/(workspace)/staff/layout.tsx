"use client";

import React from "react";
import { StaffGuard } from "@/features/auth/components/auth-guard";
import { StaffSidebar } from "@/components/layout/staff-sidebar";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { useAuth } from "@/features/auth/context/auth-context";
import {
  WorkspaceSidebarProvider,
  useWorkspaceSidebar,
} from "@/components/layout/workspace-sidebar-context";
import { Menu } from "lucide-react";

function StaffMobileTopBar({ isAdmin }: { isAdmin: boolean }) {
  const { open } = useWorkspaceSidebar();
  return (
    <header className="lg:hidden h-14 px-4 bg-white border-b border-neutral-200 flex items-center justify-between sticky top-0 z-20">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={open}
          aria-label="Mở menu điều hướng"
          className="p-2 -ml-2 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <img
          src="/logo-emblem.svg"
          alt="Vị Việt"
          className="w-7 h-7 object-contain shrink-0"
        />
        <span className="font-bold text-sm text-neutral-900 truncate">
          Vị Việt · {isAdmin ? "Quản trị" : "Vận hành"}
        </span>
      </div>
    </header>
  );
}

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  return (
    <StaffGuard>
      <WorkspaceSidebarProvider>
        <div className="min-h-screen flex bg-[#f7f7f8]">
          {/* Giữ nguyên AdminSidebar khi quản trị viên mở các trang vận hành */}
          {isAdmin ? <AdminSidebar /> : <StaffSidebar />}

          {/* Vùng nội dung chính của nhân viên & bếp */}
          <main className="flex-1 flex flex-col min-w-0 lg:pl-64">
            <StaffMobileTopBar isAdmin={isAdmin} />
            <div className="p-4 sm:p-6 flex-1 flex flex-col">{children}</div>
          </main>
        </div>
      </WorkspaceSidebarProvider>
    </StaffGuard>
  );
}
