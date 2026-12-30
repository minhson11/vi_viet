"use client";

import React, { use, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  ArrowLeft,
  CheckCircle2,
  ChefHat,
  Truck,
  Clock,
  XCircle,
  AlertCircle,
  Phone,
  MapPin,
  CreditCard,
  History,
  AlertTriangle,
} from "lucide-react";
import { formatVND } from "@/lib/utils/currency";
import { ordersApi, Order } from "@/features/orders/api/orders.api";

const STATUS_LABEL: Record<string, string> = {
  PENDING_CONFIRMATION: "Chờ xác nhận",
  PENDING: "Chờ xác nhận",
  PENDING_PAYMENT: "Chờ thanh toán VNPAY",
  CONFIRMED: "Đã xác nhận",
  PREPARING: "Đang chế biến",
  READY: "Món sẵn sàng",
  DELIVERING: "Đang giao hàng",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
  DELIVERY_FAILED: "Giao thất bại",
};

const STATUS_PILL: Record<string, string> = {
  PENDING_CONFIRMATION: "bg-amber-50 text-amber-800 border-amber-200",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  PENDING_PAYMENT: "bg-amber-50 text-amber-800 border-amber-200",
  CONFIRMED: "bg-sky-50 text-sky-800 border-sky-200",
  PREPARING: "bg-brand-red-light text-brand-red border-brand-red/20",
  READY: "bg-emerald-50 text-emerald-700 border-emerald-200",
  DELIVERING: "bg-blue-50 text-blue-700 border-blue-200",
  COMPLETED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-red-50 text-red-700 border-red-200",
  DELIVERY_FAILED: "bg-red-50 text-red-700 border-red-200",
};

