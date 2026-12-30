"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { StorefrontFooter } from "@/components/layout/storefront-footer";
import { User, MapPin, Heart, ShoppingBag, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useAuth } from "@/features/auth/context/auth-context";

const accountNav = [
  { title: "Hồ sơ cá nhân", href: "/tai-khoan", icon: User },
  { title: "Đơn hàng của tôi", href: "/tai-khoan/don-hang", icon: ShoppingBag },
  { title: "Sổ địa chỉ", href: "/tai-khoan/dia-chi", icon: MapPin },
  { title: "Khẩu vị & sở thích", href: "/tai-khoan/so-thich", icon: SlidersHorizontal },
  { title: "Món yêu thích", href: "/tai-khoan/yeu-thich", icon: Heart },
];

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useAuth();

  const displayName = user?.full_name || user?.email?.split("@")[0] || "Tài khoản";
  const initials = displayName.substring(0, 2).toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-[#faf7f5]">
      <StorefrontHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-28 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Account Sidebar */}
          <aside className="md:col-span-3 md:sticky md:top-24 md:self-start">
            <div className="bg-white border border-border/80 rounded-xl p-4 shadow-2xs">
              <div className="flex items-center gap-3 pb-3.5 border-b border-border/60">
                <div className="w-10 h-10 rounded-full bg-brand-red text-white flex items-center justify-center font-bold text-xs shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-ink truncate leading-tight">
                    {displayName}
                  </p>
                  {user?.email && (
                    <p className="text-[11px] text-ink-muted truncate mt-0.5">
                      {user.email}
                    </p>
                  )}
                </div>
              </div>

              <nav className="mt-3 space-y-1">
                {accountNav.map((item) => {
                  const isActive =
                    item.href === "/tai-khoan"
                      ? pathname === item.href
                      : pathname.startsWith(item.href);
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors",
                        isActive
                          ? "bg-brand-red text-white hover:bg-brand-red-hover hover:text-white"
                          : "text-ink-muted hover:bg-brand-red-light hover:text-brand-red"
                      )}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.title}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </aside>

          {/* Account Main Content */}
          <div className="md:col-span-9 bg-white border border-border/80 rounded-xl p-5 sm:p-6 shadow-2xs">
            {children}
          </div>
        </div>
      </main>

      <StorefrontFooter />
    </div>
  );
}

