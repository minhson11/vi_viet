import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../../database/prisma.service.js';
import {
  NormalizedDeliveryRules,
  normalizeDeliveryRules,
} from '../../../store/domain/delivery-pricing.policy.js';

let sharedCachedSettings: {
  data: {
    paymentTimeoutMinutes: number;
    defaultDeliveryFee: number;
    freeShippingThreshold: number;
    acceptingOrders: boolean;
    deliveryRules: NormalizedDeliveryRules;
  };
  expiresAt: number;
} | null = null;

export function invalidateStoreSettingsCache(): void {
  sharedCachedSettings = null;
}

@Injectable()
export class StoreSettingsQueryService {
  private readonly logger = new Logger(StoreSettingsQueryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  public invalidateCache(): void {
    invalidateStoreSettingsCache();
  }

  async getSettings() {
    const now = Date.now();
    if (sharedCachedSettings && now < sharedCachedSettings.expiresAt) {
      return sharedCachedSettings.data;
    }

    const fallbackTimeout =
      Number(this.config.get<string>('PAYMENT_TIMEOUT_MINUTES', '15')) || 15;
    const fallbackDeliveryFee =
      Number(this.config.get<string>('DEFAULT_DELIVERY_FEE', '20000')) || 20000;
    const fallbackRules = normalizeDeliveryRules(
      null,
      fallbackDeliveryFee,
      300000,
      15,
    );

    try {
      const settings = await this.prisma.store_settings.findFirst();
      if (!settings) {
        const result = {
          paymentTimeoutMinutes: fallbackTimeout,
          defaultDeliveryFee: fallbackDeliveryFee,
          freeShippingThreshold: 300000,
          acceptingOrders: true,
          deliveryRules: fallbackRules,
        };
        sharedCachedSettings = { data: result, expiresAt: now + 30_000 };
        return result;
      }

      const deliveryRules = normalizeDeliveryRules(
        settings.delivery_rules,
        fallbackDeliveryFee,
        300000,
        15,
      );

      const result = {
        paymentTimeoutMinutes:
          settings.payment_timeout_minutes || fallbackTimeout,
        defaultDeliveryFee: deliveryRules.base_fee,
        freeShippingThreshold: deliveryRules.free_shipping_threshold,
        acceptingOrders: settings.accepting_orders,
        deliveryRules,
      };
      sharedCachedSettings = { data: result, expiresAt: now + 30_000 };
      return result;
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Could not read store settings from DB, using fallback: ${errorMsg}`,
      );
      return {
        paymentTimeoutMinutes: fallbackTimeout,
        defaultDeliveryFee: fallbackDeliveryFee,
        freeShippingThreshold: 300000,
        acceptingOrders: true,
        deliveryRules: fallbackRules,
      };
    }
  }
}
