"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AdminHeader } from "@/components/layout/admin-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ordersApi, Order } from "@/features/orders/api/orders.api";
import {
  reportsApi,
  ReportSummaryResponse,
  TopDishesResponse,
} from "@/features/reports/api/reports.api";
import {
  Plus,
  ShoppingBag,
  ChefHat,
  TrendingUp,
  ArrowRight,
  Users,
  Star,
  RefreshCw,
  Utensils,
  CreditCard,
  Banknote,
} from "lucide-react";
import { formatVND } from "@/lib/utils/currency";

type RangeDays = 7 | 14 | 30;
type ChartMetric = "revenue" | "orders";

function formatCompactVND(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}tr`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  return String(value);
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function AdminDashboardPage() {
  const [rangeDays, setRangeDays] = useState<RangeDays>(7);
  const [chartMetric, setChartMetric] = useState<ChartMetric>("revenue");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const [summary, setSummary] = useState<ReportSummaryResponse | null>(null);
  const [topDishes, setTopDishes] = useState<TopDishesResponse["items"]>([]);
  const [dishCount, setDishCount] = useState<number>(0);
  const [categoryCount, setCategoryCount] = useState<number>(0);
  const [kitchenCount, setKitchenCount] = useState<number>(0);
  const [customerCount, setCustomerCount] = useState<number>(0);
  const [averageRating, setAverageRating] = useState<string>("5.0");
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadDashboard = useCallback(async (days: RangeDays) => {
    setIsLoading(true);
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - (days - 1));
    const params = { from: toIsoDate(from), to: toIsoDate(to) };

    try {
      const [summaryRes, topDishesRes, kpisRes, ordersRes] =
        await Promise.allSettled([
          reportsApi.getSummary(params),
          reportsApi.getTopDishes({ ...params, limit: 5 }),
          reportsApi.getDashboardKpis(),
          ordersApi.adminFindAll({ limit: 6 }),
        ]);

      if (summaryRes.status === "fulfilled") setSummary(summaryRes.value);
      if (topDishesRes.status === "fulfilled") {
        setTopDishes(topDishesRes.value.items || []);
      }
      if (kpisRes.status === "fulfilled" && kpisRes.value) {
        setCategoryCount(kpisRes.value.category_count);
        setDishCount(kpisRes.value.dish_count);
        setKitchenCount(kpisRes.value.kitchen_queue_count);
        setCustomerCount(kpisRes.value.customer_count);
        setAverageRating(Number(kpisRes.value.average_rating).toFixed(1));
      }
      if (ordersRes.status === "fulfilled") {
        setRecentOrders((ordersRes.value.items || []).slice(0, 6));
      }
    } catch (err) {
      console.error("Failed to load dashboard:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(rangeDays);
  }, [rangeDays, loadDashboard]);

  // Chuẩn hóa chuỗi ngày đầy đủ cho biểu đồ (điền 0 cho những ngày không có đơn)
  const chartPoints = useMemo(() => {
    const rawMap = new Map<string, { revenue: number; orders: number }>();
    (summary?.daily_revenue || []).forEach((d) => {
      rawMap.set(d.date.slice(0, 10), {
        revenue: Number(d.revenue || 0),
        orders: Number(d.order_count || 0),
      });
    });

    const points: Array<{
      date: string;
      label: string;
      revenue: number;
      orders: number;
    }> = [];
    const today = new Date();
    for (let i = rangeDays - 1; i >= 0; i--) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - i);
      const iso = toIsoDate(dt);
      const found = rawMap.get(iso);
      points.push({
        date: iso,
        label: `${dt.getDate()}/${dt.getMonth() + 1}`,
        revenue: found?.revenue ?? 0,
        orders: found?.orders ?? 0,
      });
    }
    return points;
  }, [summary, rangeDays]);

  // SVG Chart Geometry
  const svgWidth = 680;
  const svgHeight = 230;
  const padLeft = 52;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const metricValues = chartPoints.map((p) =>
    chartMetric === "revenue" ? p.revenue : p.orders
  );
  const rawMax = Math.max(...metricValues, 0);
  const maxVal =
    chartMetric === "revenue"
      ? Math.max(rawMax, 100_000)
      : Math.max(rawMax, 5);

  const coords = chartPoints.map((p, idx) => {
    const val = chartMetric === "revenue" ? p.revenue : p.orders;
    const x =
      chartPoints.length > 1
        ? padLeft + (idx / (chartPoints.length - 1)) * plotW
        : padLeft + plotW / 2;
    const y = padTop + plotH - (val / maxVal) * plotH;
    return { x, y, val, point: p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : "";

  // Donut chart for order status breakdown
  const totalOrders = summary?.orders.total || 0;
  const completedOrders = summary?.orders.completed || 0;
  const pendingOrders = summary?.orders.pending || 0;
  const cancelledOrders = summary?.orders.cancelled || 0;
  const completionRate =
    totalOrders > 0 ? Math.round((completedOrders / totalOrders) * 100) : 0;

  const donutRadius = 52;
  const donutCirc = 2 * Math.PI * donutRadius;
  const donutSegments = useMemo(() => {
    if (totalOrders === 0) return [];
    const items = [
      { key: "completed", label: "Hoàn thành", value: completedOrders, color: "#10b981" },
      { key: "pending", label: "Đang xử lý", value: pendingOrders, color: "#f59e0b" },
      { key: "cancelled", label: "Đã hủy", value: cancelledOrders, color: "#ef4444" },
    ];
    let offset = 0;
    return items.map((item) => {
      const length = (item.value / totalOrders) * donutCirc;
      const seg = { ...item, length, offset };
      offset += length;
      return seg;
    });
  }, [totalOrders, completedOrders, pendingOrders, cancelledOrders, donutCirc]);

  // Payment method split
  const vnpayCount = summary?.payment_methods.vnpay.count || 0;
  const codCount = summary?.payment_methods.cod.count || 0;
  const payTotal = vnpayCount + codCount;
  const vnpayPct = payTotal > 0 ? Math.round((vnpayCount / payTotal) * 100) : 0;
  const codPct = payTotal > 0 ? 100 - vnpayPct : 0;

  const maxTopSold = Math.max(...topDishes.map((d) => d.totalSold), 1);

  const getOrderStatusBadge = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return <Badge variant="success" size="sm">Hoàn thành</Badge>;
      case "PREPARING":
      case "COOKING":
        return <Badge variant="warning" size="sm">Đang nấu</Badge>;
      case "DELIVERING":
        return <Badge variant="brand" size="sm">Đang giao</Badge>;
      case "CANCELLED":
        return <Badge variant="danger" size="sm">Đã hủy</Badge>;
      case "PENDING_CONFIRMATION":
        return <Badge variant="warning" size="sm">Chờ xác nhận</Badge>;
      case "CONFIRMED":
        return <Badge variant="info" size="sm">Đã xác nhận</Badge>;
      default:
        return <Badge variant="neutral" size="sm">{status}</Badge>;
    }
  };

  return (
    <>
      <AdminHeader
        title="Tổng quan kinh doanh"
        subtitle="Theo dõi doanh thu, đơn hàng, hiệu suất bếp và món bán chạy theo thời gian thực"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex p-0.5 rounded-lg bg-surface border border-border">
              {([7, 14, 30] as RangeDays[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setRangeDays(d)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    rangeDays === d
                      ? "bg-brand-red text-white"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {d} ngày
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => loadDashboard(rangeDays)}
              disabled={isLoading}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            </Button>

            <Link href="/admin/menu/new">
              <Button variant="primary" size="sm">
                <Plus className="w-4 h-4" />
                <span>Tạo món mới</span>
              </Button>
            </Link>
          </div>
        }
      />

      <div className="p-6 space-y-6 bg-[#faf7f5] min-h-[calc(100vh-4rem)]">
        {/* 1. KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-border/80 rounded-xl p-5 shadow-2xs flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink-muted">
                Doanh thu ({rangeDays} ngày)
              </p>
              <h3 className="text-2xl font-bold text-brand-red font-mono mt-1.5 truncate">
                {isLoading
                  ? "..."
                  : formatVND(summary?.financial.total_revenue || 0)}
              </h3>
              <p className="text-[11px] text-ink-muted mt-1.5">
                AOV:{" "}
                <span className="font-mono font-semibold text-ink">
                  {formatVND(summary?.financial.average_order_value || 0)}
                </span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-brand-red-light text-brand-red flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white border border-border/80 rounded-xl p-5 shadow-2xs flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink-muted">
                Tổng đơn hàng ({rangeDays} ngày)
              </p>
              <h3 className="text-2xl font-bold text-ink font-mono mt-1.5">
                {isLoading ? "..." : totalOrders}
              </h3>
              <p className="text-[11px] text-emerald-700 font-medium mt-1.5">
                Hoàn thành {completionRate}% · {pendingOrders} đang xử lý
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white border border-border/80 rounded-xl p-5 shadow-2xs flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink-muted">
                Bếp KDS &amp; Thực đơn
              </p>
              <h3 className="text-2xl font-bold text-ink font-mono mt-1.5">
                {isLoading ? "..." : `${kitchenCount} đơn`}
              </h3>
              <p className="text-[11px] text-ink-muted mt-1.5">
                {dishCount} món · {categoryCount} danh mục
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <ChefHat className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white border border-border/80 rounded-xl p-5 shadow-2xs flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink-muted">
                Khách hàng &amp; Đánh giá
              </p>
              <h3 className="text-2xl font-bold text-ink font-mono mt-1.5">
                {isLoading ? "..." : customerCount}
              </h3>
              <p className="text-[11px] text-ink-muted mt-1.5 flex items-center gap-1">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                <span className="font-semibold text-ink">{averageRating}/5.0</span>
                <span>· +{summary?.customers.new_registered || 0} mới</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* 2. Charts Row: Revenue/Order Trend (8 cols) + Status Donut & Payment Split (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Trend Chart */}
          <div className="lg:col-span-8 bg-white border border-border/80 rounded-xl p-5 shadow-2xs flex flex-col justify-between space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-ink">
                  Biểu đồ {chartMetric === "revenue" ? "doanh thu" : "số đơn hàng"} {rangeDays} ngày qua
                </h2>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Di chuột vào các điểm trên biểu đồ để xem chi tiết từng ngày
                </p>
              </div>

              <div className="inline-flex p-0.5 rounded-lg bg-[#faf7f5] border border-border">
                <button
                  type="button"
                  onClick={() => setChartMetric("revenue")}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    chartMetric === "revenue"
                      ? "bg-brand-red text-white"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Doanh thu
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric("orders")}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    chartMetric === "orders"
                      ? "bg-brand-red text-white"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Số đơn
                </button>
              </div>
            </div>

            <div className="relative w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-56 sm:h-64 overflow-visible"
                role="img"
                aria-label="Biểu đồ thống kê theo ngày"
              >
                <defs>
                  <linearGradient id="dashAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#b72e24" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#b72e24" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal Gridlines & Y labels */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = padTop + plotH * (1 - ratio);
                  const tickVal = Math.round(maxVal * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke="#e5e0dc"
                        strokeDasharray={ratio === 0 ? undefined : "3 3"}
                        strokeWidth={1}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        fontSize="10"
                        fill="#78716c"
                        className="font-mono"
                      >
                        {chartMetric === "revenue"
                          ? formatCompactVND(tickVal)
                          : tickVal}
                      </text>
                    </g>
                  );
                })}

                {/* Area fill & Line */}
                {areaPath && <path d={areaPath} fill="url(#dashAreaGrad)" />}
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#b72e24"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Hover vertical guide */}
                {hoveredIdx !== null && coords[hoveredIdx] && (
                  <line
                    x1={coords[hoveredIdx].x}
                    y1={padTop}
                    x2={coords[hoveredIdx].x}
                    y2={padTop + plotH}
                    stroke="#b72e24"
                    strokeOpacity={0.35}
                    strokeDasharray="3 3"
                  />
                )}

                {/* Data points & X axis labels */}
                {coords.map((c, idx) => {
                  const showLabel =
                    rangeDays <= 7 ||
                    idx === 0 ||
                    idx === coords.length - 1 ||
                    idx % (rangeDays === 14 ? 2 : 5) === 0;
                  const isHovered = hoveredIdx === idx;
                  return (
                    <g
                      key={c.point.date}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="cursor-pointer"
                    >
                      {/* Invisible wider hit zone */}
                      <rect
                        x={c.x - 14}
                        y={padTop}
                        width={28}
                        height={plotH}
                        fill="transparent"
                      />
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={isHovered ? 5.5 : rangeDays <= 14 ? 3.5 : 2.5}
                        fill={isHovered ? "#b72e24" : "#ffffff"}
                        stroke="#b72e24"
                        strokeWidth={2}
                      />
                      {showLabel && (
                        <text
                          x={c.x}
                          y={svgHeight - 8}
                          textAnchor="middle"
                          fontSize="10"
                          fill={isHovered ? "#1c1917" : "#78716c"}
                          fontWeight={isHovered ? "700" : "500"}
                        >
                          {c.point.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Floating Tooltip */}
              {hoveredIdx !== null && coords[hoveredIdx] && (
                <div className="mt-2 px-3 py-2 rounded-lg bg-[#1c1917] text-white text-xs flex items-center justify-between gap-4">
                  <span className="font-semibold">
                    Ngày {coords[hoveredIdx].point.label}
                  </span>
                  <div className="flex items-center gap-4 font-mono">
                    <span>
                      Doanh thu:{" "}
                      <strong className="text-amber-300">
                        {formatVND(coords[hoveredIdx].point.revenue)}
                      </strong>
                    </span>
                    <span>
                      Đơn hàng:{" "}
                      <strong>{coords[hoveredIdx].point.orders}</strong>
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Order Status Donut & Payment Method Split */}
          <div className="lg:col-span-4 bg-white border border-border/80 rounded-xl p-5 shadow-2xs flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink">Tỷ lệ trạng thái đơn</h2>
                <Link
                  href="/admin/reports"
                  className="text-[11px] font-semibold text-brand-red hover:underline"
                >
                  Báo cáo chi tiết →
                </Link>
              </div>

              <div className="flex items-center gap-5">
                <div className="relative w-32 h-32 shrink-0">
                  <svg viewBox="0 0 130 130" className="w-full h-full -rotate-90">
                    <circle
                      cx="65"
                      cy="65"
                      r={donutRadius}
                      fill="none"
                      stroke="#f1ece8"
                      strokeWidth="14"
                    />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.key}
                        cx="65"
                        cy="65"
                        r={donutRadius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="14"
                        strokeDasharray={`${seg.length} ${donutCirc - seg.length}`}
                        strokeDashoffset={-seg.offset}
                      />
                    ))}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-lg font-bold font-mono text-ink leading-none">
                      {totalOrders}
                    </span>
                    <span className="text-[10px] text-ink-muted mt-0.5">
                      tổng đơn
                    </span>
                  </div>
                </div>

                <div className="flex-1 space-y-2 text-xs">
                  {[
                    { label: "Hoàn thành", value: completedOrders, dot: "bg-emerald-500" },
                    { label: "Đang xử lý", value: pendingOrders, dot: "bg-amber-500" },
                    { label: "Đã hủy", value: cancelledOrders, dot: "bg-red-500" },
                  ].map((item) => {
                    const pct =
                      totalOrders > 0
                        ? Math.round((item.value / totalOrders) * 100)
                        : 0;
                    return (
                      <div key={item.label} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-ink-muted">
                          <span className={`w-2.5 h-2.5 rounded-full ${item.dot}`} />
                          <span>{item.label}</span>
                        </span>
                        <span className="font-mono font-semibold text-ink">
                          {item.value}{" "}
                          <span className="text-[10px] text-ink-muted">({pct}%)</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Payment Method Breakdown */}
            <div className="pt-4 border-t border-border/60 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-ink">Phương thức thanh toán</span>
                <span className="text-[11px] text-ink-muted">{payTotal} giao dịch</span>
              </div>

              <div className="h-2.5 w-full rounded-full bg-[#f1ece8] overflow-hidden flex">
                <div
                  className="bg-brand-red h-full transition-all"
                  style={{ width: `${vnpayPct}%` }}
                  title={`VNPAY: ${vnpayPct}%`}
                />
                <div
                  className="bg-emerald-500 h-full transition-all"
                  style={{ width: `${codPct}%` }}
                  title={`COD: ${codPct}%`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-lg bg-[#faf7f5] border border-border/60">
                  <span className="flex items-center gap-1 text-ink-muted font-medium">
                    <CreditCard className="w-3 h-3 text-brand-red" />
                    VNPAY ({vnpayPct}%)
                  </span>
                  <span className="font-mono font-bold text-ink block mt-0.5">
                    {formatVND(summary?.payment_methods.vnpay.revenue || 0)}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-[#faf7f5] border border-border/60">
                  <span className="flex items-center gap-1 text-ink-muted font-medium">
                    <Banknote className="w-3 h-3 text-emerald-600" />
                    COD ({codPct}%)
                  </span>
                  <span className="font-mono font-bold text-ink block mt-0.5">
                    {formatVND(summary?.payment_methods.cod.revenue || 0)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Bottom Row: Recent Orders (7 cols) & Top Selling Dishes (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Recent Orders */}
          <div className="lg:col-span-7 bg-white border border-border/80 rounded-xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <h3 className="text-sm font-bold text-ink">Đơn hàng gần đây</h3>
              <Link
                href="/staff/orders"
                className="text-xs font-semibold text-brand-red hover:underline flex items-center gap-1"
              >
                <span>Xem tất cả</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {isLoading ? (
              <div className="py-10 text-center text-xs text-ink-muted">
                Đang tải đơn hàng...
              </div>
            ) : recentOrders.length === 0 ? (
              <div className="py-10 text-center text-xs text-ink-muted">
                Chưa có đơn hàng nào
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[11px] font-semibold text-ink-muted border-b border-border/60">
                    <tr>
                      <th className="py-2 pr-3">Mã đơn</th>
                      <th className="py-2 px-2">Khách nhận</th>
                      <th className="py-2 px-2">Tổng tiền</th>
                      <th className="py-2 px-2">Thanh toán</th>
                      <th className="py-2 pl-2 text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {recentOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-[#faf7f5]">
                        <td className="py-2.5 pr-3 font-mono font-bold text-brand-red whitespace-nowrap">
                          {o.order_code}
                        </td>
                        <td className="py-2.5 px-2 font-medium text-ink truncate max-w-[140px]">
                          {o.recipient_name}
                        </td>
                        <td className="py-2.5 px-2 font-mono font-semibold text-ink whitespace-nowrap">
                          {formatVND(Number(o.total_amount || 0))}
                        </td>
                        <td className="py-2.5 px-2">
                          <span className="px-2 py-0.5 rounded bg-[#faf7f5] border border-border text-[10px] font-semibold text-ink">
                            {o.payment_method === "VNPAY" ? "VNPAY" : "COD"}
                          </span>
                        </td>
                        <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                          {getOrderStatusBadge(o.status)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Top Selling Dishes */}
          <div className="lg:col-span-5 bg-white border border-border/80 rounded-xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <h3 className="text-sm font-bold text-ink">
                Top món bán chạy ({rangeDays} ngày)
              </h3>
              <Link
                href="/admin/menu"
                className="text-xs font-semibold text-brand-red hover:underline flex items-center gap-1"
              >
                <span>Thực đơn</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {isLoading ? (
              <div className="py-10 text-center text-xs text-ink-muted">
                Đang tải thống kê món...
              </div>
            ) : topDishes.length === 0 ? (
              <div className="py-10 text-center text-xs text-ink-muted">
                Chưa có dữ liệu bán hàng trong kỳ này
              </div>
            ) : (
              <div className="space-y-3.5">
                {topDishes.map((dish, idx) => {
                  const pct = Math.max(
                    8,
                    Math.round((dish.totalSold / maxTopSold) * 100)
                  );
                  return (
                    <div key={dish.dishId} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-5 text-xs font-mono font-bold text-ink-muted shrink-0">
                            #{idx + 1}
                          </span>
                          <div className="w-9 h-9 rounded-lg overflow-hidden border border-border/70 bg-[#faf7f5] shrink-0 flex items-center justify-center">
                            {dish.coverUrl ? (
                              <img
                                src={dish.coverUrl}
                                alt={dish.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Utensils className="w-4 h-4 text-ink-light" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-ink truncate">
                              {dish.name}
                            </p>
                            <p className="text-[11px] text-ink-muted">
                              Đã bán <strong className="text-ink">{dish.totalSold}</strong> phần
                            </p>
                          </div>
                        </div>

                        <span className="text-xs font-mono font-bold text-brand-red shrink-0">
                          {formatVND(dish.revenue)}
                        </span>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-[#f1ece8] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-brand-red/80"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
