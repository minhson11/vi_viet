import { describe, expect, it, vi } from 'vitest';
import { PaymentsService } from './payments.service.js';

describe('PaymentsService VNPay return handling', () => {
  it('redirects with status=failed when settleVnpaySuccess rejects mismatched amount', async () => {
    const prisma = {
      payments: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1n,
          order_id: 2n,
          amount: 150000,
          status: 'PENDING',
          orders: { order_code: 'VV261230-001' },
        }),
      },
    };
    const vnpay = {
      verifySecureHash: vi.fn().mockReturnValue(true),
    };
    const config = {
      get: vi.fn((key: string) => {
        if (key === 'FRONTEND_PAYMENT_RESULT_URL') {
          return 'https://viviet.example/thanh-toan/ket-qua';
        }
        return undefined;
      }),
    };
    const events = {
      emitOrderUpdated: vi.fn(),
    };

    const service = new PaymentsService(
      prisma as never,
      vnpay as never,
      config as never,
      events as never,
    );

    const res = await service.handleVnpayReturn({
      vnp_TxnRef: 'VV-PAY-001',
      vnp_ResponseCode: '00',
      vnp_TransactionNo: '999',
      vnp_Amount: '10000000', // 100,000 VND != 150,000 VND
      vnp_SecureHash: 'valid',
    });

    expect(res.redirectUrl).toContain('status=failed');
    expect(events.emitOrderUpdated).not.toHaveBeenCalled();
  });
});
