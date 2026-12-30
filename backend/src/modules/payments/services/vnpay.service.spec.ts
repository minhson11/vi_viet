import { afterEach, describe, expect, it, vi } from 'vitest';
import { VnpayService } from './vnpay.service.js';

describe('VnpayService refund safety', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('never mocks refund success on production when VNPay returns error 99', async () => {
    const config = {
      get: vi.fn((key: string, defaultVal?: string) => {
        if (key === 'NODE_ENV') return 'production';
        if (key === 'VNPAY_SANDBOX_MOCK_REFUND') return 'true';
        if (key === 'VNP_TMN_CODE') return 'TESTTMN';
        if (key === 'VNP_HASH_SECRET') return 'secret-key-123';
        return defaultVal;
      }),
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: async () => ({
        vnp_ResponseCode: '99',
        vnp_Message: 'Unexpected error',
      }),
    } as Response);

    const service = new VnpayService(config as never);
    const result = await service.refundTransaction({
      merchantReference: 'VV-PAY-TEST-001',
      amount: 100000,
      transactionDate: new Date(),
      orderInfo: 'Hoan tien don hang',
      createBy: '1',
    });

    expect(result.isSuccess).toBe(false);
    expect(result.responseCode).toBe('99');
  });
});
