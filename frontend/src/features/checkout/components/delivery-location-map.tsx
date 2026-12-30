"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  MapPin,
  LocateFixed,
  Search,
  AlertCircle,
  Truck,
  Store,
  Loader2,
} from "lucide-react";
import { formatVND } from "@/lib/utils/currency";
import {
  DeliveryQuote,
  NormalizedDeliveryRules,
  buildOsmEmbedUrl,
  geocodeAddress,
  reverseGeocodeCoords,
} from "@/features/admin-settings/utils/delivery-pricing";

interface DeliveryLocationMapProps {
  address: string;
  coords: { latitude: number; longitude: number } | null;
  rules: NormalizedDeliveryRules;
  quote: DeliveryQuote;
  onChangeCoords: (coords: { latitude: number; longitude: number } | null) => void;
  onFillAddress: (address: string) => void;
}

export const DeliveryLocationMap: React.FC<DeliveryLocationMapProps> = ({
  address,
  coords,
  rules,
  quote,
  onChangeCoords,
  onFillAddress,
}) => {
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [mapNotice, setMapNotice] = useState<string | null>(null);
  const skipNextAutoGeocodeRef = useRef(false);
  const lastGeocodedRef = useRef<string>("");

  // Tự động tìm tọa độ trên bản đồ khi người dùng nhập địa chỉ (debounce 800ms)
  useEffect(() => {
    const trimmed = address.trim();
    if (!trimmed || trimmed.length < 6) return;
    if (skipNextAutoGeocodeRef.current) {
      skipNextAutoGeocodeRef.current = false;
      lastGeocodedRef.current = trimmed;
      return;
    }
    if (trimmed === lastGeocodedRef.current) return;

    const timer = setTimeout(async () => {
      setIsGeocoding(true);
      setMapNotice(null);
      try {
        const res = await geocodeAddress(trimmed);
        lastGeocodedRef.current = trimmed;
        if (res) {
          onChangeCoords({ latitude: res.latitude, longitude: res.longitude });
        } else {
          setMapNotice(
            "Chưa định vị được chính xác địa chỉ trên bản đồ. Bạn có thể bấm \"Lấy vị trí hiện tại\" hoặc nhập rõ tên đường, quận/huyện."
          );
        }
      } catch {
        setMapNotice("Không thể kết nối dịch vụ bản đồ vào lúc này.");
      } finally {
        setIsGeocoding(false);
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [address, onChangeCoords]);

  const handleManualGeocode = async () => {
    const trimmed = address.trim();
    if (!trimmed) {
      setMapNotice("Vui lòng nhập địa chỉ trước khi định vị.");
      return;
    }
    setIsGeocoding(true);
    setMapNotice(null);
    try {
      const res = await geocodeAddress(trimmed);
      lastGeocodedRef.current = trimmed;
      if (res) {
        onChangeCoords({ latitude: res.latitude, longitude: res.longitude });
      } else {
        setMapNotice("Không tìm thấy vị trí phù hợp với địa chỉ vừa nhập.");
      }
    } catch {
      setMapNotice("Lỗi khi tra cứu vị trí trên bản đồ.");
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleUseCurrentLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setMapNotice("Trình duyệt không hỗ trợ lấy vị trí GPS.");
      return;
    }

    setIsLocating(true);
    setMapNotice(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = Number(position.coords.latitude.toFixed(6));
        const longitude = Number(position.coords.longitude.toFixed(6));
        onChangeCoords({ latitude, longitude });

        try {
          const resolvedAddress = await reverseGeocodeCoords(latitude, longitude);
          if (resolvedAddress) {
            skipNextAutoGeocodeRef.current = true;
            lastGeocodedRef.current = resolvedAddress;
            onFillAddress(resolvedAddress);
          } else {
            setMapNotice(
              `Đã lấy tọa độ (${latitude}, ${longitude}) nhưng không dịch được tên đường, vui lòng bổ sung địa chỉ ở trên.`
            );
          }
        } catch {
          setMapNotice(
            `Đã lấy tọa độ (${latitude}, ${longitude}), vui lòng nhập thêm số nhà ở ô địa chỉ phía trên.`
          );
        } finally {
          setIsLocating(false);
        }
      },
      (err) => {
        setIsLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setMapNotice(
            "Bạn đã từ chối quyền truy cập vị trí. Vui lòng bật quyền GPS trong trình duyệt."
          );
        } else {
          setMapNotice("Không thể lấy vị trí hiện tại. Vui lòng thử lại.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const fallbackBranch =
    quote.nearestBranch || rules.branches.find((b) => b.is_active !== false) || null;
  const displayLat = coords?.latitude ?? fallbackBranch?.latitude ?? 10.776889;
  const displayLng = coords?.longitude ?? fallbackBranch?.longitude ?? 106.700806;

  return (
    <div className="rounded-xl border border-border/80 bg-[#faf7f5] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-brand-red" />
          <span>Vị trí trên bản đồ</span>
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleManualGeocode}
            disabled={isGeocoding || isLocating}
            className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-border hover:border-brand-red text-[11px] font-medium text-ink transition-colors disabled:opacity-60"
          >
            {isGeocoding ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Search className="w-3 h-3" />
            )}
            <span>Tìm địa chỉ</span>
          </button>

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={isLocating}
            className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-red hover:bg-brand-red-hover text-white text-[11px] font-semibold transition-colors disabled:opacity-60"
          >
            {isLocating ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <LocateFixed className="w-3 h-3" />
            )}
            <span>{isLocating ? "Đang lấy..." : "Vị trí hiện tại"}</span>
          </button>
        </div>
      </div>

      {/* Mini Map OpenStreetMap */}
      <div className="relative w-full h-44 rounded-lg overflow-hidden border border-border/70 bg-white">
        <iframe
          key={`${displayLat.toFixed(5)}-${displayLng.toFixed(5)}`}
          title="Bản đồ vị trí giao hàng"
          src={buildOsmEmbedUrl(displayLat, displayLng)}
          className="w-full h-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>

      {mapNotice && (
        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-start gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
          <span>{mapNotice}</span>
        </p>
      )}

      {/* Kết quả tính khoảng cách & phí ship từ cơ sở gần nhất */}
      {coords && quote.nearestBranch && (
        <div
          className={`p-3 rounded-xl border text-xs space-y-1.5 ${
            quote.isOutOfRange
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-white border-[#e2beba]/60 text-[#5a413d]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold text-[#1c1917]">
              <Store className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>Cơ sở gần nhất: {quote.nearestBranch.name}</span>
            </span>
            <span className="font-mono font-bold text-primary shrink-0">
              {quote.distanceKm} km
            </span>
          </div>

          {quote.nearestBranch.address && (
            <p className="text-[11px] text-[#8e706c] truncate">
              {quote.nearestBranch.address}
            </p>
          )}

          {quote.isOutOfRange ? (
            <p className="text-[11px] font-semibold text-red-700 flex items-center gap-1 pt-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>
                Vượt quá bán kính giao tối đa ({rules.max_distance_km} km). Vui lòng chọn địa chỉ gần hơn hoặc hình thức nhận tại quán.
              </span>
            </p>
          ) : (
            <div className="pt-1.5 border-t border-[#e2beba]/40 text-[11px] space-y-1">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-turmeric" />
                  <span>
                    {quote.isFreeByThreshold
                      ? "Phí quãng đường (đạt ngưỡng Freeship)"
                      : quote.isFreeByDistance
                        ? `Miễn phí giao hàng (≤ ${rules.free_distance_km} km)`
                        : quote.breakdown.extraKm > 0
                          ? `Phí cơ bản (${rules.base_distance_km} km) + ${quote.breakdown.extraKm} km thêm`
                          : `Phí quãng đường cơ bản (≤ ${rules.base_distance_km} km)`}
                  </span>
                </span>
                <span className="font-mono font-semibold text-[#1c1917]">
                  {quote.breakdown.distanceFee + quote.breakdown.extraKmFee === 0
                    ? "Miễn phí"
                    : formatVND(quote.breakdown.distanceFee + quote.breakdown.extraKmFee)}
                </span>
              </div>

              {quote.breakdown.peakHourSurcharge > 0 && (
                <div className="flex items-center justify-between text-amber-800">
                  <span>Phụ phí giờ cao điểm (11h–13h / 17h30–20h)</span>
                  <span className="font-mono font-semibold">
                    +{formatVND(quote.breakdown.peakHourSurcharge)}
                  </span>
                </div>
              )}

              {quote.breakdown.smallOrderFee > 0 && (
                <div className="flex items-center justify-between text-amber-800">
                  <span>Phụ phí đơn nhỏ (dưới {formatVND(rules.small_order_threshold)})</span>
                  <span className="font-mono font-semibold">
                    +{formatVND(quote.breakdown.smallOrderFee)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1 border-t border-[#e2beba]/30 font-bold text-[#1c1917]">
                <span>Tổng phí vận chuyển</span>
                <span className="font-mono text-emerald-700">
                  {quote.deliveryFee === 0 ? "Miễn phí" : formatVND(quote.deliveryFee)}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
