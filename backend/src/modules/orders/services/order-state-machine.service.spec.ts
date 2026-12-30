import { describe, expect, it, vi } from 'vitest';
import {
  orders_payment_status,
  orders_status,
  payments_status,
} from '@prisma/client';
import { OrderStateMachineService } from './order-state-machine.service.js';

describe('OrderStateMachineService', () => {
  it('sets payment_status to REFUND_PENDING when cancelling a PAID order', async () => {
    const tx = {
      coupon_redemptions: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
      payments: {
        findFirst: vi.fn().mockResolvedValue({
          id: 5n,
          amount: 200000,
          status: payments_status.SUCCEEDED,
        }),
      },
      refunds: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 9n }),
      },
      orders: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      order_events: {
        create: vi.fn().mockResolvedValue({ id: 1n }),
      },
    };

    const prisma = {
      users: { findUnique: vi.fn().mockResolvedValue({ id: 1n }) },
      orders: {
        findUnique: vi.fn().mockResolvedValue({
          id: 100n,
          user_id: 2n,
          order_code: 'VV261230-PAID',
          status: orders_status.PENDING_CONFIRMATION,
          payment_status: orders_payment_status.PAID,
          payment_method: 'VNPAY',
        }),
      },
      $transaction: vi.fn(async (cb) => cb(tx)),
    };
    const events = { emitOrderUpdated: vi.fn() };

    const service = new OrderStateMachineService(
      prisma as never,
      events as never,
    );

    await service.transitionStatus('100', '1', {
      status: orders_status.CANCELLED,
      cancel_reason: 'Hết nguyên liệu',
    });

    expect(tx.orders.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: orders_status.CANCELLED,
          payment_status: orders_payment_status.REFUND_PENDING,
        }),
      }),
    );
    expect(tx.refunds.create).toHaveBeenCalledTimes(1);
    expect(events.emitOrderUpdated).toHaveBeenCalledWith(
      expect.objectContaining({
        status: orders_status.CANCELLED,
        paymentStatus: orders_payment_status.REFUND_PENDING,
      }),
    );
  });
});