export default function StaffOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolved = use(params);
  const orderId = resolved.id;

  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("Hết nguyên liệu tươi sống cho món ăn");
  const [customReason, setCustomReason] = useState("");

  const loadOrderDetail = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await ordersApi.adminFindOne(orderId);
      setOrder(data);
    } catch (err: any) {
      console.error("Failed to load order detail:", err);
      setErrorMsg(err.message || "Không thể tải chi tiết đơn hàng");
    } finally {
      setIsLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrderDetail();
  }, [loadOrderDetail]);

  const showNotification = (msg: string, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(null), 5000);
    } else {
      setSuccessMsg(msg);
      setTimeout(() => setSuccessMsg(null), 4000);
    }
  };

  const handleUpdateStatus = async (
    newStatus: string,
    note?: string,
    cancel_reason?: string
  ) => {
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const updated = await ordersApi.adminUpdateStatus(orderId, {
        status: newStatus,
        note: note || `Cập nhật trạng thái: ${STATUS_LABEL[newStatus] || newStatus}`,
        cancel_reason,
      });
      setOrder(updated);
      showNotification(`Đã chuyển trạng thái sang "${STATUS_LABEL[newStatus] || newStatus}".`);
    } catch (err: any) {
      showNotification(err.message || "Không thể chuyển trạng thái đơn hàng", true);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmCancel = async () => {
    const finalReason = cancelReason === "Khác" ? customReason : cancelReason;
    if (!finalReason.trim()) {
      alert("Vui lòng nhập lý do hủy đơn.");
      return;
    }
    await handleUpdateStatus("CANCELLED", `Nhân viên hủy đơn: ${finalReason}`, finalReason);
    setIsCancelModalOpen(false);
    setCustomReason("");
  };

  if (isLoading) {
    return (
      <div className="py-20 text-center text-xs text-neutral-400">
        Đang tải chi tiết đơn hàng...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="py-20 text-center space-y-3">
        <p className="text-sm font-semibold text-neutral-800">Không tìm thấy đơn hàng</p>
        <Link href="/staff/orders">
          <Button variant="primary" size="sm">
            Quay lại danh sách
          </Button>
        </Link>
      </div>
    );
  }

  const isPendingConf =
    order.status === "PENDING_CONFIRMATION" || order.status === "PENDING";
  const statusLabel = STATUS_LABEL[order.status] || order.status;
  const statusCls =
    STATUS_PILL[order.status] || "bg-neutral-100 text-neutral-700 border-neutral-200";

  return (
    <div className="max-w-6xl mx-auto w-full space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/staff/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại danh sách đơn</span>
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold font-mono text-neutral-900">
              #{order.order_code}
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusCls}`}
            >
              {statusLabel}
            </span>
            <span className="text-xs text-neutral-500 inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>{new Date(order.created_at).toLocaleString("vi-VN")}</span>
            </span>
          </div>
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
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span className="font-medium">{errorMsg}</span>
        </div>
      )}

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Items + Cost + Timeline (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* Items Card */}
          <div className="bg-white border border-neutral-200 rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-neutral-900">
                Món ăn trong đơn ({order.items?.length || 0})
              </h2>
              <span className="text-xs text-neutral-500">
                {order.fulfillment_type === "PICKUP" ? "Tự đến lấy" : "Giao tận nơi"}
              </span>
            </div>

            <div className="divide-y divide-neutral-200/75">
              {order.items && order.items.length > 0 ? (
                order.items.map((it, idx) => (
                  <div
                    key={idx}
                    className="px-5 py-3.5 flex items-start justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="font-semibold text-sm text-neutral-900">
                        <span className="font-mono text-brand-red mr-1.5">
                          {it.quantity}×
                        </span>
                        <span>{it.dish_name}</span>
                      </p>
                      {it.variant_name && (
                        <p className="text-neutral-500">Khẩu phần: {it.variant_name}</p>
                      )}
                      {it.options && it.options.length > 0 && (
                        <p className="text-neutral-500">
                          Tùy chọn:{" "}
                          {it.options
                            .map((o) => {
                              const extra = Number(o.extra_price || o.price_adjustment || 0);
                              return extra > 0
                                ? `${o.option_name} (+${formatVND(extra)})`
                                : o.option_name;
                            })
                            .join(", ")}
                        </p>
                      )}
                      {it.note && (
                        <p className="text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded inline-block">
                          Ghi chú: {it.note}
                        </p>
                      )}
                    </div>
                    <span className="font-mono font-semibold text-sm text-neutral-900 shrink-0">
                      {formatVND(
                        Number(
                          it.line_total || it.subtotal || (it.unit_price || 0) * it.quantity || 0
                        )
                      )}
                    </span>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-xs text-neutral-400">
                  Không có dữ liệu món ăn
                </div>
              )}
            </div>

            {/* Cost Summary */}
            <div className="px-5 py-4 bg-neutral-50/70 border-t border-neutral-200">
              <div className="max-w-xs ml-auto space-y-1.5 text-xs text-neutral-600">
                <div className="flex justify-between">
                  <span>Tiền món</span>
                  <span className="font-mono text-neutral-900">
                    {formatVND(Number(order.subtotal || 0))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Phí giao hàng</span>
                  <span className="font-mono text-neutral-900">
                    {formatVND(Number(order.delivery_fee || order.shipping_fee || 0))}
                  </span>
                </div>
                {Number(order.food_discount || order.discount_amount || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Giảm giá món</span>
                    <span className="font-mono">
                      -{formatVND(Number(order.food_discount || order.discount_amount))}
                    </span>
                  </div>
                )}
                {Number(order.shipping_discount || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Giảm phí giao</span>
                    <span className="font-mono">
                      -{formatVND(Number(order.shipping_discount))}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-neutral-200 flex justify-between items-baseline font-bold text-sm text-neutral-900">
                  <span>Tổng cộng</span>
                  <span className="font-mono text-base text-brand-red">
                    {formatVND(Number(order.total_amount || 0))}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Timeline */}
          {order.events && order.events.length > 0 && (
            <div className="bg-white border border-neutral-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
              <h2 className="text-sm font-bold text-neutral-900 flex items-center gap-1.5">
                <History className="w-4 h-4 text-neutral-400" />
                <span>Nhật ký xử lý</span>
              </h2>
              <div className="divide-y divide-neutral-100 text-xs">
                {order.events.map((ev, eIdx) => (
                  <div
                    key={eIdx}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                  >
                    <div>
                      <span className="font-semibold text-neutral-900">
                        {STATUS_LABEL[ev.to_status] || ev.to_status}
                      </span>
                      {ev.from_status && (
                        <span className="text-neutral-400 ml-1.5">
                          ← {STATUS_LABEL[ev.from_status] || ev.from_status}
                        </span>
                      )}
                      {ev.note && (
                        <p className="text-neutral-500 text-[11px] mt-0.5">{ev.note}</p>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-neutral-400 shrink-0">
                      {new Date(ev.created_at).toLocaleTimeString("vi-VN")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Actions + Customer + Payment (4 cols) */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-6">
          {/* Operations Panel */}
          <div className="bg-white border border-neutral-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
            <h2 className="text-sm font-bold text-neutral-900">Thao tác đơn hàng</h2>

            <div className="space-y-2">
              {isPendingConf && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() =>
                    handleUpdateStatus("CONFIRMED", "Lễ tân đã xác nhận đơn hàng")
                  }
                  disabled={actionLoading}
                  className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Tiếp nhận &amp; xác nhận đơn</span>
                </Button>
              )}

              {order.status === "CONFIRMED" && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() =>
                    handleUpdateStatus("PREPARING", "Chuyển đơn xuống bếp chế biến")
                  }
                  disabled={actionLoading}
                  className="w-full h-10 text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  <ChefHat className="w-4 h-4" />
                  <span>Chuyển bếp nấu</span>
                </Button>
              )}

              {order.status === "PREPARING" && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() =>
                    handleUpdateStatus("READY", "Bếp đã chế biến xong món")
                  }
                  disabled={actionLoading}
                  className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Báo đã nấu xong</span>
                </Button>
              )}

              {order.status === "READY" && (
                <>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() =>
                      handleUpdateStatus("DELIVERING", "Bàn giao đơn cho tài xế")
                    }
                    disabled={actionLoading}
                    className="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                  >
                    <Truck className="w-4 h-4" />
                    <span>Bàn giao tài xế</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() =>
                      handleUpdateStatus("COMPLETED", "Khách nhận món tại quầy")
                    }
                    disabled={actionLoading}
                    className="w-full h-10 text-emerald-700 border-emerald-300 hover:bg-emerald-50 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Hoàn tất tại quầy</span>
                  </Button>
                </>
              )}

              {order.status === "DELIVERING" && (
                <>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() =>
                      handleUpdateStatus("COMPLETED", "Giao hàng thành công")
                    }
                    disabled={actionLoading}
                    className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Xác nhận giao thành công</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() =>
                      handleUpdateStatus("DELIVERY_FAILED", "Không liên lạc được khách")
                    }
                    disabled={actionLoading}
                    className="w-full h-9 text-amber-700 border-amber-300 hover:bg-amber-50 text-xs font-medium rounded-lg cursor-pointer"
                  >
                    <AlertCircle className="w-4 h-4" />
                    <span>Báo giao thất bại</span>
                  </Button>
                </>
              )}

              {order.status === "DELIVERY_FAILED" && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() =>
                    handleUpdateStatus("DELIVERING", "Giao lại lần 2")
                  }
                  disabled={actionLoading}
                  className="w-full h-10 text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  <Truck className="w-4 h-4" />
                  <span>Giao lại lần 2</span>
                </Button>
              )}

              {order.status !== "COMPLETED" && order.status !== "CANCELLED" && (
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setIsCancelModalOpen(true)}
                  disabled={actionLoading}
                  className="w-full h-9 text-red-600 border-red-200 hover:bg-red-50 text-xs font-medium rounded-lg cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{isPendingConf ? "Từ chối đơn" : "Hủy đơn hàng"}</span>
                </Button>
              )}

              {(order.status === "COMPLETED" || order.status === "CANCELLED") && (
                <p className="text-xs text-neutral-500">
                  Đơn hàng đã kết thúc, không có thao tác chuyển trạng thái tiếp theo.
                </p>
              )}
            </div>
          </div>

          {/* Customer & Delivery Info */}
          <div className="bg-white border border-neutral-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3 text-xs">
            <h2 className="text-sm font-bold text-neutral-900">Khách hàng &amp; giao nhận</h2>
            <div className="space-y-2">
              <p className="font-semibold text-neutral-900 text-sm">
                {order.recipient_name}
              </p>
              <a
                href={`tel:${order.recipient_phone}`}
                className="font-mono text-brand-red font-semibold inline-flex items-center gap-1.5 hover:underline"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{order.recipient_phone}</span>
              </a>
              <div className="flex items-start gap-1.5 text-neutral-600 pt-1">
                <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
                <span>{order.delivery_address || "Khách tự đến lấy tại cửa hàng"}</span>
              </div>
              {(order.customer_note || order.delivery_note) && (
                <div className="p-2.5 bg-amber-50 border border-amber-200/80 rounded-lg text-amber-900">
                  <span className="font-semibold block text-[11px]">Ghi chú khách hàng</span>
                  <p className="mt-0.5">{order.customer_note || order.delivery_note}</p>
                </div>
              )}
              {order.cancel_reason && (
                <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-red-800">
                  <span className="font-semibold inline-flex items-center gap-1 text-[11px]">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Lý do hủy
                  </span>
                  <p className="mt-0.5">{order.cancel_reason}</p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-neutral-200 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-neutral-500">
                <CreditCard className="w-3.5 h-3.5" />
                <span>Thanh toán</span>
              </span>
              <span
                className={`font-semibold px-2 py-0.5 rounded text-[11px] ${
                  order.payment_status === "PAID"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {order.payment_method === "VNPAY"
                  ? order.payment_status === "PAID"
                    ? "VNPAY · Đã thanh toán"
                    : "VNPAY · Chờ thanh toán"
                  : "COD · Thu tiền mặt"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Cancel Modal */}
      <Modal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        title={`Hủy đơn #${order.order_code}`}
        description="Chọn lý do hủy đơn để lưu nhật ký và thông báo khách hàng."
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsCancelModalOpen(false)}
              disabled={actionLoading}
            >
              Đóng
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleConfirmCancel}
              disabled={actionLoading}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {actionLoading ? "Đang xử lý..." : "Xác nhận hủy"}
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
                  name="modal_cancel_reason"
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

          {order.payment_method === "VNPAY" && order.payment_status === "PAID" && (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px]">
              Đơn đã thanh toán VNPAY. Sau khi hủy, hệ thống sẽ tạo nhật ký hoàn tiền để kế toán xử lý.
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
