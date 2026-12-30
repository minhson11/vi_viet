"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AdminHeader } from "@/components/layout/admin-header";
import { Button } from "@/components/ui/button";
import {
  Plus,
  RefreshCw,
  Search,
  X,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  SlidersHorizontal,
} from "lucide-react";
import { formatVND } from "@/lib/utils/currency";
import {
  promotionsApi,
  CouponItem,
  CreateCouponInput,
} from "@/features/promotions/api/promotions.api";

type StatusTab = "ALL" | "ACTIVE" | "INACTIVE" | "EXPIRED";
type TypeFilter = "ALL" | "FIXED" | "PERCENT" | "FREE_SHIPPING";

function isCouponExpired(c: CouponItem) {
  const endStr = c.ends_at || c.expires_at;
  if (!endStr) return false;
  return new Date(endStr).getTime() < Date.now();
}

function normalizeDiscountType(type: string): "PERCENT" | "FREE_SHIPPING" | "FIXED" {
  if (type === "PERCENT" || type === "PERCENTAGE") return "PERCENT";
  if (type === "FREE_SHIPPING") return "FREE_SHIPPING";
  return "FIXED";
}

function formatDate(iso?: string | null) {
  if (!iso) return "Không giới hạn";
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function AdminPromotionsPage() {
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusTab, setStatusTab] = useState<StatusTab>("ALL");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isLoading, setIsLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Create modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [discountType, setDiscountType] = useState<"FIXED" | "PERCENT" | "FREE_SHIPPING">("FIXED");
  const [discountValue, setDiscountValue] = useState<number>(20000);
  const [minSubtotal, setMinSubtotal] = useState<number>(100000);
  const [maxDiscount, setMaxDiscount] = useState<number>(50000);
  const [totalLimit, setTotalLimit] = useState<number>(100);
  const [perUserLimit, setPerUserLimit] = useState<number>(1);
  const [startsAt, setStartsAt] = useState<string>(new Date().toISOString().split("T")[0]);
  const [endsAt, setEndsAt] = useState<string>(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );

  const showToast = (type: "success" | "error", text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadCoupons = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await promotionsApi.getAdminCoupons({ limit: 200 });
      setCoupons(res.items);
    } catch (err) {
      console.error("Failed to load coupons:", err);
      showToast("error", "Không thể tải danh sách voucher.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusTab, typeFilter, pageSize]);

  const handleCopyCode = (val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedCode(val);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  const handleToggleStatus = async (coupon: CouponItem) => {
    setTogglingId(coupon.id);
    try {
      const nextStatus = !coupon.is_active;
      await promotionsApi.toggleCouponStatus(coupon.id, nextStatus);
      setCoupons((prev) =>
        prev.map((c) => (c.id === coupon.id ? { ...c, is_active: nextStatus } : c))
      );
      showToast(
        "success",
        `Đã ${nextStatus ? "kích hoạt" : "tạm dừng"} mã "${coupon.code}".`
      );
    } catch (err: any) {
      showToast("error", err?.message || "Không thể cập nhật trạng thái voucher.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      showToast("error", "Vui lòng nhập đầy đủ mã ưu đãi và tên chương trình.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: CreateCouponInput = {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        discount_type: discountType,
        discount_value: Number(discountValue),
        min_subtotal: Number(minSubtotal) || 0,
        max_discount:
          discountType === "PERCENT" ? Number(maxDiscount) || undefined : undefined,
        total_limit: Number(totalLimit) || undefined,
        per_user_limit: Number(perUserLimit) || 1,
        starts_at: new Date(startsAt).toISOString(),
        ends_at: new Date(`${endsAt}T23:59:59.999Z`).toISOString(),
        is_active: true,
      };

      await promotionsApi.createCoupon(payload);
      showToast("success", `Đã tạo mã ưu đãi "${payload.code}".`);
      setIsModalOpen(false);

      setCode("");
      setName("");
      setDiscountValue(20000);
      setMinSubtotal(100000);
      setMaxDiscount(50000);
      setTotalLimit(100);

      await loadCoupons();
    } catch (err: any) {
      showToast("error", err?.message || "Không thể tạo mã ưu đãi mới.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    let expired = 0;
    coupons.forEach((c) => {
      if (isCouponExpired(c)) {
        expired += 1;
      } else if (c.is_active) {
        active += 1;
      } else {
        inactive += 1;
      }
    });
    return { all: coupons.length, active, inactive, expired };
  }, [coupons]);

  const filteredCoupons = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return coupons.filter((c) => {
      const expired = isCouponExpired(c);
      if (statusTab === "ACTIVE" && (!c.is_active || expired)) return false;
      if (statusTab === "INACTIVE" && (c.is_active || expired)) return false;
      if (statusTab === "EXPIRED" && !expired) return false;

      if (typeFilter !== "ALL" && normalizeDiscountType(c.discount_type) !== typeFilter) {
        return false;
      }

      if (q) {
        const matchCode = c.code.toLowerCase().includes(q);
        const matchName = (c.name || c.description || "").toLowerCase().includes(q);
        if (!matchCode && !matchName) return false;
      }
      return true;
    });
  }, [coupons, searchTerm, statusTab, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCoupons.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedCoupons = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredCoupons.slice(start, start + pageSize);
  }, [filteredCoupons, safePage, pageSize]);

  const startItem = filteredCoupons.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, filteredCoupons.length);

  return (
    <div className="flex-1 flex flex-col bg-[#f7f7f8] min-h-screen">
      <AdminHeader
        title="Khuyến mãi & Voucher"
        subtitle="Quản lý mã giảm giá, điều kiện áp dụng và lượt sử dụng"
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadCoupons} disabled={isLoading}>
              <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>Làm mới</span>
            </Button>
            <Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
              <Plus className="w-4 h-4 mr-1.5" />
              <span>Tạo voucher</span>
            </Button>
          </div>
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
            <button type="button" onClick={() => setToastMessage(null)} className="p-0.5">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Card */}
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          {/* Underline Status Tabs */}
          <div className="px-5 border-b border-neutral-200 flex items-center gap-6 overflow-x-auto">
            {[
              { key: "ALL" as StatusTab, label: "Tất cả", count: counts.all },
              { key: "ACTIVE" as StatusTab, label: "Đang chạy", count: counts.active },
              { key: "INACTIVE" as StatusTab, label: "Tạm dừng", count: counts.inactive },
              { key: "EXPIRED" as StatusTab, label: "Hết hạn", count: counts.expired },
            ].map((tab) => {
              const active = statusTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusTab(tab.key)}
                  className={`relative py-3.5 text-sm font-medium whitespace-nowrap transition-colors flex items-center gap-2 ${
                    active ? "text-neutral-900" : "text-neutral-500 hover:text-neutral-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold tabular-nums ${
                      active
                        ? "bg-brand-red/10 text-brand-red"
                        : "bg-neutral-100 text-neutral-500"
                    }`}
                  >
                    {tab.count}
                  </span>
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-red rounded-full" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Search & Type Filter Toolbar */}
          <div className="px-5 py-3.5 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm theo mã code hoặc tên chương trình..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-sm bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-900 placeholder:text-neutral-400 focus:bg-white focus:outline-none focus:border-neutral-400"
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

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
                  className="py-1.5 pl-2 pr-7 text-xs font-medium bg-white border border-neutral-200 rounded-lg text-neutral-700 focus:outline-none focus:border-neutral-400"
                >
                  <option value="ALL">Tất cả loại ưu đãi</option>
                  <option value="FIXED">Giảm tiền mặt</option>
                  <option value="PERCENT">Giảm theo %</option>
                  <option value="FREE_SHIPPING">Miễn phí giao hàng</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  <th className="py-3 px-5">Mã &amp; Chương trình</th>
                  <th className="py-3 px-4">Loại</th>
                  <th className="py-3 px-4">Giá trị giảm</th>
                  <th className="py-3 px-4">Đơn tối thiểu</th>
                  <th className="py-3 px-4">Lượt sử dụng</th>
                  <th className="py-3 px-4">Hết hạn</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={8} className="py-4 px-5">
                        <div className="h-5 bg-neutral-100 rounded animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : paginatedCoupons.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-14 text-center">
                      <p className="text-sm font-medium text-neutral-700">
                        Không có mã khuyến mãi nào phù hợp
                      </p>
                      <p className="text-xs text-neutral-400 mt-1">
                        Thử thay đổi bộ lọc hoặc tạo một mã ưu đãi mới
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedCoupons.map((c) => {
                    const type = normalizeDiscountType(c.discount_type);
                    const maxVal = c.max_discount ?? c.max_discount_amount;
                    const used = c.redemptions_count ?? c.used_count ?? 0;
                    const limit = c.total_limit ?? c.usage_limit;
                    const usagePct = limit ? Math.min(100, Math.round((used / limit) * 100)) : null;
                    const expired = isCouponExpired(c);
                    const endDate = c.ends_at || c.expires_at;

                    return (
                      <tr key={c.id} className="hover:bg-neutral-50/70 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-neutral-100 text-neutral-900 border border-neutral-200">
                              {c.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(c.code)}
                              title="Sao chép mã"
                              className="text-neutral-400 hover:text-neutral-700 transition-colors"
                            >
                              {copiedCode === c.code ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <div className="text-xs text-neutral-500 mt-1 max-w-[260px] truncate">
                            {c.name || c.description || "Chương trình ưu đãi"}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-neutral-100 text-neutral-700">
                            {type === "PERCENT"
                              ? "Giảm %"
                              : type === "FREE_SHIPPING"
                              ? "Freeship"
                              : "Tiền mặt"}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-neutral-900 tabular-nums">
                            {type === "PERCENT"
                              ? `${c.discount_value}%`
                              : type === "FREE_SHIPPING"
                              ? "Miễn phí giao"
                              : formatVND(c.discount_value)}
                          </div>
                          {maxVal ? (
                            <div className="text-[11px] text-neutral-400 tabular-nums">
                              Tối đa {formatVND(maxVal)}
                            </div>
                          ) : null}
                        </td>

                        <td className="py-3.5 px-4 text-xs text-neutral-600 tabular-nums whitespace-nowrap">
                          {formatVND(c.min_subtotal ?? c.min_order_amount ?? 0)}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="text-xs tabular-nums">
                            <span className="font-semibold text-neutral-900">{used}</span>
                            <span className="text-neutral-400"> / {limit ?? "∞"}</span>
                          </div>
                          {usagePct !== null && (
                            <div className="w-20 h-1.5 bg-neutral-100 rounded-full overflow-hidden mt-1">
                              <div
                                className="h-full bg-neutral-700 rounded-full"
                                style={{ width: `${usagePct}%` }}
                              />
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-xs tabular-nums whitespace-nowrap">
                          <span className={expired ? "text-red-600 font-medium" : "text-neutral-600"}>
                            {formatDate(endDate)}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {expired ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-neutral-100 text-neutral-500 border-neutral-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-neutral-400" />
                              Hết hạn
                            </span>
                          ) : c.is_active ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-emerald-50 text-emerald-700 border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Đang chạy
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-amber-50 text-amber-700 border-amber-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                              Tạm dừng
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={togglingId === c.id || expired}
                            onClick={() => handleToggleStatus(c)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                              c.is_active
                                ? "bg-white border-neutral-200 text-neutral-700 hover:text-red-600 hover:border-red-200 hover:bg-red-50"
                                : "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                            }`}
                          >
                            {c.is_active ? "Tạm dừng" : "Kích hoạt"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-5 py-3.5 border-t border-neutral-200 bg-neutral-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-neutral-600">
            <div className="flex items-center gap-3">
              <span>
                Hiển thị{" "}
                <strong className="font-semibold text-neutral-900 tabular-nums">
                  {startItem}–{endItem}
                </strong>{" "}
                /{" "}
                <strong className="font-semibold text-neutral-900 tabular-nums">
                  {filteredCoupons.length}
                </strong>{" "}
                voucher
              </span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="py-1 pl-2 pr-6 bg-white border border-neutral-200 rounded-md text-xs text-neutral-700"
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
                className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 text-xs font-medium text-neutral-700 tabular-nums">
                Trang {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Create Voucher Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
              <h3 className="font-semibold text-base text-neutral-900">
                Tạo mã khuyến mãi mới
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-neutral-400 hover:text-neutral-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCoupon} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    Mã code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="VD: VIVIET30"
                    className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-sm font-mono font-bold text-neutral-900 uppercase focus:outline-none focus:border-neutral-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    Loại giảm giá <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                    className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:outline-none focus:border-neutral-400"
                  >
                    <option value="FIXED">Giảm tiền mặt (VNĐ)</option>
                    <option value="PERCENT">Giảm theo phần trăm (%)</option>
                    <option value="FREE_SHIPPING">Miễn phí giao hàng</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Tên chương trình <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Giảm 20.000đ cho đơn đầu tiên"
                  className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:outline-none focus:border-neutral-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    {discountType === "PERCENT" ? "Mức giảm (%)" : "Số tiền giảm (VNĐ)"}{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={discountType === "PERCENT" ? 1 : 1000}
                    max={discountType === "PERCENT" ? 100 : undefined}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-sm font-mono text-neutral-900 focus:outline-none focus:border-neutral-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    Đơn tối thiểu (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={minSubtotal}
                    onChange={(e) => setMinSubtotal(Number(e.target.value))}
                    className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-sm font-mono text-neutral-900 focus:outline-none focus:border-neutral-400"
                  />
                </div>
              </div>

              {discountType === "PERCENT" && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    Giảm tối đa (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={maxDiscount}
                    onChange={(e) => setMaxDiscount(Number(e.target.value))}
                    className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-sm font-mono text-neutral-900 focus:outline-none focus:border-neutral-400"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    Tổng lượt dùng
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={totalLimit}
                    onChange={(e) => setTotalLimit(Number(e.target.value))}
                    className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-sm font-mono text-neutral-900 focus:outline-none focus:border-neutral-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    Giới hạn / khách hàng
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={perUserLimit}
                    onChange={(e) => setPerUserLimit(Number(e.target.value))}
                    className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-sm font-mono text-neutral-900 focus:outline-none focus:border-neutral-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    Ngày bắt đầu
                  </label>
                  <input
                    type="date"
                    required
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:outline-none focus:border-neutral-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    Ngày hết hạn
                  </label>
                  <input
                    type="date"
                    required
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:outline-none focus:border-neutral-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-neutral-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Hủy
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? "Đang lưu..." : "Tạo voucher"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
