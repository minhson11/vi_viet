import { BadRequestException } from '@nestjs/common';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ReportsService } from './reports.service.js';

describe('ReportsService', () => {
  let service: ReportsService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      $queryRaw: vi.fn(),
      users: {
        count: vi.fn(),
      },
      order_items: {
        groupBy: vi.fn(),
      },
      dishes: {
        findMany: vi.fn(),
      },
    };
    service = new ReportsService(prismaMock);
  });

  describe('getSummary', () => {
    it('tính chính xác doanh thu, loại trừ đơn hủy đã thanh toán và chia AOV đúng mẫu số', async () => {
      prismaMock.$queryRaw.mockResolvedValue([
        {
          date_key: '2026-11-05',
          status: 'COMPLETED',
          payment_status: 'PAID',
          payment_method: 'VNPAY',
          order_count: 1n,
          revenue_sum: '150000',
        },
        {
          date_key: '2026-11-05',
          status: 'PREPARING',
          payment_status: 'PAID',
          payment_method: 'VNPAY',
          order_count: 1n,
          revenue_sum: '250000',
        },
        {
          date_key: '2026-11-06',
          status: 'CANCELLED',
          payment_status: 'PAID',
          payment_method: 'VNPAY',
          order_count: 1n,
          revenue_sum: '100000',
        },
      ]);
      prismaMock.users.count.mockResolvedValue(5);

      const result = await service.getSummary({
        from: '2026-11-01T00:00:00Z',
        to: '2026-11-10T23:59:59Z',
      });

      expect(result.orders.total).toBe(3);
      expect(result.orders.completed).toBe(1);
      expect(result.orders.cancelled).toBe(1);
      expect(result.orders.pending).toBe(1);
      // Đơn CANCELLED + PAID không được cộng vào doanh thu
      expect(result.financial.total_revenue).toBe(400000);
      // AOV chia cho 2 đơn tính doanh thu (COMPLETED + PREPARING/PAID), không chia cho 1
      expect(result.financial.average_order_value).toBe(200000);
      expect(result.customers.new_registered).toBe(5);
      expect(result.daily_revenue.length).toBe(2);
    });

    it('chặn khoảng ngày vượt quá 365 ngày', async () => {
      await expect(
        service.getSummary({
          from: '2024-01-01T00:00:00Z',
          to: '2026-01-01T00:00:00Z',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('getTopDishes', () => {
    it('gom nhóm bằng groupBy và ghép metadata món ăn', async () => {
      prismaMock.order_items.groupBy.mockResolvedValue([
        {
          dish_id: BigInt(101),
          _sum: { quantity: 5, line_total: '325000' },
        },
        {
          dish_id: BigInt(102),
          _sum: { quantity: 1, line_total: '55000' },
        },
      ]);
      prismaMock.dishes.findMany.mockResolvedValue([
        {
          id: BigInt(101),
          name: 'Phở Bò Tái Lăn',
          slug: 'pho-bo-tai-lan',
          dish_images: [{ asset_path: '/images/pho.jpg' }],
        },
        {
          id: BigInt(102),
          name: 'Bún Chả Hà Nội',
          slug: 'bun-cha-ha-noi',
          dish_images: [{ asset_path: '/images/buncha.jpg' }],
        },
      ]);

      const result = await service.getTopDishes({ limit: 5 });

      expect(result.items.length).toBe(2);
      expect(result.items[0]).toMatchObject({
        dishId: '101',
        totalSold: 5,
        revenue: 325000,
      });
      expect(result.items[1]).toMatchObject({
        dishId: '102',
        totalSold: 1,
        revenue: 55000,
      });
    });
  });
});
