export interface StoreBranch {
  id: string;
  name: string;
  address: string;
  phone?: string;
  latitude: number;
  longitude: number;
  is_active?: boolean;
}

export interface NormalizedDeliveryRules {
  /** Phí giao hàng cho quãng đường cơ bản (mặc định ShopeeFood: 15.000đ cho 3km đầu) */
  base_fee: number;
  /** Quãng đường cơ bản tính theo base_fee (mặc định: 3 km) */
  base_distance_km: number;
  /** Miễn phí hoàn toàn cho khoảng cách <= mốc này (0 = tắt, ví dụ 2 = freeship dưới 2km) */
  free_distance_km: number;
  /** Phí cộng thêm cho mỗi km vượt quá base_distance_km (mặc định: 5.000đ/km) */
  per_km_fee: number;
  /** Bật phụ phí giờ cao điểm (11:00-13:00 và 17:30-20:00 giờ VN) */
  peak_hour_enabled: boolean;
  /** Phụ phí giờ cao điểm (mặc định: 5.000đ) */
  peak_hour_surcharge: number;
  /** Ngưỡng đơn hàng nhỏ (mặc định: 50.000đ; 0 = tắt) */
  small_order_threshold: number;
  /** Phụ phí đơn hàng nhỏ (mặc định: 5.000đ) */
  small_order_fee: number;
  /** Ngưỡng miễn phí vận chuyển theo giá trị đơn (mặc định: 300.000đ; 0 = tắt) */
  free_shipping_threshold: number;
  /** Bán kính giao tối đa (mặc định: 15 km) */
  max_distance_km: number;
  branches: StoreBranch[];
}

export interface DeliveryQuoteBreakdown {
  distanceFee: number;
  extraKm: number;
  extraKmFee: number;
  peakHourSurcharge: number;
  smallOrderFee: number;
  isPeakHour: boolean;
}

export interface DeliveryQuote {
  deliveryFee: number;
  distanceKm: number | null;
  nearestBranch: StoreBranch | null;
  isOutOfRange: boolean;
  isFreeByThreshold: boolean;
  isFreeByDistance: boolean;
  breakdown: DeliveryQuoteBreakdown;
}

export const DEFAULT_BRANCHES: StoreBranch[] = [
  {
    id: 'branch-1',
    name: 'Cơ sở 1 - Trung tâm Quận 1',
    address: '123 Đường Ẩm Thực, Quận 1, TP. Hồ Chí Minh',
    phone: '0901234567',
    latitude: 10.776889,
    longitude: 106.700806,
    is_active: true,
  },
];

export const DEFAULT_DELIVERY_RULES: NormalizedDeliveryRules = {
  base_fee: 10000,
  base_distance_km: 3,
  free_distance_km: 2,
  per_km_fee: 3000,
  peak_hour_enabled: false,
  peak_hour_surcharge: 3000,
  small_order_threshold: 0,
  small_order_fee: 0,
  free_shipping_threshold: 300000,
  max_distance_km: 15,
  branches: DEFAULT_BRANCHES,
};

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

/** Kiểm tra khung giờ cao điểm ShopeeFood (giờ Việt Nam UTC+7: 11:00-13:00 và 17:30-20:00) */
export function isVietnamPeakHour(now: Date = new Date()): boolean {
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const vnMinutes = (utcMinutes + 7 * 60) % (24 * 60);
  const isLunchPeak = vnMinutes >= 11 * 60 && vnMinutes < 13 * 60;
  const isDinnerPeak = vnMinutes >= 17 * 60 + 30 && vnMinutes < 20 * 60;
  return isLunchPeak || isDinnerPeak;
}

export function normalizeDeliveryRules(
  raw: unknown,
  fallbackBaseFee = DEFAULT_DELIVERY_RULES.base_fee,
  fallbackFreeThreshold = DEFAULT_DELIVERY_RULES.free_shipping_threshold,
  fallbackMaxDistanceKm = DEFAULT_DELIVERY_RULES.max_distance_km,
): NormalizedDeliveryRules {
  const obj =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  const num = (val: unknown, fallback: number, min = 0) =>
    typeof val === 'number' && Number.isFinite(val) && val >= min
      ? val
      : fallback;

  const base_fee = num(
    obj.base_fee ?? obj.default_fee,
    fallbackBaseFee,
    0,
  );
  const base_distance_km = num(
    obj.base_distance_km,
    DEFAULT_DELIVERY_RULES.base_distance_km,
    0.5,
  );
  const free_distance_km = num(
    obj.free_distance_km,
    DEFAULT_DELIVERY_RULES.free_distance_km,
    0,
  );
  const per_km_fee = num(
    obj.per_km_fee,
    DEFAULT_DELIVERY_RULES.per_km_fee,
    0,
  );
  const peak_hour_enabled =
    typeof obj.peak_hour_enabled === 'boolean'
      ? obj.peak_hour_enabled
      : DEFAULT_DELIVERY_RULES.peak_hour_enabled;
  const peak_hour_surcharge = num(
    obj.peak_hour_surcharge,
    DEFAULT_DELIVERY_RULES.peak_hour_surcharge,
    0,
  );
  const small_order_threshold = num(
    obj.small_order_threshold,
    DEFAULT_DELIVERY_RULES.small_order_threshold,
    0,
  );
  const small_order_fee = num(
    obj.small_order_fee,
    DEFAULT_DELIVERY_RULES.small_order_fee,
    0,
  );
  const free_shipping_threshold = num(
    obj.free_shipping_threshold,
    fallbackFreeThreshold,
    0,
  );
  const max_distance_km = num(
    obj.max_distance_km,
    fallbackMaxDistanceKm,
    1,
  );

  const rawBranches = Array.isArray(obj.branches) ? obj.branches : [];
  const branches: StoreBranch[] = rawBranches
    .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
    .map((b, idx) => ({
      id: typeof b.id === 'string' && b.id.trim() ? b.id : `branch-${idx + 1}`,
      name: typeof b.name === 'string' ? b.name : `Cơ sở ${idx + 1}`,
      address: typeof b.address === 'string' ? b.address : '',
      phone: typeof b.phone === 'string' ? b.phone : undefined,
      latitude: Number(b.latitude),
      longitude: Number(b.longitude),
      is_active: b.is_active !== false,
    }))
    .filter(
      (b) =>
        Number.isFinite(b.latitude) &&
        Number.isFinite(b.longitude) &&
        Math.abs(b.latitude) <= 90 &&
        Math.abs(b.longitude) <= 180,
    );

  return {
    base_fee,
    base_distance_km,
    free_distance_km,
    per_km_fee,
    peak_hour_enabled,
    peak_hour_surcharge,
    small_order_threshold,
    small_order_fee,
    free_shipping_threshold,
    max_distance_km,
    branches,
  };
}

