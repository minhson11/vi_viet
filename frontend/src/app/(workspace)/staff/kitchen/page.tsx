"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Clock,
  CheckCircle2,
  RefreshCw,
  Flame,
  Volume2,
  VolumeX,
  UtensilsCrossed,
  Truck,
  Store,
} from "lucide-react";
import { kitchenApi, KitchenQueueItem } from "@/features/kitchen/api/kitchen.api";
import { useOrderEvents } from "@/features/orders/hooks/use-order-events";

export default function KitchenPage() {
  const [tickets, setTickets] = useState<KitchenQueueItem[]>([]);
  const [filter, setFilter] = useState<"ALL" | "CONFIRMED" | "PREPARING">("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevTicketCountRef = useRef(0);

  const playKitchenChime = () => {
    if (typeof window === "undefined") return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(659.25, ctx.currentTime);
      osc.frequency.setValueAtTime(987.77, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch {
      // ignore
    }
  };

  const loadQueue = useCallback(
    async (isSilent = false) => {
      if (!isSilent) setIsLoading(true);
      try {
        const list = await kitchenApi.getKitchenQueue();
        setTickets(list);

        if (
          list.length > prevTicketCountRef.current &&
          prevTicketCountRef.current > 0 &&
          soundEnabled
        ) {
          playKitchenChime();
        }
        prevTicketCountRef.current = list.length;
      } catch (err) {
        console.error("Lỗi tải hàng đợi bếp:", err);
      } finally {
        if (!isSilent) setIsLoading(false);
      }
    },
    [soundEnabled]
  );

  useEffect(() => {
    loadQueue();
    // SSE đã đẩy đơn mới tức thì; giữ polling dự phòng 45s phòng khi mạng gián đoạn
    const interval = setInterval(() => loadQueue(true), 45000);
    return () => clearInterval(interval);
  }, [loadQueue]);

  useOrderEvents(
    useCallback(() => {
      loadQueue(true);
    }, [loadQueue])
  );

  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 10000);
    return () => clearInterval(timer);
  }, []);

  const handleStartCooking = async (orderId: string) => {
    setActionLoadingId(orderId);
    try {
      await kitchenApi.startCooking(orderId);
      await loadQueue(true);
    } catch (err) {
      console.error("Lỗi bắt đầu nấu:", err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleFinishCooking = async (orderId: string) => {
    setActionLoadingId(orderId);
    try {
      await kitchenApi.finishCooking(orderId);
      await loadQueue(true);
    } catch (err) {
      console.error("Lỗi hoàn tất nấu:", err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const getElapsedMinutes = (createdAt: string) => {
    const diffMs = Date.now() - new Date(createdAt).getTime();
    return Math.max(0, Math.floor(diffMs / 60000));
  };

  const preparingCount = tickets.filter((t) => t.status === "PREPARING").length;
  const waitingCount = tickets.filter((t) => t.status === "CONFIRMED").length;

  const filteredTickets = tickets.filter((t) => {
    if (filter === "CONFIRMED") return t.status === "CONFIRMED";
    if (filter === "PREPARING") return t.status === "PREPARING";
    return true;
  });

  return (
    <div className="space-y-5 max-w-7xl mx-auto w-full">
      {/* Header & Control Bar */}
      <div className="bg-white border border-neutral-200 rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div>
          <h1 className="text-lg font-bold text-neutral-900 tracking-tight">
            Màn hình Bếp (KDS)
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            {tickets.length} phiếu đang mở · {waitingCount} chờ nấu · {preparingCount} đang nấu
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Segmented Filter */}
          <div className="inline-flex p-0.5 rounded-lg bg-neutral-100 border border-neutral-200 text-xs">
            {(
              [
                { key: "ALL", label: "Tất cả", count: tickets.length },
                { key: "CONFIRMED", label: "Chờ nấu", count: waitingCount },
                { key: "PREPARING", label: "Đang nấu", count: preparingCount },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-1.5 rounded-md font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                  filter === tab.key
                    ? "bg-white text-neutral-900 shadow-2xs"
                    : "text-neutral-500 hover:text-neutral-900"
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] text-neutral-400">
                  {tab.count}
                </span>
              </button>
            ))}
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
            <span className="hidden sm:inline">{soundEnabled ? "Âm báo" : "Tắt âm"}</span>
          </button>

          <button
            type="button"
            onClick={() => loadQueue(false)}
            disabled={isLoading}
            className="h-8 w-8 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-600 inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
            title="Làm mới"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Tickets Grid */}
      {isLoading && tickets.length === 0 ? (
        <div className="py-20 text-center text-xs text-neutral-400 bg-white rounded-xl border border-neutral-200">
          Đang tải hàng đợi bếp...
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl py-16 px-6 text-center space-y-2">
          <UtensilsCrossed className="w-8 h-8 text-neutral-300 mx-auto" />
          <p className="text-sm font-semibold text-neutral-800">
            Không có phiếu bếp nào
          </p>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
            Đơn hàng sau khi được lễ tân xác nhận sẽ tự động xuất hiện tại đây.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredTickets.map((t) => {
            const elapsed = getElapsedMinutes(t.created_at);
            const isUrgent = elapsed >= 20;
            const isWarning = elapsed >= 12 && elapsed < 20;
            const isCooking = t.status === "PREPARING";

            const topBarColor = isUrgent
              ? "bg-red-600"
              : isCooking
                ? "bg-brand-red"
                : "bg-amber-500";

            return (
              <div
                key={t.id}
                className="bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col justify-between shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
              >
                <div>
                  {/* Color Accent Strip */}
                  <div className={`h-1.5 w-full ${topBarColor}`} />

                  <div className="p-4 space-y-3.5">
                    {/* Ticket Header */}
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-neutral-200/80">
                      <div>
                        <span className="font-mono font-bold text-base text-neutral-900 block">
                          #{t.order_code}
                        </span>
                        <span className="text-[11px] text-neutral-500 inline-flex items-center gap-1 mt-0.5">
                          {t.fulfillment_type === "DELIVERY" ? (
                            <>
                              <Truck className="w-3 h-3" />
                              <span>Giao tận nơi</span>
                            </>
                          ) : (
                            <>
                              <Store className="w-3 h-3" />
                              <span>Tại quán</span>
                            </>
                          )}
                        </span>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            isCooking
                              ? "bg-brand-red-light text-brand-red"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {isCooking ? "Đang nấu" : "Chờ nấu"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold ${
                            isUrgent
                              ? "text-red-600"
                              : isWarning
                                ? "text-amber-600"
                                : "text-neutral-500"
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>{elapsed} phút</span>
                        </span>
                      </div>
                    </div>

                    {/* Customer Note */}
                    {t.customer_note && (
                      <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">
                          Ghi chú đơn
                        </span>
                        <p className="font-medium mt-0.5">{t.customer_note}</p>
                      </div>
                    )}

                    {/* Dish Items */}
                    <div className="divide-y divide-neutral-100">
                      {t.items.map((it, idx) => (
                        <div key={idx} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-bold text-neutral-900 leading-snug">
                              {it.dish_name}
                            </span>
                            <span className="font-mono font-bold text-sm text-brand-red bg-brand-red-light px-2 py-0.5 rounded-md shrink-0">
                              ×{it.quantity}
                            </span>
                          </div>

                          {it.variant_name && (
                            <p className="text-xs text-neutral-600">
                              Khẩu phần: <span className="font-medium text-neutral-800">{it.variant_name}</span>
                            </p>
                          )}

                          {it.options && it.options.length > 0 && (
                            <p className="text-[11px] text-neutral-500 leading-relaxed">
                              + {it.options.map((o) => o.option_name).join(", ")}
                            </p>
                          )}

                          {it.note && (
                            <p className="text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200/80 px-2 py-1 rounded">
                              Ghi chú món: {it.note}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Action Button */}
                <div className="p-3 border-t border-neutral-200/80 bg-neutral-50/70">
                  {!isCooking ? (
                    <Button
                      variant="primary"
                      size="md"
                      className="w-full h-10 text-xs font-bold text-white rounded-lg cursor-pointer"
                      onClick={() => handleStartCooking(t.id)}
                      disabled={actionLoadingId === t.id}
                    >
                      <Flame className="w-4 h-4" />
                      <span>
                        {actionLoadingId === t.id ? "Đang cập nhật..." : "Bắt đầu nấu"}
                      </span>
                    </Button>
                  ) : (
                    <Button
                      variant="herb"
                      size="md"
                      className="w-full h-10 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                      onClick={() => handleFinishCooking(t.id)}
                      disabled={actionLoadingId === t.id}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {actionLoadingId === t.id ? "Đang cập nhật..." : "Hoàn tất chế biến"}
                      </span>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
