import { ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { refunds_status } from '@prisma/client';
import { RefundsService } from './refunds.service.js';
import { RefundCommandType } from '../dto/refund-command.dto.js';

describe('RefundsService concurrency protection', () => {
  it('throws ConflictException and does not call VNPay when refund was already claimed', async () => {
    const prisma = {
      refunds: {
        findUnique: vi.fn().mockResolvedValue({
          id: 10n,
          status: refunds_status.REQUESTED,
          amount: 120000,
          reason: 'Khách hủy',
          payments: {
            merchant_reference: 'VV-PAY-001',
            provider_transaction_id: '12345',
            paid_at: new Date(),
            created_at: new Date(),
            orders: { order_code: 'VV261230-AAA' },
          },
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const vnpay = {
      refundTransaction: vi.fn(),
    };

    const service = new RefundsService(prisma as never, vnpay as never);

    await expect(
      service.executeRefundCommand('1', '10', {
        type: RefundCommandType.TRIGGER_VNPAY_REFUND,
        commandKey: 'cmd-1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(vnpay.refundTransaction).not.toHaveBeenCalled();
  });
});