export function calculateDeliveryQuote(params: {
  rules: NormalizedDeliveryRules;
  subtotal: number;
  latitude?: number | null;
  longitude?: number | null;
  now?: Date;
}): DeliveryQuote {
  const { rules, subtotal, latitude, longitude, now = new Date() } = params;
  const isFreeByThreshold =
    rules.free_shipping_threshold > 0 &&
    subtotal >= rules.free_shipping_threshold;

  const isPeak = rules.peak_hour_enabled && isVietnamPeakHour(now);
  const peakHourSurcharge = isPeak ? rules.peak_hour_surcharge : 0;
  const smallOrderFee =
    rules.small_order_threshold > 0 &&
    subtotal > 0 &&
    subtotal < rules.small_order_threshold
      ? rules.small_order_fee
      : 0;

  const hasCoords =
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  const activeBranches = rules.branches.filter((b) => b.is_active !== false);

  // Chưa có tọa độ hoặc chưa cấu hình cơ sở: giữ hành vi chuẩn base_fee (tương thích ngược)
  if (!hasCoords || activeBranches.length === 0) {
    return {
      deliveryFee: isFreeByThreshold ? 0 : rules.base_fee,
      distanceKm: null,
      nearestBranch: activeBranches[0] ?? null,
      isOutOfRange: false,
      isFreeByThreshold,
      isFreeByDistance: false,
      breakdown: {
        distanceFee: isFreeByThreshold ? 0 : rules.base_fee,
        extraKm: 0,
        extraKmFee: 0,
        peakHourSurcharge: 0,
        smallOrderFee: 0,
        isPeakHour: false,
      },
    };
  }

  let nearestBranch: StoreBranch = activeBranches[0];
  let minDistance = haversineDistanceKm(
    latitude,
    longitude,
    nearestBranch.latitude,
    nearestBranch.longitude,
  );

  for (let i = 1; i < activeBranches.length; i++) {
    const candidate = activeBranches[i];
    const d = haversineDistanceKm(
      latitude,
      longitude,
      candidate.latitude,
      candidate.longitude,
    );
    if (d < minDistance) {
      minDistance = d;
      nearestBranch = candidate;
    }
  }

  const isOutOfRange =
    rules.max_distance_km > 0 && minDistance > rules.max_distance_km;

  if (isOutOfRange) {
    return {
      deliveryFee: rules.base_fee,
      distanceKm: minDistance,
      nearestBranch,
      isOutOfRange: true,
      isFreeByThreshold: false,
      isFreeByDistance: false,
      breakdown: {
        distanceFee: 0,
        extraKm: 0,
        extraKmFee: 0,
        peakHourSurcharge: 0,
        smallOrderFee: 0,
        isPeakHour: isPeak,
      },
    };
  }

  const isFreeByDistance =
    rules.free_distance_km > 0 && minDistance <= rules.free_distance_km;

  let distanceFee = 0;
  let extraKm = 0;
  let extraKmFee = 0;

  if (!isFreeByDistance) {
    distanceFee = rules.base_fee;
    if (minDistance > rules.base_distance_km) {
      extraKm = Math.ceil(minDistance - rules.base_distance_km);
      extraKmFee = extraKm * rules.per_km_fee;
    }
  }

  const shippingPart = isFreeByThreshold ? 0 : distanceFee + extraKmFee;
  const appliedPeak = isFreeByThreshold ? 0 : peakHourSurcharge;
  const deliveryFee = shippingPart + appliedPeak + smallOrderFee;

  return {
    deliveryFee,
    distanceKm: minDistance,
    nearestBranch,
    isOutOfRange: false,
    isFreeByThreshold,
    isFreeByDistance,
    breakdown: {
      distanceFee: isFreeByThreshold ? 0 : distanceFee,
      extraKm: isFreeByThreshold ? 0 : extraKm,
      extraKmFee: isFreeByThreshold ? 0 : extraKmFee,
      peakHourSurcharge: appliedPeak,
      smallOrderFee,
      isPeakHour: isPeak,
    },
  };
}
