"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CreditCard,
  Truck,
  TicketPercent,
  AlertCircle,
  ArrowLeft,
  Store,
  MapPin,
  Clock,
  CheckCircle2,
  Banknote,
} from "lucide-react";
import { formatVND } from "@/lib/utils/currency";
import { cartApi } from "@/features/cart/api/cart.api";
import { Cart } from "@/features/cart/types";
import { ordersApi } from "@/features/orders/api/orders.api";
import { paymentsApi } from "@/features/admin-payments/api/admin-payments.api";
import { promotionsApi } from "@/features/promotions/api/promotions.api";
import { userProfileApi, UserAddress } from "@/features/auth/api/user-profile.api";
import { storeSettingsApi } from "@/features/admin-settings/api/store-settings.api";
import {
  DeliveryQuote,
  NormalizedDeliveryRules,
  calculateDeliveryQuote,
  normalizeDeliveryRules,
} from "@/features/admin-settings/utils/delivery-pricing";
import { DeliveryLocationMap } from "@/features/checkout/components/delivery-location-map";
import { httpClient } from "@/lib/http/client";

export default function CheckoutPage() {
  const router = useRouter();

  const [cart, setCart] = useState<Cart | null>(null);
  const [fulfillmentType, setFulfillmentType] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [paymentMethod, setPaymentMethod] = useState<"VNPAY" | "COD">("VNPAY");

  // Thông tin người nhận
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [customerNote, setCustomerNote] = useState("");

  // Sổ địa chỉ đã lưu của thành viên
  const [savedAddresses, setSavedAddresses] = useState<UserAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);

  // Cấu hình cửa hàng & mã giảm giá
  const [storeAddress, setStoreAddress] = useState("123 Đường Ẩm Thực, Quận 1, TP. Hồ Chí Minh");
  const storeOpeningHours = "07:00 - 22:00";
  const [deliveryRules, setDeliveryRules] = useState<NormalizedDeliveryRules>(() =>
    normalizeDeliveryRules(null)
  );
  const [deliveryCoords, setDeliveryCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [serverDeliveryQuote, setServerDeliveryQuote] = useState<DeliveryQuote | null>(null);

  // Trạng thái Coupon
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discount: number;
    message?: string;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);

  // Trạng thái trang
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    async function initCheckout() {
      const token = httpClient.getToken();
      if (!token) {
        router.push("/dang-nhap?redirect=/thanh-toan");
        return;
      }

      setIsLoading(true);
      setIsLoggedIn(true);

      try {
        const [c, storeSettings, profile, addresses] = await Promise.allSettled([
          cartApi.getCart(),
          storeSettingsApi.getPublicSettings(),
          userProfileApi.getProfile(),
          userProfileApi.getAddresses(),
        ]);

        if (c.status === "fulfilled" && c.value) {
          setCart(c.value);
        }

        if (storeSettings.status === "fulfilled" && storeSettings.value) {
          setDeliveryRules(normalizeDeliveryRules(storeSettings.value.delivery_rules));
          if (storeSettings.value.address) {
            setStoreAddress(storeSettings.value.address);
          }
        }

        if (profile.status === "fulfilled" && profile.value) {
          if (!recipientName) setRecipientName(profile.value.full_name || "");
          if (!recipientPhone) setRecipientPhone(profile.value.phone || "");
        }

        if (addresses.status === "fulfilled" && Array.isArray(addresses.value)) {
          setSavedAddresses(addresses.value);
          const defaultAddr = addresses.value.find((a) => a.is_default) || addresses.value[0];
          if (defaultAddr) {
            setSelectedAddressId(defaultAddr.id);
            setDeliveryAddress(defaultAddr.address_line);
            if (defaultAddr.recipient_name) setRecipientName(defaultAddr.recipient_name);
            if (defaultAddr.phone) setRecipientPhone(defaultAddr.phone);
          }
        }
      } catch (err) {
        console.error("Failed to initialize checkout:", err);
      } finally {
        setIsLoading(false);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("viviet_page_ready"));
        }
      }
    }
    initCheckout();
  }, []);

  // Đồng bộ báo giá phí ship chuẩn từ backend mỗi khi tọa độ hoặc tạm tính thay đổi
  useEffect(() => {
    if (fulfillmentType !== "DELIVERY" || !cart) {
      setServerDeliveryQuote(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      void storeSettingsApi
        .getDeliveryQuote({
          subtotal: Number(cart.subtotal || 0),
          latitude: deliveryCoords?.latitude,
          longitude: deliveryCoords?.longitude,
        })
        .then((quote) => {
          if (!cancelled && quote) {
            setServerDeliveryQuote(quote);
          }
        });
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [fulfillmentType, cart, deliveryCoords]);

  // Xử lý khi chọn một địa chỉ đã lưu
  const handleSelectSavedAddress = (addr: UserAddress) => {
    setSelectedAddressId(addr.id);
    setDeliveryAddress(addr.address_line);
    if (addr.recipient_name) setRecipientName(addr.recipient_name);
    if (addr.phone) setRecipientPhone(addr.phone);
    const lat = Number((addr as any).latitude);
    const lng = Number((addr as any).longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
      setDeliveryCoords({ latitude: lat, longitude: lng });
    } else {
      setDeliveryCoords(null);
    }
  };

  // Áp dụng mã giảm giá
  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setIsValidatingCoupon(true);
    setCouponError(null);
    try {
      const currentQuote = calculateDeliveryQuote({
        rules: deliveryRules,
        subtotal: cart?.subtotal || 0,
        latitude: deliveryCoords?.latitude,
        longitude: deliveryCoords?.longitude,
      });
      const feeToValidate =
        fulfillmentType === "PICKUP" ? 0 : currentQuote.deliveryFee;

      const res = await promotionsApi.validateCoupon(
        couponCode.trim().toUpperCase(),
        cart?.subtotal || 0,
        feeToValidate
      );

      if (res.valid) {
        setAppliedCoupon({
          code: res.code,
          discount: res.discount_amount,
          message: res.message,
        });
      } else {
        setCouponError(res.message || "Mã giảm giá không hợp lệ hoặc đã hết lượt.");
        setAppliedCoupon(null);
      }
    } catch (err: any) {
      setCouponError(err.message || "Không thể kiểm tra mã giảm giá vào lúc này.");
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  // Xác nhận đặt hàng
  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();

    const token = httpClient.getToken();
    if (!token) {
      router.push("/dang-nhap?redirect=/thanh-toan");
      return;
    }

    if (!recipientName.trim() || !recipientPhone.trim()) {
      setErrorMessage("Vui lòng điền đầy đủ họ tên và số điện thoại người nhận.");
      return;
    }

    if (fulfillmentType === "DELIVERY" && !deliveryAddress.trim()) {
      setErrorMessage("Vui lòng cung cấp địa chỉ nhận món để nhân viên giao hàng nóng thố nhiệt.");
      return;
    }

    if (fulfillmentType === "DELIVERY" && deliveryQuote.isOutOfRange) {
      setErrorMessage(
        `Địa chỉ giao hàng cách cơ sở gần nhất (${deliveryQuote.nearestBranch?.name || "cửa hàng"}) ${deliveryQuote.distanceKm} km, vượt quá bán kính giao tối đa ${deliveryRules.max_distance_km} km.`
      );
      return;
    }

    if (!cart || cart.items.length === 0) {
      setErrorMessage("Giỏ hàng của bạn đang trống, vui lòng chọn món trước khi đặt.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const checkoutKey = `chk_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const order = await ordersApi.checkout({
        checkout_key: checkoutKey,
        fulfillment_type: fulfillmentType,
        payment_method: paymentMethod,
        recipient_name: recipientName.trim(),
        recipient_phone: recipientPhone.trim(),
        delivery_address: fulfillmentType === "DELIVERY" ? deliveryAddress.trim() : undefined,
        delivery_latitude:
          fulfillmentType === "DELIVERY" && deliveryCoords
            ? deliveryCoords.latitude
            : undefined,
        delivery_longitude:
          fulfillmentType === "DELIVERY" && deliveryCoords
            ? deliveryCoords.longitude
            : undefined,
        delivery_note: fulfillmentType === "DELIVERY" && deliveryNote ? deliveryNote.trim() : undefined,
        customer_note: customerNote ? customerNote.trim() : undefined,
        coupon_code: appliedCoupon ? appliedCoupon.code : undefined,
      });

      // Dọn sạch giỏ hàng địa phương và cập nhật badge ngay lập tức (0ms)
      if (typeof window !== "undefined") {
        localStorage.removeItem("viviet_guest_cart");
        window.dispatchEvent(new CustomEvent("viviet_cart_updated", { detail: { count: 0 } }));
      }

      // Nếu chọn thanh toán VNPAY
      if (paymentMethod === "VNPAY") {
        try {
          const paymentRes: any = await paymentsApi.createPaymentAttempt(order.id, {
            provider: "VNPAY",
          });

          const redirectUrl = paymentRes?.redirectUrl || paymentRes?.payment_url;
          if (redirectUrl) {
            window.location.href = redirectUrl;
            return;
          }
        } catch (payErr: any) {
          console.error("VNPAY creation failed:", payErr);
          // Nếu tạo link VNPAY thất bại, chuyển tới trang kết quả để khách thanh toán lại
          router.push(
            `/thanh-toan/ket-qua?status=failed&orderCode=${order.order_code}&message=${encodeURIComponent(
              payErr.message || "Lỗi khởi tạo cổng VNPAY"
            )}`
          );
          return;
        }
      }

      // Thanh toán tiền mặt (COD) hoặc Đến quán lấy món thành công
      router.push(
        `/thanh-toan/ket-qua?status=success&orderCode=${order.order_code}&amount=${
          Number(order.total_amount) * 100
        }&vnp_ResponseCode=00&vnp_TxnRef=${order.order_code}&vnp_Amount=${
          Number(order.total_amount) * 100
        }&payment_method=${paymentMethod}`
      );
    } catch (err: any) {
      setErrorMessage(err.message || "Có lỗi xảy ra khi tạo đơn hàng. Vui lòng thử lại.");
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const items = cart?.items || [];
  if (items.length === 0) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-[#fff1eb] text-primary mx-auto flex items-center justify-center">
          <Truck className="w-8 h-8" />
        </div>
        <h2 className="font-headline text-2xl font-bold text-[#1c1917]">Giỏ Mỹ Vị Của Bạn Đang Trống</h2>
        <p className="text-xs text-[#5a413d]">
          Vui lòng chọn các món ăn di sản nóng sốt trước khi tiến hành thanh toán.
        </p>
        <Link href="/thuc-don">
          <Button variant="primary" size="lg" className="rounded-full px-8 mt-2">
            Khám phá thực đơn Vị Việt
          </Button>
        </Link>
      </div>
    );
  }

  const subtotal = Number(cart?.subtotal || 0);
  const deliveryQuote =
    serverDeliveryQuote ??
    calculateDeliveryQuote({
      rules: deliveryRules,
      subtotal,
      latitude: deliveryCoords?.latitude,
      longitude: deliveryCoords?.longitude,
    });
  const effectiveShippingFee =
    fulfillmentType === "PICKUP" ? 0 : deliveryQuote.deliveryFee;
  const isFreeShip = effectiveShippingFee === 0;
  const discountAmount = appliedCoupon ? appliedCoupon.discount : 0;
  const finalTotal = Math.max(0, subtotal + effectiveShippingFee - discountAmount);

  return (
    <div className="min-h-screen bg-[#faf7f5] py-6 sm:py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-5">
        {/* Header gọn gàng */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/gio-hang"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-primary mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại giỏ hàng</span>
            </Link>
            <h1 className="font-headline text-2xl sm:text-[26px] font-bold text-[#1c1917] tracking-tight">
              Thanh toán đơn hàng
            </h1>
          </div>

          {/* Segmented Switch: Giao tận nơi / Tự đến lấy */}
          <div className="inline-flex p-1 rounded-xl bg-white border border-border shadow-2xs">
            <button
              type="button"
              onClick={() => setFulfillmentType("DELIVERY")}
              className={`cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                fulfillmentType === "DELIVERY"
                  ? "bg-brand-red text-white shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Giao tận nơi</span>
            </button>
            <button
              type="button"
              onClick={() => setFulfillmentType("PICKUP")}
              className={`cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                fulfillmentType === "PICKUP"
                  ? "bg-brand-red text-white shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Tự đến lấy</span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Bố cục 2 cột gọn, một mặt phẳng trắng liền mạch bên trái */}
        <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* CỘT TRÁI: THÔNG TIN NHẬN HÀNG & THANH TOÁN (7 Cols) */}
          <div className="lg:col-span-7 bg-white border border-border/80 rounded-2xl shadow-2xs divide-y divide-border/60">
            {/* Phần địa điểm lấy hàng nếu chọn PICKUP */}
            {fulfillmentType === "PICKUP" && (
              <div className="p-5 space-y-2.5">
                <h2 className="text-sm font-bold text-ink">Địa điểm nhận món</h2>
                <div className="space-y-2 text-xs text-ink-muted">
                  {deliveryRules.branches.filter((b) => b.is_active !== false).length > 0 ? (
                    deliveryRules.branches
                      .filter((b) => b.is_active !== false)
                      .map((branch) => (
                        <div key={branch.id} className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-brand-red shrink-0 mt-0.5" />
                          <div>
                            <span className="font-semibold text-ink">{branch.name}:</span>{" "}
                            <span>{branch.address}</span>
                          </div>
                        </div>
                      ))
                  ) : (
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-brand-red shrink-0 mt-0.5" />
                      <span>{storeAddress}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1 text-[11px]">
                    <Clock className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                    <span>Giờ mở cửa: {storeOpeningHours} · Chuẩn bị trong 20–30 phút</span>
                  </div>
                </div>
              </div>
            )}

            {/* Thông tin người nhận & Địa chỉ */}
            <div className="p-5 space-y-4">
              <h2 className="text-sm font-bold text-ink">
                {fulfillmentType === "DELIVERY" ? "Thông tin giao hàng" : "Thông tin người nhận"}
              </h2>

              {isLoggedIn && savedAddresses.length > 0 && fulfillmentType === "DELIVERY" && (
                <div className="flex flex-wrap gap-1.5">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => handleSelectSavedAddress(addr)}
                      className={`text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                        selectedAddressId === addr.id
                          ? "bg-brand-red text-white border-brand-red font-semibold"
                          : "bg-[#faf7f5] text-ink border-border hover:border-brand-red/50"
                      }`}
                    >
                      {addr.recipient_name || "Địa chỉ"} · {addr.address_line.slice(0, 26)}
                      {addr.address_line.length > 26 ? "..." : ""}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Input
                  label="Họ và tên"
                  placeholder="Nguyễn Văn A"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  required
                />
                <Input
                  label="Số điện thoại"
                  placeholder="0901234567"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  required
                />
              </div>

              {fulfillmentType === "DELIVERY" && (
                <>
                  <Input
                    label="Địa chỉ giao hàng"
                    placeholder="Số nhà, tên đường, phường/xã, quận/huyện..."
                    value={deliveryAddress}
                    onChange={(e) => {
                      setDeliveryAddress(e.target.value);
                      setSelectedAddressId(null);
                    }}
                    required
                  />

                  <DeliveryLocationMap
                    address={deliveryAddress}
                    coords={deliveryCoords}
                    rules={deliveryRules}
                    quote={deliveryQuote}
                    onChangeCoords={setDeliveryCoords}
                    onFillAddress={(addr) => {
                      setDeliveryAddress(addr);
                      setSelectedAddressId(null);
                    }}
                  />

                  <Input
                    label="Ghi chú cho tài xế (không bắt buộc)"
                    placeholder="Tòa nhà, số tầng, gọi trước khi đến..."
                    value={deliveryNote}
                    onChange={(e) => setDeliveryNote(e.target.value)}
                  />
                </>
              )}

              <Input
                label="Ghi chú cho quán (không bắt buộc)"
                placeholder="Ít cay, không hành, để riêng nước dùng..."
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
              />
            </div>

            {/* Phương thức thanh toán */}
            <div className="p-5 space-y-3">
              <h2 className="text-sm font-bold text-ink">Phương thức thanh toán</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    paymentMethod === "VNPAY"
                      ? "border-brand-red bg-brand-red-light/60"
                      : "border-border hover:bg-[#faf7f5]"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "VNPAY"}
                    onChange={() => setPaymentMethod("VNPAY")}
                    className="accent-brand-red"
                  />
                  <CreditCard className="w-4 h-4 text-brand-red shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-ink block">VNPAY QR / Thẻ</span>
                    <span className="text-[11px] text-ink-muted block truncate">
                      Xác nhận tự động
                    </span>
                  </div>
                </label>

                <label
                  className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    paymentMethod === "COD"
                      ? "border-brand-red bg-brand-red-light/60"
                      : "border-border hover:bg-[#faf7f5]"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={paymentMethod === "COD"}
                    onChange={() => setPaymentMethod("COD")}
                    className="accent-brand-red"
                  />
                  <Banknote className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-ink block">Tiền mặt (COD)</span>
                    <span className="text-[11px] text-ink-muted block truncate">
                      Trả khi nhận hàng
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* CỘT PHẢI: ĐƠN HÀNG & THANH TOÁN (5 Cols - Sticky) */}
          <div className="lg:col-span-5 sticky top-24">
            <div className="bg-white border border-border/80 rounded-2xl p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border/60">
                <h2 className="text-sm font-bold text-ink">Đơn hàng của bạn</h2>
                <span className="text-xs text-ink-muted">{items.length} món</span>
              </div>

              {/* Danh sách món */}
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1 divide-y divide-border/40">
                {items.map((it) => (
                  <div
                    key={it.id}
                    className="pt-2.5 first:pt-0 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-ink">
                        <span className="font-mono text-brand-red mr-1.5">{it.quantity}×</span>
                        <span>{it.dish_name}</span>
                      </div>
                      {it.variant_name && (
                        <p className="text-[11px] text-ink-muted mt-0.5">{it.variant_name}</p>
                      )}
                      {it.options && it.options.length > 0 && (
                        <p className="text-[11px] text-ink-light truncate">
                          + {it.options.map((o) => o.name).join(", ")}
                        </p>
                      )}
                    </div>
                    <span className="font-mono font-semibold text-ink shrink-0">
                      {formatVND(it.unit_price * it.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Mã giảm giá */}
              <div className="pt-3 border-t border-border/60 space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <TicketPercent className="w-4 h-4 text-ink-light absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Nhập mã giảm giá"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      disabled={isValidatingCoupon || !!appliedCoupon}
                      className="w-full h-9 pl-9 pr-3 text-xs bg-[#faf7f5] border border-border rounded-lg uppercase font-mono text-ink focus:outline-none focus:border-brand-red disabled:opacity-60"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleApplyCoupon}
                    disabled={isValidatingCoupon || !couponCode.trim() || !!appliedCoupon}
                    className="h-9 rounded-lg px-3.5 text-xs font-semibold cursor-pointer"
                  >
                    {isValidatingCoupon ? "..." : "Áp dụng"}
                  </Button>
                </div>

                {couponError && (
                  <p className="text-[11px] text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{couponError}</span>
                  </p>
                )}
                {appliedCoupon && (
                  <div className="flex items-center justify-between text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200">
                    <span className="flex items-center gap-1 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {appliedCoupon.code} (-{formatVND(appliedCoupon.discount)})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponCode("");
                      }}
                      className="cursor-pointer text-[11px] text-red-600 hover:underline"
                    >
                      Bỏ
                    </button>
                  </div>
                )}
              </div>

              {/* Chi tiết giá */}
              <div className="pt-3 border-t border-border/60 space-y-2 text-xs text-ink-muted">
                <div className="flex justify-between">
                  <span>Tạm tính</span>
                  <span className="font-mono font-medium text-ink">{formatVND(subtotal)}</span>
                </div>

                <div className="flex justify-between">
                  <span>
                    {fulfillmentType === "PICKUP"
                      ? "Nhận tại quán"
                      : deliveryQuote.distanceKm !== null
                        ? `Phí giao hàng (${deliveryQuote.distanceKm} km)`
                        : "Phí giao hàng"}
                  </span>
                  <span className="font-mono font-medium text-ink">
                    {isFreeShip ? (
                      <span className="text-emerald-700 font-semibold">Miễn phí</span>
                    ) : (
                      formatVND(effectiveShippingFee)
                    )}
                  </span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Giảm giá ({appliedCoupon?.code})</span>
                    <span className="font-mono">-{formatVND(discountAmount)}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-border/60 flex justify-between items-baseline">
                  <span className="font-bold text-ink text-sm">Tổng cộng</span>
                  <span className="font-mono font-bold text-brand-red text-xl">
                    {formatVND(finalTotal)}
                  </span>
                </div>
              </div>

              {/* Nút đặt hàng */}
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full h-11 rounded-xl text-sm font-bold text-white cursor-pointer"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? "Đang xử lý đơn hàng..."
                  : paymentMethod === "VNPAY"
                    ? `Thanh toán VNPAY · ${formatVND(finalTotal)}`
                    : `Đặt hàng · ${formatVND(finalTotal)}`}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
