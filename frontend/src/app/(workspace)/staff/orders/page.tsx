"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  ShoppingBag,
  Search,
  RefreshCw,
  ArrowRight,
  CheckCircle2,
  XCircle,
  ChefHat,
  Truck,
  Clock,
  AlertTriangle,
  Phone,
  MapPin,
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { formatVND } from "@/lib/utils/currency";
import { ordersApi, Order } from "@/features/orders/api/orders.api";
import { useAudioNotification } from "@/lib/hooks/use-audio-notification";

const STATUS_TABS = [
  { key: "PENDING_CONFIRMATION", label: "Chờ xác nhận", highlight: true },
  { key: "all", label: "Tất cả" },
  { key: "CONFIRMED", label: "Đã xác nhận" },
  { key: "PREPARING", label: "Đang nấu" },
  { key: "READY", label: "Sẵn sàng" },
  { key: "DELIVERING", label: "Đang giao" },
  { key: "COMPLETED", label: "Hoàn thành" },
  { key: "CANCELLED", label: "Đã hủy" },
  { key: "PENDING_PAYMENT", label: "Chờ VNPAY" },
] as const;

const STATUS_STYLE: Record<string, { label: string; dot: string; cls: string }> = {
  PENDING_CONFIRMATION: {
    label: "Chờ xác nhận",
    dot: "bg-amber-500",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  PENDING: {
    label: "Chờ xác nhận",
    dot: "bg-amber-500",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  PENDING_PAYMENT: {
    label: "Chờ VNPAY",
    dot: "bg-amber-500",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  CONFIRMED: {
    label: "Đã xác nhận",
    dot: "bg-sky-500",
    cls: "bg-sky-50 text-sky-800 border-sky-200",
  },
  PREPARING: {
    label: "Đang nấu",
    dot: "bg-brand-red",
    cls: "bg-brand-red-light text-brand-red border-brand-red/20",
  },
  READY: {
    label: "Sẵn sàng",
    dot: "bg-emerald-500",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  DELIVERING: {
    label: "Đang giao",
    dot: "bg-blue-500",
    cls: "bg-blue-50 text-blue-700 border-blue-200",
  },
  COMPLETED: {
    label: "Hoàn thành",
    dot: "bg-emerald-600",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  CANCELLED: {
    label: "Đã hủy",
    dot: "bg-red-500",
    cls: "bg-red-50 text-red-700 border-red-200",
  },
  DELIVERY_FAILED: {
    label: "Giao thất bại",
    dot: "bg-red-500",
    cls: "bg-red-50 text-red-700 border-red-200",
  },
};

export default function StaffOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState("PENDING_CONFIRMATION");
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 9;

  // Cancellation modal state
  const [cancelTargetOrder, setCancelTargetOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState("Hết nguyên liệu tươi sống cho món ăn");
  const [customReason, setCustomReason] = useState("");

  // Auto refresh & sound notification
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const { playChime } = useAudioNotification();
  const prevPendingCountRef = useRef(0);

  const loadOrders = useCallback(
    async (isSilent = false) => {
      if (!isSilent) setIsLoading(true);
      try {
        const res = await ordersApi.adminFindAll({
          search: searchTerm || undefined,
          limit: 60,
        });
        setOrders(res.items);

        const pendingCount = res.items.filter(
          (o) => o.status === "PENDING_CONFIRMATION" || o.status === "PENDING"
        ).length;

        if (pendingCount > prevPendingCountRef.current && prevPendingCountRef.current > 0) {
          if (soundEnabled) playChime();
        }
        prevPendingCountRef.current = pendingCount;
      } catch (err: any) {
        console.error("Failed to load staff orders:", err);
      } finally {
        if (!isSilent) setIsLoading(false);
      }
    },
    [searchTerm, soundEnabled, playChime]
  );

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    setPage(1);
  }, [filter, searchTerm]);

  useEffect(() => {
    if (!autoRefresh) return;
    // SSE tự đồng bộ ngay khi có đơn mới; polling 60s chỉ làm dự phòng
    const interval = setInterval(() => loadOrders(true), 60000);
    return () => clearInterval(interval);
  }, [autoRefresh, loadOrders]);

  const showNotification = (msg: string, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(null), 5000);
    } else {
      setSuccessMsg(msg);
      setTimeout(() => setSuccessMsg(null), 4000);
    }
  };

  const transitionOrder = async (
    orderId: string,
    orderCode: string,
    status: string,
    note: string,
    successText: string
  ) => {
    setActionLoadingId(orderId);
    try {
      await ordersApi.adminUpdateStatus(orderId, { status, note });
      showNotification(successText.replace("{code}", orderCode));
      await loadOrders(true);
    } catch (err: any) {
      showNotification(err.message || "Không thể cập nhật trạng thái đơn hàng", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRejectOrder = async () => {
    if (!cancelTargetOrder) return;
    const finalReason = cancelReason === "Khác" ? customReason : cancelReason;
    if (!finalReason.trim()) {
      alert("Vui lòng nhập lý do từ chối đơn hàng.");
      return;
    }

    setActionLoadingId(cancelTargetOrder.id);
    try {
      await ordersApi.adminUpdateStatus(cancelTargetOrder.id, {
        status: "CANCELLED",
        cancel_reason: finalReason,
        note: `Nhân viên hủy đơn: ${finalReason}`,
      });
      showNotification(`Đã hủy đơn #${cancelTargetOrder.order_code}.`);
      setCancelTargetOrder(null);
      setCustomReason("");
      await loadOrders(true);
    } catch (err: any) {
      showNotification(err.message || "Không thể hủy đơn hàng", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  const countByStatus = useCallback(
    (key: string) => {
      if (key === "all") return orders.length;
      if (key === "PENDING_CONFIRMATION") {
        return orders.filter(
          (o) => o.status === "PENDING_CONFIRMATION" || o.status === "PENDING"
        ).length;
      }
      return orders.filter((o) => o.status === key).length;
    },
    [orders]
  );

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (filter === "all") return true;
      if (filter === "PENDING_CONFIRMATION") {
        return o.status === "PENDING_CONFIRMATION" || o.status === "PENDING";
      }
      return o.status === filter;
    });
  }, [orders, filter]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, safePage]);

  return (
    <div className="space-y-5 max-w-7xl mx-auto w-full">
      {/* Header + Toolbar */}
      <div className="bg-white border border-neutral-200 rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-neutral-200">
          <div>
            <h1 className="text-lg font-bold text-neutral-900 tracking-tight">
              Điều phối đơn hàng
            </h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              Tiếp nhận, chuyển bếp chế biến và theo dõi bàn giao đơn hàng
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm mã đơn, tên, SĐT..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-8 pl-8 pr-3 text-xs bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-400 focus:bg-white w-52 sm:w-60"
              />
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                soundEnabled
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-white border-neutral-200 text-neutral-500 hover:text-neutral-800"
              }`}
              title={soundEnabled ? "Chuông báo đang bật" : "Chuông báo đang tắt"}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                autoRefresh
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-white border-neutral-200 text-neutral-500 hover:text-neutral-800"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  autoRefresh ? "bg-emerald-500" : "bg-neutral-400"
                }`}
              />
              <span>{autoRefresh ? "Tự động 12s" : "Thủ công"}</span>
            </button>

            <button
              type="button"
              onClick={() => loadOrders(false)}
              disabled={isLoading}
              className="h-8 w-8 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-600 inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              title="Làm mới"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Underline Status Tabs */}
        <div className="px-4 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {STATUS_TABS.map((tab) => {
            const isActive = filter === tab.key;
            const count = countByStatus(tab.key);
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                  isActive
                    ? "border-brand-red text-brand-red"
                    : "border-transparent text-neutral-500 hover:text-neutral-900"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] font-mono px-1.5 py-0.2 rounded-full ${
                    isActive
                      ? "bg-brand-red-light text-brand-red"
                      : "highlight" in tab && tab.highlight && count > 0
                        ? "bg-amber-100 text-amber-800"
                        : "text-neutral-400"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="px-4 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span className="font-medium">{errorMsg}</span>
        </div>
      )}

      {/* Orders Grid */}
      {isLoading && orders.length === 0 ? (
        <div className="py-16 text-center text-xs text-neutral-400 bg-white border border-neutral-200 rounded-xl">
          Đang tải danh sách đơn hàng...
        </div>
      ) : paginatedOrders.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl py-16 px-6 text-center space-y-2">
          <ShoppingBag className="w-8 h-8 text-neutral-300 mx-auto" />
          <p className="text-sm font-semibold text-neutral-800">Không có đơn hàng nào</p>
          <p className="text-xs text-neutral-500">
            Chưa có đơn hàng nào trong mục này.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedOrders.map((ord) => {
              const isTargetLoading = actionLoadingId === ord.id;
              const isPendingConf =
                ord.status === "PENDING_CONFIRMATION" || ord.status === "PENDING";
              const st = STATUS_STYLE[ord.status] || {
                label: ord.status,
                dot: "bg-neutral-400",
                cls: "bg-neutral-100 text-neutral-700 border-neutral-200",
              };
              const isPaid = ord.payment_status === "PAID";

              return (
                <div
                  key={ord.id}
                  className="bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col justify-between shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-neutral-300 transition-colors"
                >
                  <div className="p-4 space-y-3">
                    {/* Top row */}
                    <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-neutral-100">
                      <div>
                        <Link
                          href={`/staff/orders/${ord.id}`}
                          className="font-mono font-bold text-sm text-neutral-900 hover:text-brand-red transition-colors"
                        >
                          #{ord.order_code}
                        </Link>
                        <div className="text-[11px] text-neutral-400 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          <span>
                            {new Date(ord.created_at).toLocaleTimeString("vi-VN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}{" "}
                            · {new Date(ord.created_at).toLocaleDateString("vi-VN")}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${st.cls}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                        <span>{st.label}</span>
                      </span>
                    </div>

                    {/* Customer info */}
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-neutral-900 truncate">
                          {ord.recipient_name}
                        </span>
                        <a
                          href={`tel:${ord.recipient_phone}`}
                          className="font-mono text-neutral-600 hover:text-brand-red inline-flex items-center gap-1 shrink-0"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{ord.recipient_phone}</span>
                        </a>
                      </div>

                      {ord.delivery_address && (
                        <p className="text-[11px] text-neutral-500 flex items-start gap-1.5 line-clamp-2">
                          <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
                          <span>{ord.delivery_address}</span>
                        </p>
                      )}

                      {(ord.customer_note || ord.delivery_note) && (
                        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200/70 rounded-md px-2.5 py-1.5 line-clamp-2">
                          Ghi chú: {ord.customer_note || ord.delivery_note}
                        </p>
                      )}
                    </div>

                    {/* Items list */}
                    {ord.items && ord.items.length > 0 && (
                      <div className="pt-2.5 border-t border-neutral-100 space-y-1.5">
                        {ord.items.slice(0, 4).map((it, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="text-neutral-800 truncate">
                              <span className="font-mono font-bold text-brand-red mr-1.5">
                                {it.quantity}×
                              </span>
                              <span>{it.dish_name}</span>
                              {it.variant_name && (
                                <span className="text-neutral-400"> ({it.variant_name})</span>
                              )}
                            </span>
                            <span className="font-mono text-neutral-600 shrink-0">
                              {formatVND(Number(it.line_total || it.subtotal || 0))}
                            </span>
                          </div>
                        ))}
                        {ord.items.length > 4 && (
                          <p className="text-[11px] text-neutral-400">
                            +{ord.items.length - 4} món khác...
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Footer & Action */}
                  <div className="px-4 py-3 border-t border-neutral-200/80 bg-neutral-50/70 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-neutral-900">
                          {formatVND(Number(ord.total_amount || 0))}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                            ord.payment_method === "VNPAY"
                              ? isPaid
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-white text-neutral-600 border-neutral-200"
                          }`}
                        >
                          {ord.payment_method === "VNPAY"
                            ? isPaid
                              ? "VNPAY · Đã trả"
                              : "VNPAY · Chờ"
                            : "COD"}
                        </span>
                      </div>

                      <Link
                        href={`/staff/orders/${ord.id}`}
                        className="text-xs font-semibold text-neutral-600 hover:text-brand-red inline-flex items-center gap-1"
                      >
                        <span>Chi tiết</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>

                    {isPendingConf && (
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isTargetLoading}
                          onClick={() =>
                            transitionOrder(
                              ord.id,
                              ord.order_code,
                              "CONFIRMED",
                              "Lễ tân đã xác nhận đơn hàng",
                              "Đã tiếp nhận đơn #{code} và chuyển sang bếp."
                            )
                          }
                          className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isTargetLoading ? "..." : "Tiếp nhận"}</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isTargetLoading}
                          onClick={() => setCancelTargetOrder(ord)}
                          className="h-8 text-xs text-red-600 border-red-200 hover:bg-red-50 font-semibold rounded-lg cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Từ chối</span>
                        </Button>
                      </div>
                    )}

                    {ord.status === "CONFIRMED" && (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={isTargetLoading}
                        onClick={() =>
                          transitionOrder(
                            ord.id,
                            ord.order_code,
                            "PREPARING",
                            "Chuyển đơn sang bếp chế biến",
                            "Đơn #{code} đã bắt đầu chế biến."
                          )
                        }
                        className="w-full h-8 text-xs font-semibold text-white rounded-lg cursor-pointer"
                      >
                        <ChefHat className="w-3.5 h-3.5" />
                        <span>Chuyển bếp nấu</span>
                      </Button>
                    )}

                    {ord.status === "PREPARING" && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isTargetLoading}
                        onClick={() =>
                          transitionOrder(
                            ord.id,
                            ord.order_code,
                            "READY",
                            "Bếp đã chế biến xong món",
                            "Đơn #{code} đã nấu xong, sẵn sàng giao."
                          )
                        }
                        className="w-full h-8 text-xs font-semibold text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100 rounded-lg cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Báo nấu xong</span>
                      </Button>
                    )}

                    {ord.status === "READY" && (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={isTargetLoading}
                        onClick={() =>
                          transitionOrder(
                            ord.id,
                            ord.order_code,
                            "DELIVERING",
                            "Bàn giao đơn hàng cho tài xế",
                            "Đơn #{code} đã bàn giao cho tài xế."
                          )
                        }
                        className="w-full h-8 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Bàn giao tài xế</span>
                      </Button>
                    )}

                    {ord.status === "DELIVERING" && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isTargetLoading}
                        onClick={() =>
                          transitionOrder(
                            ord.id,
                            ord.order_code,
                            "COMPLETED",
                            "Khách đã nhận hàng thành công",
                            "Đơn #{code} đã hoàn thành."
                          )
                        }
                        className="w-full h-8 text-xs font-semibold text-emerald-700 border-emerald-300 bg-white hover:bg-emerald-50 rounded-lg cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Xác nhận đã giao</span>
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="bg-white border border-neutral-200 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs text-neutral-600">
              <span>
                Trang <strong className="font-mono text-neutral-900">{safePage}</strong> /{" "}
                <strong className="font-mono text-neutral-900">{totalPages}</strong> ({filteredOrders.length} đơn)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-7 px-2.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Trước</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-7 px-2.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Sau</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Rejection / Cancellation Modal */}
      <Modal
        isOpen={!!cancelTargetOrder}
        onClose={() => setCancelTargetOrder(null)}
        title={`Từ chối đơn #${cancelTargetOrder?.order_code}`}
        description="Chọn lý do từ chối để thông báo tới khách hàng."
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCancelTargetOrder(null)}
              disabled={!!actionLoadingId}
            >
              Đóng
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleRejectOrder}
              disabled={!!actionLoadingId}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {actionLoadingId ? "Đang hủy..." : "Xác nhận hủy"}
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-xs py-1">
          <div className="space-y-1.5">
            {[
              "Hết nguyên liệu tươi sống cho món ăn",
              "Quán đang quá tải giờ cao điểm",
              "Khách hàng gọi điện yêu cầu hủy đơn",
              "Không liên lạc được với khách hàng",
              "Khác",
            ].map((r) => (
              <label
                key={r}
                className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                  cancelReason === r
                    ? "border-brand-red bg-brand-red-light/50 font-semibold text-neutral-900"
                    : "border-neutral-200 hover:bg-neutral-50 text-neutral-600"
                }`}
              >
                <input
                  type="radio"
                  name="cancel_reason"
                  value={r}
                  checked={cancelReason === r}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="accent-brand-red"
                />
                <span>{r}</span>
              </label>
            ))}
          </div>

          {cancelReason === "Khác" && (
            <textarea
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Nhập lý do cụ thể..."
              rows={3}
              className="w-full p-2.5 bg-white border border-neutral-200 rounded-lg text-xs focus:outline-none focus:border-neutral-400"
            />
          )}
        </div>
      </Modal>
    </div>
  );
}
