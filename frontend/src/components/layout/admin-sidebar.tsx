"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { useAuth } from "@/features/auth/context/auth-context";
import {
  UtensilsCrossed,
  ChefHat,
  ShoppingBag,
  TicketPercent,
  Users,
  Star,
  FileText,
  CreditCard,
  BarChart3,
  UserCog,
  Settings,
  LayoutDashboard,
  LogOut,
  ExternalLink,
  X,
} from "lucide-react";
import { useWorkspaceSidebar } from "@/components/layout/workspace-sidebar-context";

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: "Tổng quan",
    items: [
      { title: "Bảng điều khiển", href: "/admin", icon: LayoutDashboard },
      { title: "Báo cáo doanh thu", href: "/admin/reports", icon: BarChart3 },
    ],
  },
  {
    label: "Vận hành",
    items: [
      { title: "Điều phối đơn hàng", href: "/staff/orders", icon: ShoppingBag },
      { title: "Nhà bếp (KDS)", href: "/staff/kitchen", icon: ChefHat },
      { title: "Thanh toán & Hoàn tiền", href: "/admin/payments", icon: CreditCard },
    ],
  },
  {
    label: "Kinh doanh",
    items: [
      { title: "Thực đơn & Món ăn", href: "/admin/menu", icon: UtensilsCrossed },
      { title: "Khuyến mãi & Voucher", href: "/admin/promotions", icon: TicketPercent },
      { title: "Khách hàng", href: "/admin/customers", icon: Users },
      { title: "Đánh giá", href: "/admin/reviews", icon: Star },
    ],
  },
  {
    label: "Hệ thống",
    items: [
      { title: "Nội dung & Thương hiệu", href: "/admin/content", icon: FileText },
      { title: "Nhân viên & Phân quyền", href: "/admin/staff", icon: UserCog },
      { title: "Cấu hình hệ thống", href: "/admin/settings", icon: Settings },
    ],
  },
];

export const AdminSidebar: React.FC = () => {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { isOpen, close } = useWorkspaceSidebar();

  const initials = (user?.full_name || user?.email || "AD")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={close}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          "w-64 bg-white border-r border-neutral-200 flex flex-col h-screen fixed left-0 top-0 bottom-0 z-40 shrink-0 select-none transition-transform duration-200 ease-out lg:translate-x-0",
          isOpen ? "translate-x-0 shadow-xl" : "-translate-x-full"
        )}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 border-b border-neutral-200 flex items-center justify-between gap-2">
          <Link href="/admin" onClick={close} className="flex items-center gap-2.5 min-w-0">
          <img
            src="/logo-emblem.svg"
            alt="Vị Việt"
            className="w-8 h-8 object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm text-neutral-900 tracking-tight truncate">
                Vị Việt
              </span>
              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-neutral-100 text-neutral-600">
                Admin
              </span>
            </div>
            <p className="text-[11px] text-neutral-400 truncate">Quản trị &amp; vận hành</p>
          </div>
        </Link>

          <div className="flex items-center gap-1 shrink-0">
            <Link
              href="/"
              title="Mở trang cửa hàng"
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors shrink-0"
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={close}
              title="Đóng menu"
              aria-label="Đóng menu điều hướng"
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors lg:hidden cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/admin" && pathname.startsWith(item.href));
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={close}
                    className={cn(
                      "relative flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors",
                      isActive
                        ? "bg-brand-red/[0.08] text-brand-red font-semibold"
                        : "text-neutral-600 font-medium hover:bg-neutral-100 hover:text-neutral-900"
                    )}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-brand-red" />
                    )}
                    <Icon
                      className={cn(
                        "w-4 h-4 shrink-0",
                        isActive ? "text-brand-red" : "text-neutral-400"
                      )}
                    />
                    <span className="flex-1 truncate">{item.title}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer: Current Admin + Logout */}
      <div className="p-3 border-t border-neutral-200 bg-neutral-50/60">
        <div className="flex items-center justify-between gap-2 px-1.5 py-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-neutral-200/80 text-neutral-700 font-semibold text-xs flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-neutral-900 truncate">
                {user?.full_name || "Quản trị viên"}
              </div>
              <div className="text-[11px] text-neutral-400 truncate">
                {user?.email || "admin@viviet.vn"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            title="Đăng xuất"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
      </aside>
    </>
  );
};
