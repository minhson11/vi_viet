"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AdminHeader } from "@/components/layout/admin-header";
import {
  CheckCircle2,
  RefreshCw,
  Search,
  AlertTriangle,
  QrCode,
  Zap,
  Building,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatVND } from "@/lib/utils/currency";
import {
  paymentsApi,
  PaymentTransaction,
  RefundItem,
} from "@/features/admin-payments/api/admin-payments.api";
import { extractBankInfo, generateVietQRUrl } from "@/lib/utils/vietqr";

type RefundWithPayment = RefundItem & { payment: PaymentTransaction };
type TabKey = "ALL" | "REFUNDS" | "SUCCESS" | "PENDING" | "FAILED";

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

function StatusPill({ status }: { status: string }) {
  if (status === "SUCCEEDED" || status === "SUCCESS") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-emerald-50 text-emerald-700 border-emerald-200">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        Thành công
      </span>
    );
  }
  if (status === "FAILED") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-red-50 text-red-700 border-red-200">
        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
        Thất bại
      </span>
    );
  }
  if (status === "PENDING") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-amber-50 text-amber-700 border-amber-200">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Đang xử lý
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-neutral-100 text-neutral-600 border-neutral-200">
      {status}
    </span>
  );
}

function RefundPill({ status }: { status: string }) {
  if (status === "SUCCEEDED") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-emerald-50 text-emerald-700 border-emerald-200">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        Đã hoàn tiền
      </span>
    );
  }
  if (status === "REQUESTED") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-amber-50 text-amber-700 border-amber-200">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Chờ hoàn tiền
      </span>
    );
  }
  if (status === "PROCESSING") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-sky-50 text-sky-700 border-sky-200">
        <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
        Đang xử lý
      </span>
    );
  }
  if (status === "FAILED") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-red-50 text-red-700 border-red-200">
        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
        Thất bại
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border bg-neutral-100 text-neutral-600 border-neutral-200">
      {status}
    </span>
  );
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPayment, setSelectedPayment] = useState<PaymentTransaction | null>(null);

  // Refund states
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [manualRefundTarget, setManualRefundTarget] = useState<RefundWithPayment | null>(null);
  const [manualProviderRef, setManualProviderRef] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [toastMsg, setToastMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const showToast = (text: string, isError = false) => {
    setToastMsg({ text, isError });
    setTimeout(() => setToastMsg(null), 4500);
  };

  const loadPayments = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await paymentsApi.getAdminPayments({ limit: 200 });
      setPayments(res.items);
    } catch (err) {
      console.error("Failed to load payments:", err);
      showToast("Không thể tải dữ liệu giao dịch.", true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, searchTerm, pageSize]);

  const allRefunds = useMemo<RefundWithPayment[]>(() => {
    const list: RefundWithPayment[] = [];
    payments.forEach((p) => {
      if (p.refunds && p.refunds.length > 0) {
        p.refunds.forEach((r) => list.push({ ...r, payment: p }));
      }
    });
    return list;
  }, [payments]);

  const stats = useMemo(() => {
    let successCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    let totalSuccessAmount = 0;

    payments.forEach((p) => {
      if (p.status === "SUCCEEDED" || p.status === "SUCCESS") {
        successCount += 1;
        totalSuccessAmount += Number(p.amount || 0);
      } else if (p.status === "PENDING") {
        pendingCount += 1;
      } else if (p.status === "FAILED") {
        failedCount += 1;
      }
    });

    const pendingRefundsCount = allRefunds.filter(
      (r) => r.status === "REQUESTED" || r.status === "PROCESSING"
    ).length;

    const totalRefundedAmount = allRefunds
      .filter((r) => r.status === "SUCCEEDED")
      .reduce((sum, r) => sum + Number(r.amount || 0), 0);

    return {
      successCount,
      pendingCount,
      failedCount,
      totalSuccessAmount,
      pendingRefundsCount,
      totalRefundedAmount,
    };
  }, [payments, allRefunds]);

  const handleTriggerVnpayRefund = async (refundId: string, orderCode: string) => {
    if (
      !window.confirm(
        `Xác nhận gửi lệnh hoàn tiền tự động qua cổng VNPAY cho đơn #${orderCode}?`
      )
    ) {
      return;
    }
    setActionLoadingId(refundId);
    try {
      await paymentsApi.executeRefundCommand(refundId, {
        type: "TRIGGER_VNPAY_REFUND",
        commandKey: `CMD_REFUND_VNPAY_${Date.now()}`,
        reason: "Admin kích hoạt hoàn tiền tự động qua cổng VNPAY",
      });
      showToast(`Đã gửi lệnh hoàn tiền VNPAY cho đơn #${orderCode}.`);
      await loadPayments();
    } catch (err: any) {
      showToast(err.message || "Lỗi khi gọi cổng hoàn tiền VNPAY.", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmManualRefund = async () => {
    if (!manualRefundTarget) return;
    if (!manualProviderRef.trim()) {
      showToast("Vui lòng nhập mã chứng từ chuyển khoản ngân hàng.", true);
      return;
    }
    setActionLoadingId(manualRefundTarget.id);
    try {
      await paymentsApi.executeRefundCommand(manualRefundTarget.id, {
        type: "CONFIRM_MANUAL_SUCCESS",
        commandKey: `CMD_MANUAL_REFUND_${Date.now()}`,
        providerReference: manualProviderRef.trim(),
        reason: manualNote.trim() || "Đã chuyển khoản hoàn tiền cho khách hàng",
      });
      showToast("Đã xác nhận hoàn tiền thủ công.");
      setManualRefundTarget(null);
      setManualProviderRef("");
      setManualNote("");
      await loadPayments();
    } catch (err: any) {
      showToast(err.message || "Không thể xác nhận hoàn tiền.", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  const filteredPayments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return payments.filter((p) => {
      const isSuccess = p.status === "SUCCEEDED" || p.status === "SUCCESS";
      if (activeTab === "SUCCESS" && !isSuccess) return false;
      if (activeTab === "PENDING" && p.status !== "PENDING") return false;
      if (activeTab === "FAILED" && p.status !== "FAILED") return false;

      if (q) {
        const code = (p.order?.order_code || p.order_code || "").toLowerCase();
        const ref = (p.merchant_reference || "").toLowerCase();
        const txn = (p.provider_transaction_id || p.transaction_ref || "").toLowerCase();
        return code.includes(q) || ref.includes(q) || txn.includes(q);
      }
      return true;
    });
  }, [payments, activeTab, searchTerm]);

  const filteredRefunds = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return allRefunds;
    return allRefunds.filter((r) => {
      const code = (r.payment.order?.order_code || r.payment.order_id || "").toLowerCase();
      const ref = (r.refund_reference || "").toLowerCase();
      const reason = (r.reason || "").toLowerCase();
      return code.includes(q) || ref.includes(q) || reason.includes(q);
    });
  }, [allRefunds, searchTerm]);

  const currentTotal = activeTab === "REFUNDS" ? filteredRefunds.length : filteredPayments.length;
  const totalPages = Math.max(1, Math.ceil(currentTotal / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedPayments = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredPayments.slice(start, start + pageSize);
  }, [filteredPayments, safePage, pageSize]);

  const paginatedRefunds = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRefunds.slice(start, start + pageSize);
  }, [filteredRefunds, safePage, pageSize]);

  const startItem = currentTotal === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, currentTotal);

  return (
    <div className="flex-1 flex flex-col bg-[#f7f7f8] min-h-screen">
      <AdminHeader
        title="Thanh toán & Hoàn tiền"
        subtitle="Đối soát giao dịch trực tuyến VNPAY và xử lý yêu cầu hoàn tiền"
        action={
          <Button variant="outline" size="sm" onClick={loadPayments} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Làm mới</span>
          </Button>
        }
      />

      <div className="p-5 sm:p-6 max-w-[1440px] w-full mx-auto space-y-4">
        {toastMsg && (
          <div
            className={`px-4 py-2.5 rounded-lg border flex items-center justify-between text-xs font-medium ${
              toastMsg.isError
                ? "bg-red-50 border-red-200 text-red-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {toastMsg.isError ? (
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{toastMsg.text}</span>
            </div>
            <button type="button" onClick={() => setToastMsg(null)} className="p-0.5">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact Summary Strip */}
        <div className="bg-white border border-neutral-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-neutral-200">
          <div className="px-5 py-4">
            <div className="text-xs font-medium text-neutral-500">Tổng đã thanh toán</div>
            <div className="mt-1 text-xl font-bold text-neutral-900 tabular-nums">
              {isLoading ? "—" : formatVND(stats.totalSuccessAmount)}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">
              {stats.successCount} giao dịch thành công
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs font-medium text-neutral-500">Chờ hoàn tiền</div>
            <div
              className={`mt-1 text-xl font-bold tabular-nums ${
                stats.pendingRefundsCount > 0 ? "text-amber-600" : "text-neutral-900"
              }`}
            >
              {isLoading ? "—" : `${stats.pendingRefundsCount} yêu cầu`}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">
              Tổng {allRefunds.length} phiếu hoàn
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs font-medium text-neutral-500">Đã hoàn trả</div>
            <div className="mt-1 text-xl font-bold text-neutral-900 tabular-nums">
              {isLoading ? "—" : formatVND(stats.totalRefundedAmount)}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">
              Hoàn qua VNPAY &amp; chuyển khoản
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs font-medium text-neutral-500">Cổng thanh toán</div>
            <div className="mt-1 text-base font-semibold text-neutral-900">VNPAY</div>
            <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Webhook IPN sẵn sàng
            </div>
          </div>
        </div>

        {/* Main Table Card */}
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          {/* Underline Tabs */}
          <div className="px-5 border-b border-neutral-200 flex items-center gap-6 overflow-x-auto">
            {[
              { key: "ALL" as TabKey, label: "Tất cả giao dịch", count: payments.length },
              {
                key: "REFUNDS" as TabKey,
                label: "Yêu cầu hoàn tiền",
                count: allRefunds.length,
                highlight: stats.pendingRefundsCount > 0,
              },
              { key: "SUCCESS" as TabKey, label: "Thành công", count: stats.successCount },
              { key: "PENDING" as TabKey, label: "Đang xử lý", count: stats.pendingCount },
              { key: "FAILED" as TabKey, label: "Thất bại", count: stats.failedCount },
            ].map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`relative py-3.5 text-sm font-medium whitespace-nowrap transition-colors flex items-center gap-2 ${
                    active ? "text-neutral-900" : "text-neutral-500 hover:text-neutral-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold tabular-nums ${
                      tab.highlight
                        ? "bg-amber-100 text-amber-700"
                        : active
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

          {/* Search Toolbar */}
          <div className="px-5 py-3.5 border-b border-neutral-100 flex items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={
                  activeTab === "REFUNDS"
                    ? "Tìm theo mã đơn, mã hoàn tiền hoặc lý do..."
                    : "Tìm theo mã đơn, mã tham chiếu hoặc mã giao dịch..."
                }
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
          </div>

          {/* Table Content */}
          {activeTab === "REFUNDS" ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                    <th className="py-3 px-5">Mã đơn / Mã hoàn</th>
                    <th className="py-3 px-4">Số tiền hoàn</th>
                    <th className="py-3 px-4">Thông tin nhận hoàn / Lý do</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4">Thời gian</th>
                    <th className="py-3 px-5 text-right">Xử lý</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {paginatedRefunds.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-14 text-center text-sm text-neutral-500">
                        Chưa có yêu cầu hoàn tiền nào.
                      </td>
                    </tr>
                  ) : (
                    paginatedRefunds.map((r) => {
                      const isPending = r.status === "REQUESTED" || r.status === "PROCESSING";
                      const isTargetLoading = actionLoadingId === r.id;
                      const bInfo = extractBankInfo(r.reason);

                      return (
                        <tr key={r.id} className="hover:bg-neutral-50/70 transition-colors">
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            <div className="font-mono font-semibold text-neutral-900 text-xs">
                              {r.payment.order?.order_code || `#${r.payment.order_id}`}
                            </div>
                            <div className="text-[11px] text-neutral-400 font-mono mt-0.5">
                              {r.refund_reference}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-neutral-900 tabular-nums whitespace-nowrap">
                            {formatVND(Number(r.amount || 0))}
                          </td>
                          <td className="py-3.5 px-4">
                            {bInfo && bInfo.accountNumber ? (
                              <div className="space-y-0.5 text-xs max-w-xs">
                                <div className="font-semibold text-neutral-800 flex items-center gap-1">
                                  <Building className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                  <span>{bInfo.bank}</span>
                                </div>
                                <div className="font-mono text-neutral-900 select-all">
                                  {bInfo.accountNumber} ·{" "}
                                  <span className="font-sans text-neutral-600 uppercase">
                                    {bInfo.accountName}
                                  </span>
                                </div>
                                {bInfo.note && (
                                  <div className="text-[11px] text-neutral-400 truncate">
                                    {bInfo.note}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div
                                className="text-xs text-neutral-600 max-w-xs truncate"
                                title={r.reason}
                              >
                                {r.reason}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <RefundPill status={r.status} />
                          </td>
                          <td className="py-3.5 px-4 text-xs text-neutral-500 tabular-nums whitespace-nowrap">
                            {formatDateTime(r.created_at)}
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            {isPending ? (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={isTargetLoading}
                                  onClick={() =>
                                    handleTriggerVnpayRefund(
                                      r.id,
                                      r.payment.order?.order_code || r.payment.order_id
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-red text-white hover:bg-brand-red/90 disabled:opacity-50 transition-colors"
                                >
                                  <Zap className="w-3.5 h-3.5" />
                                  <span>{isTargetLoading ? "Đang gửi..." : "Hoàn VNPAY"}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isTargetLoading}
                                  onClick={() => setManualRefundTarget(r)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 transition-colors"
                                >
                                  <QrCode className="w-3.5 h-3.5 text-neutral-500" />
                                  <span>VietQR</span>
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-neutral-400 font-mono">
                                {r.provider_refund_id || "Hoàn tất"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                    <th className="py-3 px-5">Mã đơn / Tham chiếu</th>
                    <th className="py-3 px-4">Cổng</th>
                    <th className="py-3 px-4">Số tiền</th>
                    <th className="py-3 px-4">Mã đối tác</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4">Hoàn tiền</th>
                    <th className="py-3 px-4">Thời gian</th>
                    <th className="py-3 px-5 text-right">Chi tiết</th>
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
                  ) : paginatedPayments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-14 text-center text-sm text-neutral-500">
                        Không có giao dịch nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    paginatedPayments.map((p) => {
                      const orderCode = p.order?.order_code || p.order_code || `#${p.order_id}`;
                      const hasRefund = p.refunds && p.refunds.length > 0;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedPayment(p)}
                          className="cursor-pointer hover:bg-neutral-50/70 transition-colors"
                        >
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            <div className="font-mono font-semibold text-neutral-900 text-xs">
                              {orderCode}
                            </div>
                            <div className="text-[11px] text-neutral-400 font-mono mt-0.5">
                              {p.merchant_reference}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 text-xs font-medium">
                              {p.provider || p.gateway || "VNPAY"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-neutral-900 tabular-nums whitespace-nowrap">
                            {formatVND(Number(p.amount || 0))}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono text-neutral-500 whitespace-nowrap">
                            {p.provider_transaction_id || p.transaction_ref || "—"}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <StatusPill status={p.status} />
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {hasRefund ? (
                              <RefundPill status={p.refunds![0].status} />
                            ) : (
                              <span className="text-neutral-300">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-neutral-500 tabular-nums whitespace-nowrap">
                            {formatDateTime(p.created_at)}
                          </td>
                          <td
                            className="py-3.5 px-5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedPayment(p)}
                              className="px-2.5 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50"
                            >
                              Chi tiết
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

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
                  {currentTotal}
                </strong>{" "}
                {activeTab === "REFUNDS" ? "yêu cầu" : "giao dịch"}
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

      {/* Manual Refund Confirmation Modal with VietQR */}
      <Modal
        isOpen={!!manualRefundTarget}
        onClose={() => setManualRefundTarget(null)}
        title={`Hoàn tiền chuyển khoản — #${
          manualRefundTarget?.payment.order?.order_code || manualRefundTarget?.payment.order_id
        }`}
        description="Quét mã VietQR chuyển khoản cho khách và lưu mã giao dịch đối soát."
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setManualRefundTarget(null)}
              disabled={!!actionLoadingId}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleConfirmManualRefund}
              disabled={!!actionLoadingId}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {actionLoadingId ? "Đang lưu..." : "Xác nhận đã chuyển khoản"}
            </Button>
          </div>
        }
      >
        {manualRefundTarget &&
          (() => {
            const bankInfo = extractBankInfo(manualRefundTarget.reason);
            const orderCode =
              manualRefundTarget.payment.order?.order_code ||
              String(manualRefundTarget.payment.order_id);
            const vietQrUrl =
              bankInfo && bankInfo.accountNumber
                ? generateVietQRUrl({
                    bankName: bankInfo.bank,
                    accountNumber: bankInfo.accountNumber,
                    accountName: bankInfo.accountName,
                    amount: Number(manualRefundTarget.amount),
                    description: `Hoan tien don ${orderCode}`,
                  })
                : null;

            return (
              <div className="space-y-4 text-xs py-1">
                {vietQrUrl && bankInfo ? (
                  <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-xl flex flex-col sm:flex-row items-center gap-4">
                    <div className="shrink-0 bg-white p-2 rounded-lg border border-neutral-200">
                      <img
                        src={vietQrUrl}
                        alt="VietQR Chuyển khoản"
                        className="w-44 h-auto rounded"
                      />
                    </div>
                    <div className="space-y-2 flex-1 w-full">
                      <div className="font-semibold text-sm text-neutral-900">
                        Quét mã VietQR chuyển nhanh 24/7
                      </div>
                      <div className="border border-neutral-200 bg-white rounded-lg divide-y divide-neutral-100 text-xs">
                        <div className="px-3 py-2 flex justify-between">
                          <span className="text-neutral-500">Ngân hàng</span>
                          <span className="font-semibold text-neutral-900">{bankInfo.bank}</span>
                        </div>
                        <div className="px-3 py-2 flex justify-between">
                          <span className="text-neutral-500">Số tài khoản</span>
                          <span className="font-mono font-semibold text-neutral-900 select-all">
                            {bankInfo.accountNumber}
                          </span>
                        </div>
                        <div className="px-3 py-2 flex justify-between">
                          <span className="text-neutral-500">Chủ tài khoản</span>
                          <span className="font-semibold uppercase text-neutral-900">
                            {bankInfo.accountName}
                          </span>
                        </div>
                        <div className="px-3 py-2 flex justify-between">
                          <span className="text-neutral-500">Số tiền hoàn</span>
                          <span className="font-mono font-bold text-brand-red">
                            {formatVND(Number(manualRefundTarget.amount))}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100 bg-neutral-50 text-xs">
                    <div className="px-4 py-2.5 flex justify-between">
                      <span className="text-neutral-500">Số tiền cần hoàn</span>
                      <span className="font-mono font-bold text-brand-red">
                        {formatVND(Number(manualRefundTarget.amount || 0))}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex justify-between">
                      <span className="text-neutral-500">Mã yêu cầu</span>
                      <span className="font-mono text-neutral-900">
                        {manualRefundTarget.refund_reference}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex justify-between gap-4">
                      <span className="text-neutral-500 shrink-0">Lý do</span>
                      <span className="text-neutral-900 text-right">
                        {manualRefundTarget.reason}
                      </span>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-neutral-700">
                      Mã chứng từ chuyển khoản <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setManualProviderRef(`FT_${orderCode}_${Date.now().toString().slice(-4)}`)
                      }
                      className="text-[11px] text-brand-red hover:underline font-medium"
                    >
                      Tạo mã nhanh
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="VD: FT241106123456"
                    value={manualProviderRef}
                    onChange={(e) => setManualProviderRef(e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-neutral-200 rounded-lg text-sm font-mono focus:outline-none focus:border-neutral-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-neutral-700 block">
                    Ghi chú đối soát nội bộ
                  </label>
                  <textarea
                    placeholder="VD: Đã chuyển khoản qua VietQR vào STK khách hàng..."
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    rows={2}
                    className="w-full p-2.5 bg-white border border-neutral-200 rounded-lg text-sm focus:outline-none focus:border-neutral-400 resize-none"
                  />
                </div>
              </div>
            );
          })()}
      </Modal>

      {/* Transaction Detail Modal */}
      {selectedPayment && (
        <Modal
          isOpen={!!selectedPayment}
          onClose={() => setSelectedPayment(null)}
          title={`Chi tiết giao dịch ${selectedPayment.merchant_reference}`}
          size="lg"
        >
          <div className="space-y-4 text-sm">
            <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100">
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-neutral-500">Mã đơn hàng</span>
                <span className="font-mono font-semibold text-neutral-900">
                  {selectedPayment.order?.order_code || `#${selectedPayment.order_id}`}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-neutral-500">Số tiền</span>
                <span className="font-mono font-bold text-neutral-900">
                  {formatVND(Number(selectedPayment.amount || 0))}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-neutral-500">Cổng thanh toán</span>
                <span className="font-medium text-neutral-900">
                  {selectedPayment.provider || selectedPayment.gateway || "VNPAY"}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-neutral-500">Trạng thái</span>
                <StatusPill status={selectedPayment.status} />
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-neutral-500">Mã giao dịch đối tác</span>
                <span className="font-mono text-neutral-900">
                  {selectedPayment.provider_transaction_id || "—"}
                </span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-neutral-500">Thời gian</span>
                <span className="text-neutral-700 tabular-nums">
                  {formatDateTime(selectedPayment.created_at)}
                </span>
              </div>
            </div>

            {selectedPayment.refunds && selectedPayment.refunds.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  Lịch sử hoàn tiền
                </h4>
                <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100 text-xs">
                  {selectedPayment.refunds.map((r) => (
                    <div key={r.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-neutral-900">
                          {r.refund_reference}
                        </div>
                        <p className="text-neutral-500 mt-0.5 truncate">{r.reason}</p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <div className="font-mono font-semibold text-neutral-900">
                          {formatVND(Number(r.amount || 0))}
                        </div>
                        <RefundPill status={r.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
