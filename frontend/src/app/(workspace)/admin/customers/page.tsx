"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AdminHeader } from "@/components/layout/admin-header";
import {
  Search,
  RefreshCw,
  Lock,
  Unlock,
  X,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
  Calendar,
  MapPin,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  adminUsersApi,
  AdminUserItem,
  CustomerDetail360,
  CustomerOrderSummary,
} from "@/features/admin-users/api/admin-users.api";
import { formatVND } from "@/lib/utils/currency";

type StatusFilter = "ALL" | "ACTIVE" | "LOCKED";
type SortOption = "NEWEST" | "OLDEST" | "NAME_ASC" | "NAME_DESC";
type DrawerTab = "INFO" | "ORDERS" | "PREFERENCES";

const ORDER_STATUS_META: Record<string, { label: string; dot: string; badge: string }> = {
  PENDING_PAYMENT: {
    label: "Chờ thanh toán",
    dot: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
  },
  PENDING_CONFIRMATION: {
    label: "Chờ xác nhận",
    dot: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
  },
  CONFIRMED: {
    label: "Đã xác nhận",
    dot: "bg-sky-500",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
  },
  PREPARING: {
    label: "Đang chế biến",
    dot: "bg-orange-500",
    badge: "bg-orange-50 text-orange-700 border-orange-200",
  },
  READY: {
    label: "Sẵn sàng",
    dot: "bg-indigo-500",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  DELIVERING: {
    label: "Đang giao",
    dot: "bg-blue-500",
    badge: "bg-blue-50 text-blue-700 border-blue-200",
  },
  COMPLETED: {
    label: "Hoàn tất",
    dot: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  CANCELLED: {
    label: "Đã hủy",
    dot: "bg-red-500",
    badge: "bg-red-50 text-red-700 border-red-200",
  },
  REFUNDED: {
    label: "Đã hoàn tiền",
    dot: "bg-neutral-400",
    badge: "bg-neutral-100 text-neutral-600 border-neutral-200",
  },
};

const SPICY_LABELS: Record<number, string> = {
  0: "Không ăn cay",
  1: "Cay nhẹ",
  2: "Cay vừa",
  3: "Rất cay",
};

const RESTRICTION_REASON_LABELS: Record<string, string> = {
  ALLERGY: "Có thể gây dị ứng",
  DISLIKE: "Không thích",
  DIET: "Kiêng theo chế độ",
  RELIGION: "Kiêng theo tín ngưỡng",
};

function getInitials(name?: string | null, email?: string) {
  const source = (name || email || "K").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function formatDate(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatDateTime(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<AdminUserItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [sortBy, setSortBy] = useState<SortOption>("NEWEST");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isLoading, setIsLoading] = useState(true);

  // Slide-over drawer state
  const [selectedCustomer, setSelectedCustomer] = useState<AdminUserItem | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("INFO");
  const [customer360, setCustomer360] = useState<CustomerDetail360 | null>(null);
  const [customerOrders, setCustomerOrders] = useState<CustomerOrderSummary[]>([]);
  const [ordersTotal, setOrdersTotal] = useState<number>(0);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (type: "success" | "error", text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadCustomers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await adminUsersApi.getUsers({
        role: "CUSTOMER",
        limit: 200,
      });
      setCustomers(res.items);
    } catch (err) {
      console.error("Failed to load customers:", err);
      showToast("error", "Không thể tải danh sách khách hàng.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  // Close drawer on Escape
  useEffect(() => {
    if (!selectedCustomer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedCustomer(null);
        setCustomer360(null);
        setCustomerOrders([]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedCustomer]);

  // Reset pagination when filters change
  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusFilter, sortBy, pageSize]);

  const activeCount = useMemo(
    () => customers.filter((c) => c.status === "ACTIVE").length,
    [customers]
  );
  const lockedCount = customers.length - activeCount;

  const filteredCustomers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (statusFilter === "ACTIVE" && c.status !== "ACTIVE") return false;
      if (statusFilter === "LOCKED" && c.status === "ACTIVE") return false;
      if (q) {
        const matchName = (c.full_name || "").toLowerCase().includes(q);
        const matchEmail = (c.email || "").toLowerCase().includes(q);
        const matchPhone = (c.phone || "").toLowerCase().includes(q);
        const matchId = c.id.toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchPhone && !matchId) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "NEWEST") {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortBy === "OLDEST") {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      const nameA = (a.full_name || a.email || "").toLowerCase();
      const nameB = (b.full_name || b.email || "").toLowerCase();
      return sortBy === "NAME_ASC"
        ? nameA.localeCompare(nameB, "vi")
        : nameB.localeCompare(nameA, "vi");
    });
  }, [customers, searchTerm, statusFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedCustomers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredCustomers.slice(start, start + pageSize);
  }, [filteredCustomers, safePage, pageSize]);

  const startItem = filteredCustomers.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, filteredCustomers.length);

  const handleToggleBlockCustomer = async (c: AdminUserItem) => {
    const nextStatus = c.status === "ACTIVE" ? "LOCKED" : "ACTIVE";
    const actionText = nextStatus === "LOCKED" ? "khóa tài khoản" : "mở khóa tài khoản";

    if (!window.confirm(`Xác nhận ${actionText} của "${c.full_name || c.email}"?`)) {
      return;
    }

    setUpdatingId(c.id);
    try {
      await adminUsersApi.updateUser(c.id, { status: nextStatus });
      setCustomers((prev) =>
        prev.map((item) => (item.id === c.id ? { ...item, status: nextStatus } : item))
      );
      if (selectedCustomer?.id === c.id) {
        setSelectedCustomer({ ...selectedCustomer, status: nextStatus });
      }
      showToast("success", `Đã ${actionText} thành công.`);
    } catch (err: any) {
      console.error("Failed to update customer status:", err);
      showToast("error", err?.message || "Không thể cập nhật trạng thái tài khoản.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOpenCustomerDetail = async (c: AdminUserItem) => {
    setSelectedCustomer(c);
    setDrawerTab("INFO");
    setIsLoadingDetail(true);
    setCustomer360(null);
    setCustomerOrders([]);
    setOrdersTotal(0);

    try {
      const [detailRes, ordersRes] = await Promise.all([
        adminUsersApi.getCustomerDetail(c.id),
        adminUsersApi.getCustomerOrders(c.id, { page: 1, limit: 15 }),
      ]);
      setCustomer360(detailRes);
      setCustomerOrders(ordersRes.items || []);
      setOrdersTotal(ordersRes.pagination?.total ?? ordersRes.items?.length ?? 0);
    } catch (err) {
      console.error("Failed to load customer detail:", err);
      showToast("error", "Không thể tải đầy đủ hồ sơ khách hàng.");
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const closeDrawer = () => {
    setSelectedCustomer(null);
    setCustomer360(null);
    setCustomerOrders([]);
  };

  const hasActiveFilter = searchTerm.trim() !== "" || statusFilter !== "ALL" || sortBy !== "NEWEST";

  return (
    <div className="flex-1 flex flex-col bg-[#f7f7f8] min-h-screen">
      <AdminHeader
        title="Khách hàng"
        subtitle="Quản lý tài khoản, lịch sử đơn hàng và hồ sơ khẩu vị"
        action={
          <Button variant="outline" size="sm" onClick={loadCustomers} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Làm mới</span>
          </Button>
        }
      />

      <div className="p-5 sm:p-6 max-w-[1440px] w-full mx-auto space-y-4">
        {toastMessage && (
          <div
            className={`px-4 py-2.5 rounded-lg border flex items-center justify-between text-xs font-medium ${
              toastMessage.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {toastMessage.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span>{toastMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="p-0.5 opacity-70 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Table Card */}
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          {/* Underline Status Tabs */}
          <div className="px-5 border-b border-neutral-200 flex items-center justify-between gap-4 overflow-x-auto">
            <div className="flex items-center gap-6">
              {[
                { key: "ALL" as StatusFilter, label: "Tất cả", count: customers.length },
                { key: "ACTIVE" as StatusFilter, label: "Đang hoạt động", count: activeCount },
                { key: "LOCKED" as StatusFilter, label: "Tạm khóa", count: lockedCount },
              ].map((tab) => {
                const isActive = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`relative py-3.5 text-sm font-medium whitespace-nowrap transition-colors flex items-center gap-2 ${
                      isActive ? "text-neutral-900" : "text-neutral-500 hover:text-neutral-800"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold tabular-nums ${
                        isActive
                          ? "bg-brand-red/10 text-brand-red"
                          : "bg-neutral-100 text-neutral-500"
                      }`}
                    >
                      {tab.count}
                    </span>
                    {isActive && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-red rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search & Sort Toolbar */}
          <div className="px-5 py-3.5 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm theo tên, email, số điện thoại hoặc mã KH..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-sm bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-900 placeholder:text-neutral-400 focus:bg-white focus:outline-none focus:border-neutral-400 transition-colors"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="py-1.5 pl-2 pr-7 text-xs font-medium bg-white border border-neutral-200 rounded-lg text-neutral-700 focus:outline-none focus:border-neutral-400"
                >
                  <option value="NEWEST">Mới tham gia nhất</option>
                  <option value="OLDEST">Tham gia sớm nhất</option>
                  <option value="NAME_ASC">Tên A → Z</option>
                  <option value="NAME_DESC">Tên Z → A</option>
                </select>
              </div>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setStatusFilter("ALL");
                    setSortBy("NEWEST");
                  }}
                  className="text-xs font-medium text-neutral-500 hover:text-neutral-900 px-2 py-1.5 rounded-lg hover:bg-neutral-100 transition-colors"
                >
                  Đặt lại
                </button>
              )}
            </div>
          </div>

          {/* Data Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  <th className="py-3 px-5">Khách hàng</th>
                  <th className="py-3 px-4">Số điện thoại</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Ngày tham gia</th>
                  <th className="py-3 px-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx}>
                      <td colSpan={6} className="py-4 px-5">
                        <div className="h-5 bg-neutral-100 rounded animate-pulse w-full" />
                      </td>
                    </tr>
                  ))
                ) : paginatedCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-14 text-center">
                      <p className="text-sm font-medium text-neutral-700">
                        Không tìm thấy khách hàng nào
                      </p>
                      <p className="text-xs text-neutral-400 mt-1">
                        Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedCustomers.map((c) => {
                    const isActive = c.status === "ACTIVE";
                    const isSelected = selectedCustomer?.id === c.id;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => handleOpenCustomerDetail(c)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? "bg-neutral-50" : "hover:bg-neutral-50/70"
                        }`}
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-700 font-semibold text-xs flex items-center justify-center shrink-0">
                              {getInitials(c.full_name, c.email)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium text-neutral-900 truncate">
                                {c.full_name || "Chưa đặt tên"}
                              </div>
                              <div className="text-xs text-neutral-400 font-mono">
                                #{c.id}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-sm text-neutral-700 font-mono tabular-nums whitespace-nowrap">
                          {c.phone || <span className="text-neutral-300 font-sans">—</span>}
                        </td>
                        <td className="py-3.5 px-4 text-sm text-neutral-600 max-w-[240px] truncate">
                          {c.email}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                              isActive
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-red-50 text-red-700 border-red-200"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isActive ? "bg-emerald-500" : "bg-red-500"
                              }`}
                            />
                            {isActive ? "Hoạt động" : "Tạm khóa"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-sm text-neutral-500 tabular-nums whitespace-nowrap">
                          {formatDate(c.created_at)}
                        </td>
                        <td
                          className="py-3.5 px-5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenCustomerDetail(c)}
                              className="px-2.5 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 hover:border-neutral-300 transition-colors"
                            >
                              Chi tiết
                            </button>
                            <button
                              type="button"
                              disabled={updatingId === c.id}
                              onClick={() => handleToggleBlockCustomer(c)}
                              title={isActive ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                              className={`p-1.5 rounded-lg border transition-colors disabled:opacity-50 ${
                                isActive
                                  ? "border-neutral-200 text-neutral-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50"
                                  : "border-emerald-200 text-emerald-600 bg-emerald-50/50 hover:bg-emerald-50"
                              }`}
                            >
                              {isActive ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : (
                                <Unlock className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3.5 border-t border-neutral-200 bg-neutral-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-neutral-600">
            <div className="flex items-center gap-3">
              <span>
                Hiển thị{" "}
                <strong className="font-semibold text-neutral-900 tabular-nums">
                  {startItem}–{endItem}
                </strong>{" "}
                /{" "}
                <strong className="font-semibold text-neutral-900 tabular-nums">
                  {filteredCustomers.length}
                </strong>{" "}
                khách hàng
              </span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="py-1 pl-2 pr-6 bg-white border border-neutral-200 rounded-md text-xs text-neutral-700 focus:outline-none focus:border-neutral-400"
              >
                <option value={10}>10 / trang</option>
                <option value={20}>20 / trang</option>
                <option value={50}>50 / trang</option>
              </select>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
                .reduce<(number | "ellipsis")[]>((acc, p, idx, arr) => {
                  if (idx > 0 && p - arr[idx - 1] > 1) acc.push("ellipsis");
                  acc.push(p);
                  return acc;
                }, [])
                .map((item, idx) =>
                  item === "ellipsis" ? (
                    <span key={`e-${idx}`} className="px-1.5 text-neutral-400">
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPage(item)}
                      className={`min-w-[30px] h-[30px] px-2 rounded-lg text-xs font-medium tabular-nums transition-colors ${
                        item === safePage
                          ? "bg-neutral-900 text-white"
                          : "bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Detail Slide-Over Drawer */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-neutral-900/35 backdrop-blur-[1px]"
            onClick={closeDrawer}
          />
          <aside className="relative z-10 w-full max-w-xl bg-white h-full shadow-2xl border-l border-neutral-200 flex flex-col">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-800 font-semibold text-sm flex items-center justify-center shrink-0">
                  {getInitials(selectedCustomer.full_name, selectedCustomer.email)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-base text-neutral-900 truncate">
                      {selectedCustomer.full_name || "Chưa đặt tên"}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${
                        selectedCustomer.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-red-50 text-red-700 border-red-200"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          selectedCustomer.status === "ACTIVE" ? "bg-emerald-500" : "bg-red-500"
                        }`}
                      />
                      {selectedCustomer.status === "ACTIVE" ? "Hoạt động" : "Tạm khóa"}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 font-mono mt-0.5">
                    Mã KH #{selectedCustomer.id} · Tham gia {formatDate(selectedCustomer.created_at)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Compact 3-Metric Strip */}
            <div className="grid grid-cols-3 divide-x divide-neutral-200 border-b border-neutral-200 bg-neutral-50/60">
              <div className="px-5 py-3.5">
                <div className="text-[11px] font-medium text-neutral-500">Tổng chi tiêu</div>
                <div className="text-base font-semibold text-neutral-900 tabular-nums mt-0.5">
                  {isLoadingDetail
                    ? "—"
                    : formatVND(customer360?.statistics.lifetime_spend ?? 0)}
                </div>
              </div>
              <div className="px-5 py-3.5">
                <div className="text-[11px] font-medium text-neutral-500">Đơn hoàn tất</div>
                <div className="text-base font-semibold text-neutral-900 tabular-nums mt-0.5">
                  {isLoadingDetail ? (
                    "—"
                  ) : (
                    <>
                      {customer360?.statistics.completed_orders_count ?? 0}
                      <span className="text-xs font-normal text-neutral-400">
                        {" "}
                        / {customer360?.statistics.total_orders_count ?? 0}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="px-5 py-3.5">
                <div className="text-[11px] font-medium text-neutral-500">Đơn gần nhất</div>
                <div className="text-sm font-semibold text-neutral-900 tabular-nums mt-1">
                  {isLoadingDetail
                    ? "—"
                    : customer360?.statistics.last_order_at
                    ? formatDate(customer360.statistics.last_order_at)
                    : "Chưa có"}
                </div>
              </div>
            </div>

            {/* Drawer Tabs */}
            <div className="px-6 border-b border-neutral-200 flex items-center gap-6">
              {[
                { key: "INFO" as DrawerTab, label: "Thông tin & Địa chỉ" },
                {
                  key: "ORDERS" as DrawerTab,
                  label: "Lịch sử đơn",
                  count: ordersTotal,
                },
                { key: "PREFERENCES" as DrawerTab, label: "Khẩu vị" },
              ].map((tab) => {
                const active = drawerTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setDrawerTab(tab.key)}
                    className={`relative py-3 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                      active ? "text-neutral-900" : "text-neutral-500 hover:text-neutral-800"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === "number" && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] tabular-nums ${
                          active
                            ? "bg-brand-red/10 text-brand-red"
                            : "bg-neutral-100 text-neutral-500"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                    {active && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-red rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {drawerTab === "INFO" && (
                <>
                  {/* Contact Info */}
                  <section className="space-y-2.5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Thông tin liên hệ
                    </h4>
                    <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100 text-sm">
                      <div className="px-4 py-3 flex items-center justify-between gap-4">
                        <span className="text-neutral-500 flex items-center gap-2 shrink-0">
                          <Mail className="w-4 h-4 text-neutral-400" />
                          Email
                        </span>
                        <span className="font-medium text-neutral-900 truncate">
                          {selectedCustomer.email}
                        </span>
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between gap-4">
                        <span className="text-neutral-500 flex items-center gap-2 shrink-0">
                          <Phone className="w-4 h-4 text-neutral-400" />
                          Số điện thoại
                        </span>
                        <span className="font-medium font-mono text-neutral-900">
                          {selectedCustomer.phone || "Chưa cập nhật"}
                        </span>
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between gap-4">
                        <span className="text-neutral-500 flex items-center gap-2 shrink-0">
                          <Calendar className="w-4 h-4 text-neutral-400" />
                          Ngày đăng ký
                        </span>
                        <span className="font-medium text-neutral-900 tabular-nums">
                          {formatDateTime(selectedCustomer.created_at)}
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* Addresses */}
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                        Sổ địa chỉ nhận hàng
                      </h4>
                      {customer360 && (
                        <span className="text-xs text-neutral-400">
                          {customer360.addresses.length} địa chỉ
                        </span>
                      )}
                    </div>

                    {isLoadingDetail ? (
                      <div className="h-20 bg-neutral-100 rounded-xl animate-pulse" />
                    ) : !customer360 || customer360.addresses.length === 0 ? (
                      <div className="border border-dashed border-neutral-200 rounded-xl py-8 text-center text-xs text-neutral-400">
                        Khách hàng chưa lưu địa chỉ giao hàng nào.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {customer360.addresses.map((addr) => (
                          <div
                            key={addr.id}
                            className="p-3.5 border border-neutral-200 rounded-xl bg-white space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-sm font-medium text-neutral-900">
                                <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                <span>{addr.recipient_name}</span>
                                <span className="text-neutral-400 font-normal font-mono text-xs">
                                  {addr.phone}
                                </span>
                              </div>
                              {addr.is_default && (
                                <span className="px-2 py-0.5 text-[10px] font-semibold bg-neutral-100 text-neutral-700 rounded-md">
                                  Mặc định
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-neutral-600 pl-5 leading-relaxed">
                              {addr.address_line}
                            </p>
                            {addr.delivery_note && (
                              <p className="text-[11px] text-neutral-400 pl-5">
                                Ghi chú: {addr.delivery_note}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )}

              {drawerTab === "ORDERS" && (
                <section className="space-y-2.5">
                  {isLoadingDetail ? (
                    <div className="space-y-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="h-16 bg-neutral-100 rounded-xl animate-pulse" />
                      ))}
                    </div>
                  ) : customerOrders.length === 0 ? (
                    <div className="border border-dashed border-neutral-200 rounded-xl py-12 text-center text-xs text-neutral-400">
                      Khách hàng chưa có đơn hàng nào.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {customerOrders.map((order) => {
                        const statusMeta = ORDER_STATUS_META[order.status] || {
                          label: order.status,
                          dot: "bg-neutral-400",
                          badge: "bg-neutral-100 text-neutral-700 border-neutral-200",
                        };
                        return (
                          <div
                            key={order.id}
                            className="p-3.5 border border-neutral-200 rounded-xl hover:border-neutral-300 transition-colors flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-sm font-semibold text-neutral-900">
                                  #{order.order_code}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusMeta.badge}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                                  {statusMeta.label}
                                </span>
                              </div>
                              <div className="text-xs text-neutral-500 flex items-center gap-2 flex-wrap">
                                <span>{formatDateTime(order.created_at)}</span>
                                <span>·</span>
                                <span>{order.items_count} món</span>
                                <span>·</span>
                                <span>
                                  {order.fulfillment_type === "PICKUP" ? "Tự đến lấy" : "Giao hàng"}
                                </span>
                              </div>
                            </div>

                            <div className="text-right shrink-0 flex items-center gap-3">
                              <div>
                                <div className="text-sm font-semibold text-neutral-900 tabular-nums">
                                  {formatVND(order.total_amount)}
                                </div>
                                <div className="text-[11px] text-neutral-400">
                                  {order.payment_method === "VNPAY" ? "VNPay" : "Tiền mặt"}
                                </div>
                              </div>
                              <Link
                                href={`/staff/orders/${order.id}`}
                                title="Mở chi tiết đơn hàng"
                                className="p-1.5 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {drawerTab === "PREFERENCES" && (
                <section className="space-y-4">
                  {isLoadingDetail ? (
                    <div className="h-32 bg-neutral-100 rounded-xl animate-pulse" />
                  ) : !customer360?.preferences ? (
                    <div className="border border-dashed border-neutral-200 rounded-xl py-12 text-center text-xs text-neutral-400">
                      Khách hàng chưa thiết lập hồ sơ khẩu vị.
                    </div>
                  ) : (
                    <>
                      <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100 text-sm">
                        <div className="px-4 py-3 flex items-center justify-between">
                          <span className="text-neutral-500">Mức độ ăn cay</span>
                          <span className="font-medium text-neutral-900">
                            {customer360.preferences.spicy_level !== null &&
                            customer360.preferences.spicy_level !== undefined
                              ? SPICY_LABELS[customer360.preferences.spicy_level] ||
                                `Mức ${customer360.preferences.spicy_level}`
                              : "Chưa chọn"}
                          </span>
                        </div>
                        <div className="px-4 py-3 flex items-center justify-between">
                          <span className="text-neutral-500">Ngân sách mỗi bữa</span>
                          <span className="font-medium text-neutral-900 tabular-nums">
                            {customer360.preferences.budget_per_meal > 0
                              ? formatVND(customer360.preferences.budget_per_meal)
                              : "Chưa thiết lập"}
                          </span>
                        </div>
                        {customer360.preferences.dietary_note && (
                          <div className="px-4 py-3 space-y-1">
                            <span className="text-neutral-500 text-xs">Ghi chú khẩu vị</span>
                            <p className="text-sm text-neutral-900">
                              {customer360.preferences.dietary_note}
                            </p>
                          </div>
                        )}
                      </div>

                      {customer360.preferences.tag_preferences.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                            Nhóm món ưa thích &amp; hạn chế
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {customer360.preferences.tag_preferences.map((tp) => {
                              const isLike = tp.preference === "LIKE";
                              return (
                                <span
                                  key={tp.tag_id}
                                  className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                                    isLike
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : "bg-red-50 text-red-700 border-red-200"
                                  }`}
                                >
                                  {isLike ? "Thích: " : "Tránh: "}
                                  {tp.tag_name}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {customer360.preferences.ingredient_restrictions.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                            Nguyên liệu kiêng / Có thể gây dị ứng
                          </h4>
                          <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100 text-xs">
                            {customer360.preferences.ingredient_restrictions.map((item) => (
                              <div
                                key={item.ingredient_id}
                                className="px-4 py-2.5 flex items-center justify-between"
                              >
                                <span className="font-medium text-neutral-900">
                                  {item.ingredient_name}
                                </span>
                                <span className="text-neutral-500">
                                  {RESTRICTION_REASON_LABELS[item.reason] || item.reason}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="px-6 py-4 border-t border-neutral-200 bg-neutral-50/70 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={updatingId === selectedCustomer.id}
                onClick={() => handleToggleBlockCustomer(selectedCustomer)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white transition-colors disabled:opacity-50 ${
                  selectedCustomer.status === "ACTIVE"
                    ? "bg-brand-red hover:bg-brand-red/90"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {selectedCustomer.status === "ACTIVE" ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Khóa tài khoản</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Mở khóa tài khoản</span>
                  </>
                )}
              </button>
              <Button variant="outline" size="sm" onClick={closeDrawer}>
                Đóng
              </Button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
