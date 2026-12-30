import { describe, expect, it } from 'vitest';
import {
  calculateDeliveryQuote,
  isVietnamPeakHour,
  normalizeDeliveryRules,
} from './delivery-pricing.policy.js';

describe('delivery-pricing.policy (ShopeeFood standard)', () => {
  // 10:00 giờ VN (03:00 UTC) -> ngoài giờ cao điểm
  const offPeak = new Date('2026-12-30T03:00:00Z');
  // 12:00 giờ VN (05:00 UTC) -> giờ cao điểm trưa
  const lunchPeak = new Date('2026-12-30T05:00:00Z');

  const rules = normalizeDeliveryRules({
    base_fee: 15000,
    base_distance_km: 3,
    free_distance_km: 0,
    per_km_fee: 5000,
    peak_hour_enabled: true,
    peak_hour_surcharge: 5000,
    small_order_threshold: 50000,
    small_order_fee: 5000,
    free_shipping_threshold: 300000,
    max_distance_km: 15,
    branches: [
      {
        id: 'b1',
        name: 'Cơ sở Quận 1',
        address: 'Quận 1, TP.HCM',
        latitude: 10.7769,
        longitude: 106.7009,
        is_active: true,
      },
      {
        id: 'b2',
        name: 'Cơ sở Thủ Đức',
        address: 'Thủ Đức, TP.HCM',
        latitude: 10.8506,
        longitude: 106.7719,
        is_active: true,
      },
    ],
  });

  it('charges base_fee (15.000đ) within 3km off-peak from nearest branch', () => {
    const quote = calculateDeliveryQuote({
      rules,
      subtotal: 120000,
      latitude: 10.86,
      longitude: 106.775,
      now: offPeak,
    });

    expect(quote.nearestBranch?.id).toBe('b2');
    expect(quote.distanceKm).toBeLessThanOrEqual(3);
    expect(quote.deliveryFee).toBe(15000);
    expect(quote.breakdown.extraKm).toBe(0);
    expect(quote.breakdown.peakHourSurcharge).toBe(0);
  });

  it('adds per_km_fee (5.000đ/km rounded up) beyond 3km', () => {
    // ~6.7km from b1 -> extraKm = ceil(6.7 - 3) = 4 -> 15k + 20k = 35k
    const quote = calculateDeliveryQuote({
      rules,
      subtotal: 120000,
      latitude: 10.72,
      longitude: 106.68,
      now: offPeak,
    });

    expect(quote.nearestBranch?.id).toBe('b1');
    expect(quote.distanceKm).toBeGreaterThan(6);
    expect(quote.breakdown.extraKm).toBe(Math.ceil((quote.distanceKm ?? 0) - 3));
    expect(quote.deliveryFee).toBe(15000 + quote.breakdown.extraKm * 5000);
  });

  it('adds peak hour surcharge (5.000đ) and small order fee (5.000đ) when applicable', () => {
    expect(isVietnamPeakHour(lunchPeak)).toBe(true);
    expect(isVietnamPeakHour(offPeak)).toBe(false);

    const quote = calculateDeliveryQuote({
      rules,
      subtotal: 35000, // < 50.000đ
      latitude: 10.86,
      longitude: 106.775,
      now: lunchPeak,
    });

    expect(quote.breakdown.peakHourSurcharge).toBe(5000);
    expect(quote.breakdown.smallOrderFee).toBe(5000);
    expect(quote.deliveryFee).toBe(25000); // 15k + 5k peak + 5k small order
  });

  it('supports optional free_distance_km (e.g. <= 2km free)', () => {
    const withFreeNear = { ...rules, free_distance_km: 2 };
    const quote = calculateDeliveryQuote({
      rules: withFreeNear,
      subtotal: 120000,
      latitude: 10.86,
      longitude: 106.775,
      now: offPeak,
    });

    expect(quote.isFreeByDistance).toBe(true);
    expect(quote.deliveryFee).toBe(0);
  });

  it('marks out of range when exceeding max_distance_km', () => {
    const quote = calculateDeliveryQuote({
      rules,
      subtotal: 120000,
      latitude: 21.0285,
      longitude: 105.8542,
      now: offPeak,
    });

    expect(quote.isOutOfRange).toBe(true);
  });
});
