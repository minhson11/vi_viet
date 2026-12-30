"use client";

import React, { useEffect, useState } from "react";
import { AdminHeader } from "@/components/layout/admin-header";
import {
  Save,
  CheckCircle2,
  Clock,
  Truck,
  Store,
  AlertCircle,
  RefreshCw,
  MapPin,
  Plus,
  Trash2,
  LocateFixed,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { storeSettingsApi } from "@/features/admin-settings/api/store-settings.api";
import {
  DEFAULT_BRANCHES,
  DEFAULT_DELIVERY_RULES,
  StoreBranch,
  geocodeAddress,
  normalizeDeliveryRules,
  reverseGeocodeCoords,
} from "@/features/admin-settings/utils/delivery-pricing";
import { formatVND } from "@/lib/utils/currency";

export default function AdminSettingsPage() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [acceptingOrders, setAcceptingOrders] = useState(true);
  const [paymentTimeout, setPaymentTimeout] = useState(15);

  // Giờ hoạt động
  const [openWeekdays, setOpenWeekdays] = useState("07:00 - 22:00");
  const [openWeekends, setOpenWeekends] = useState("06:30 - 23:00");

  // Quy chuẩn giao hàng chuẩn ShopeeFood
  const [baseFee, setBaseFee] = useState(DEFAULT_DELIVERY_RULES.base_fee);
  const [baseDistanceKm, setBaseDistanceKm] = useState(
    DEFAULT_DELIVERY_RULES.base_distance_km
  );
  const [freeDistanceKm, setFreeDistanceKm] = useState(
    DEFAULT_DELIVERY_RULES.free_distance_km
  );
  const [perKmFee, setPerKmFee] = useState(DEFAULT_DELIVERY_RULES.per_km_fee);
  const [peakHourEnabled, setPeakHourEnabled] = useState(
    DEFAULT_DELIVERY_RULES.peak_hour_enabled
  );
  const [peakHourSurcharge, setPeakHourSurcharge] = useState(
    DEFAULT_DELIVERY_RULES.peak_hour_surcharge
  );
  const [smallOrderThreshold, setSmallOrderThreshold] = useState(
    DEFAULT_DELIVERY_RULES.small_order_threshold
  );
  const [smallOrderFee, setSmallOrderFee] = useState(
    DEFAULT_DELIVERY_RULES.small_order_fee
  );
  const [freeShipThreshold, setFreeShipThreshold] = useState(
    DEFAULT_DELIVERY_RULES.free_shipping_threshold
  );
  const [maxDistanceKm, setMaxDistanceKm] = useState(
    DEFAULT_DELIVERY_RULES.max_distance_km
  );

  // Danh sách nhiều cơ sở
  const [branches, setBranches] = useState<StoreBranch[]>(DEFAULT_BRANCHES);
  const [locatingBranchId, setLocatingBranchId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (type: "success" | "error", text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      const s = await storeSettingsApi.getSettings();
      if (s) {
        setName(s.name || "");
        setPhone(s.phone || "");
        setAddress(s.address || "");
        setAcceptingOrders(s.accepting_orders ?? true);
        setPaymentTimeout(s.payment_timeout_minutes || 15);

        if (s.opening_hours) {
          setOpenWeekdays(
            (s.opening_hours as any).monday_friday || "07:00 - 22:00"
          );
          setOpenWeekends(
            (s.opening_hours as any).saturday_sunday || "06:30 - 23:00"
          );
        }

        const normalized = normalizeDeliveryRules(s.delivery_rules);
        setBaseFee(normalized.base_fee);
        setBaseDistanceKm(normalized.base_distance_km);
        setFreeDistanceKm(normalized.free_distance_km);
        setPerKmFee(normalized.per_km_fee);
        setPeakHourEnabled(normalized.peak_hour_enabled);
        setPeakHourSurcharge(normalized.peak_hour_surcharge);
        setSmallOrderThreshold(normalized.small_order_threshold);
        setSmallOrderFee(normalized.small_order_fee);
        setFreeShipThreshold(normalized.free_shipping_threshold);
        setMaxDistanceKm(normalized.max_distance_km);
        setBranches(
          normalized.branches.length > 0
            ? normalized.branches
            : [
                {
                  ...DEFAULT_BRANCHES[0],
                  address: s.address || DEFAULT_BRANCHES[0].address,
                  phone: s.phone || DEFAULT_BRANCHES[0].phone,
                },
              ]
        );
      }
    } catch (err) {
      console.error("Failed to load store settings:", err);
      showToast("error", "Không thể tải cấu hình cửa hàng.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleAddBranch = () => {
    const nextIdx = branches.length + 1;
    setBranches((prev) => [
      ...prev,
      {
        id: `branch-${Date.now()}`,
        name: `Cơ sở ${nextIdx}`,
        address: "",
        phone: phone || "",
        latitude: 10.776889,
        longitude: 106.700806,
        is_active: true,
      },
    ]);
  };

  const handleUpdateBranch = (
    id: string,
    patch: Partial<StoreBranch>
  ) => {
    setBranches((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...patch } : b))
    );
  };

  const handleRemoveBranch = (id: string) => {
    setBranches((prev) => prev.filter((b) => b.id !== id));
  };

  const handleGeocodeBranch = async (branch: StoreBranch) => {
    if (!branch.address.trim()) {
      showToast("error", "Vui lòng nhập địa chỉ cơ sở trước khi tìm tọa độ.");
      return;
    }
    setLocatingBranchId(branch.id);
    try {
      const result = await geocodeAddress(branch.address);
      if (!result) {
        showToast("error", "Không tìm thấy tọa độ cho địa chỉ này. Hãy nhập chi tiết hơn.");
        return;
      }
      handleUpdateBranch(branch.id, {
        latitude: Number(result.latitude.toFixed(6)),
        longitude: Number(result.longitude.toFixed(6)),
      });
      showToast("success", `Đã định vị "${branch.name}" tại: ${result.displayName}`);
    } catch {
      showToast("error", "Lỗi khi tra cứu tọa độ từ bản đồ.");
    } finally {
      setLocatingBranchId(null);
    }
  };

  const handleUseCurrentLocationForBranch = (branch: StoreBranch) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast("error", "Trình duyệt không hỗ trợ định vị GPS.");
      return;
    }
    setLocatingBranchId(branch.id);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const resolvedAddr = await reverseGeocodeCoords(lat, lng).catch(() => null);
        handleUpdateBranch(branch.id, {
          latitude: lat,
          longitude: lng,
          ...(resolvedAddr && !branch.address.trim() ? { address: resolvedAddr } : {}),
        });
        showToast("success", `Đã cập nhật vị trí GPS cho "${branch.name}".`);
        setLocatingBranchId(null);
      },
      () => {
        showToast("error", "Không thể lấy vị trí hiện tại. Vui lòng cấp quyền vị trí.");
        setLocatingBranchId(null);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const cleanedBranches = branches.map((b, idx) => ({
        id: b.id || `branch-${idx + 1}`,
        name: b.name.trim() || `Cơ sở ${idx + 1}`,
        address: b.address.trim(),
        phone: b.phone?.trim() || "",
        latitude: Number(b.latitude),
        longitude: Number(b.longitude),
        is_active: b.is_active !== false,
      }));

      await storeSettingsApi.updateSettings({
        name,
        phone,
        address,
        accepting_orders: acceptingOrders,
        payment_timeout_minutes: Number(paymentTimeout),
        opening_hours: {
          monday_friday: openWeekdays,
          saturday_sunday: openWeekends,
        },
        delivery_rules: {
          base_fee: Number(baseFee),
          base_distance_km: Number(baseDistanceKm),
          free_distance_km: Number(freeDistanceKm),
          per_km_fee: Number(perKmFee),
          peak_hour_enabled: peakHourEnabled,
          peak_hour_surcharge: Number(peakHourSurcharge),
          small_order_threshold: Number(smallOrderThreshold),
          small_order_fee: Number(smallOrderFee),
          free_shipping_threshold: Number(freeShipThreshold),
          max_distance_km: Number(maxDistanceKm),
          branches: cleanedBranches,
        },
      });
      setBranches(cleanedBranches);
      showToast("success", "Đã lưu thành công cấu hình hệ thống vào cơ sở dữ liệu!");
    } catch (err: any) {
      console.error("Failed to update store settings:", err);
      showToast("error", err?.message || "Lỗi khi lưu cấu hình.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <AdminHeader
        title="Cấu hình Hệ thống & Bếp Mẹ"
        subtitle="Thông số vận hành, danh sách cơ sở, bảng giá giao hàng theo khoảng cách và thời hạn VNPAY"
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadSettings} disabled={isLoading}>
              <RefreshCw className={`w-4 h-4 mr-1 ${isLoading ? "animate-spin" : ""}`} />
              <span>Làm mới</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSave}
              disabled={isSaving || isLoading}
            >
              <Save className="w-4 h-4 mr-1.5" />
              <span>{isSaving ? "Đang lưu..." : "Lưu cấu hình"}</span>
            </Button>
          </div>
        }
      />

      <div className="p-6 max-w-5xl space-y-6">
        {toastMessage && (
          <div
            className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-semibold ${
              toastMessage.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            {toastMessage.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          {/* Card 1: Thông tin cơ bản */}
          <div className="bg-surface border border-border rounded-xl p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Store className="w-5 h-5 text-brand-red" />
              <h2 className="text-sm font-bold text-ink uppercase tracking-wider">
                1. Thông tin Bếp Trung Tâm & Nhận Đơn
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Tên thương hiệu nhà hàng
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Vị Việt - Bếp Mẹ Truyền Thống"
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-sm text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Hotline đặt món & CSKH
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0901234567"
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-sm font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                Địa chỉ bếp trung tâm
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Số 18 Phố Ẩm Thực, Quận Cầu Giấy, Hà Nội"
                className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-sm text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
              />
            </div>

            <div className="p-4 bg-surface-hover/50 rounded-xl border border-border flex items-center justify-between gap-4">
              <div>
                <h4 className="font-bold text-sm text-ink">
                  Trạng thái mở cửa nhận đơn trực tuyến
                </h4>
                <p className="text-xs text-ink-muted mt-0.5">
                  Khi tạm ngưng, khách hàng trên storefront sẽ nhận được thông báo bếp tạm nghỉ nhận đơn mới.
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={acceptingOrders}
                  onChange={(e) => setAcceptingOrders(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-border peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600" />
              </label>
            </div>
          </div>

          {/* Card 2: Thời gian hoạt động & Thanh toán */}
          <div className="bg-surface border border-border rounded-xl p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Clock className="w-5 h-5 text-brand-red" />
              <h2 className="text-sm font-bold text-ink uppercase tracking-wider">
                2. Giờ Hoạt Động & Thời Hạn Thanh Toán
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Thứ Hai - Thứ Sáu
                </label>
                <input
                  type="text"
                  value={openWeekdays}
                  onChange={(e) => setOpenWeekdays(e.target.value)}
                  placeholder="07:00 - 22:00"
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Thứ Bảy - Chủ Nhật
                </label>
                <input
                  type="text"
                  value={openWeekends}
                  onChange={(e) => setOpenWeekends(e.target.value)}
                  placeholder="06:30 - 23:00"
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Thời hạn thanh toán VNPAY (phút)
                </label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={paymentTimeout}
                  onChange={(e) => setPaymentTimeout(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>
            </div>
          </div>

          {/* Card 3: Quy chuẩn giao hàng chuẩn ShopeeFood */}
          <div className="bg-surface border border-border rounded-xl p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Truck className="w-5 h-5 text-brand-red" />
              <div>
                <h2 className="text-sm font-bold text-ink uppercase tracking-wider">
                  3. Biểu Phí Giao Hàng Chuẩn ShopeeFood
                </h2>
                <p className="text-[11px] text-ink-muted">
                  Phí cơ bản cho quãng đường đầu + phí mỗi km tiếp theo + phụ phí giờ cao điểm &amp; đơn nhỏ (tính từ cơ sở gần nhất).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Phí cơ bản (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={baseFee}
                  onChange={(e) => setBaseFee(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Quãng đường cơ bản (km đầu)
                </label>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={baseDistanceKm}
                  onChange={(e) => setBaseDistanceKm(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Phí mỗi km tiếp theo (VNĐ/km)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={perKmFee}
                  onChange={(e) => setPerKmFee(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Miễn phí dưới (km, 0 = tắt)
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={freeDistanceKm}
                  onChange={(e) => setFreeDistanceKm(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Ngưỡng Freeship theo đơn (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={freeShipThreshold}
                  onChange={(e) => setFreeShipThreshold(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Bán kính giao tối đa (km)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxDistanceKm}
                  onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>
            </div>

            {/* Phụ phí giờ cao điểm & đơn hàng nhỏ */}
            <div className="pt-3 border-t border-border/70 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div className="p-3 bg-surface-hover/40 rounded-xl border border-border space-y-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={peakHourEnabled}
                    onChange={(e) => setPeakHourEnabled(e.target.checked)}
                  />
                  <span>Phụ phí giờ cao điểm</span>
                </label>
                <p className="text-[10px] text-ink-muted">
                  11:00–13:00 &amp; 17:30–20:00 (giờ VN)
                </p>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  disabled={!peakHourEnabled}
                  value={peakHourSurcharge}
                  onChange={(e) => setPeakHourSurcharge(Number(e.target.value))}
                  className="w-full h-9 px-2.5 bg-surface border border-border rounded-lg text-xs font-mono text-ink disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Ngưỡng đơn hàng nhỏ (VNĐ, 0 = tắt)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={smallOrderThreshold}
                  onChange={(e) => setSmallOrderThreshold(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-1">
                  Phụ phí đơn hàng nhỏ (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  disabled={smallOrderThreshold <= 0}
                  value={smallOrderFee}
                  onChange={(e) => setSmallOrderFee(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-red disabled:opacity-50"
                />
              </div>
            </div>

            {/* Bảng xem trước giá theo khoảng cách */}
            <div className="p-3.5 rounded-xl bg-surface-hover/50 border border-border text-xs space-y-2">
              <span className="font-bold text-ink uppercase tracking-wider text-[11px] block">
                Ví dụ phí giao hàng (giờ thường, đơn từ {formatVND(Math.max(smallOrderThreshold, 50000))})
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[1.5, 3, 5, 8].map((km) => {
                  const fee =
                    freeDistanceKm > 0 && km <= freeDistanceKm
                      ? 0
                      : baseFee +
                        (km > baseDistanceKm
                          ? Math.ceil(km - baseDistanceKm) * perKmFee
                          : 0);
                  return (
                    <div
                      key={km}
                      className="p-2 rounded-lg bg-surface border border-border flex items-center justify-between"
                    >
                      <span className="text-ink-muted">{km} km</span>
                      <span className="font-mono font-bold text-brand-red">
                        {fee === 0 ? "Miễn phí" : formatVND(fee)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Card 4: Quản lý nhiều cơ sở */}
          <div className="bg-surface border border-border rounded-xl p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-brand-red" />
                <div>
                  <h2 className="text-sm font-bold text-ink uppercase tracking-wider">
                    4. Danh Sách Cơ Sở / Chi Nhánh ({branches.length})
                  </h2>
                  <p className="text-[11px] text-ink-muted">
                    Hệ thống tự động chọn cơ sở đang hoạt động gần vị trí khách nhất để tính phí giao hàng.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddBranch}
              >
                <Plus className="w-4 h-4 mr-1" />
                <span>Thêm cơ sở</span>
              </Button>
            </div>

            <div className="space-y-4">
              {branches.map((branch, idx) => (
                <div
                  key={branch.id}
                  className="p-4 rounded-xl border border-border bg-surface-hover/30 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-brand-red uppercase tracking-wider">
                      Cơ sở #{idx + 1}
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer">
                        <input
                          type="checkbox"
                          checked={branch.is_active !== false}
                          onChange={(e) =>
                            handleUpdateBranch(branch.id, {
                              is_active: e.target.checked,
                            })
                          }
                        />
                        <span>Đang hoạt động</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRemoveBranch(branch.id)}
                        disabled={branches.length <= 1}
                        className="p-1.5 text-ink-muted hover:text-red-600 disabled:opacity-30 cursor-pointer"
                        title="Xóa cơ sở"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1">
                        Tên cơ sở
                      </label>
                      <input
                        type="text"
                        required
                        value={branch.name}
                        onChange={(e) =>
                          handleUpdateBranch(branch.id, { name: e.target.value })
                        }
                        placeholder="Ví dụ: Cơ sở 1 - Quận 1"
                        className="w-full h-9 px-3 bg-surface border border-border rounded-lg text-xs text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1">
                        Số điện thoại cơ sở
                      </label>
                      <input
                        type="text"
                        value={branch.phone || ""}
                        onChange={(e) =>
                          handleUpdateBranch(branch.id, { phone: e.target.value })
                        }
                        placeholder="0901234567"
                        className="w-full h-9 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-ink mb-1">
                      Địa chỉ cơ sở
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        required
                        value={branch.address}
                        onChange={(e) =>
                          handleUpdateBranch(branch.id, {
                            address: e.target.value,
                          })
                        }
                        placeholder="Số nhà, đường, phường/xã, quận/huyện, thành phố..."
                        className="flex-1 h-9 px-3 bg-surface border border-border rounded-lg text-xs text-ink"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={locatingBranchId === branch.id}
                        onClick={() => handleGeocodeBranch(branch)}
                      >
                        <Search className="w-3.5 h-3.5 mr-1" />
                        <span>Tìm từ địa chỉ</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={locatingBranchId === branch.id}
                        onClick={() => handleUseCurrentLocationForBranch(branch)}
                      >
                        <LocateFixed className="w-3.5 h-3.5 mr-1" />
                        <span>Dùng GPS máy</span>
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1">
                        Vĩ độ (Latitude)
                      </label>
                      <input
                        type="number"
                        step="0.000001"
                        required
                        value={branch.latitude}
                        onChange={(e) =>
                          handleUpdateBranch(branch.id, {
                            latitude: Number(e.target.value),
                          })
                        }
                        className="w-full h-9 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-ink mb-1">
                        Kinh độ (Longitude)
                      </label>
                      <input
                        type="number"
                        step="0.000001"
                        required
                        value={branch.longitude}
                        onChange={(e) =>
                          handleUpdateBranch(branch.id, {
                            longitude: Number(e.target.value),
                          })
                        }
                        className="w-full h-9 px-3 bg-surface border border-border rounded-lg text-xs font-mono text-ink"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="primary" size="lg" disabled={isSaving}>
              <Save className="w-5 h-5 mr-2" />
              <span>{isSaving ? "Đang lưu thông số..." : "Lưu Cấu Hình Hệ Thống"}</span>
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
