"use client";

import React from "react";
import { StaffGuard } from "@/features/auth/components/auth-guard";
import { StaffSidebar } from "@/components/layout/staff-sidebar";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { useAuth } from "@/features/auth/context/auth-context";

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  return (
    <StaffGuard>
      <div className="min-h-screen flex bg-[#f7f7f8]">
        {/* Giữ nguyên AdminSidebar khi quản trị viên mở các trang vận hành */}
        {isAdmin ? <AdminSidebar /> : <StaffSidebar />}

        {/* Vùng nội dung chính của nhân viên & bếp */}
        <main className="flex-1 flex flex-col min-w-0 pl-64">
          <div className="p-5 sm:p-6 flex-1 flex flex-col">{children}</div>
        </main>
      </div>
    </StaffGuard>
  );
}
