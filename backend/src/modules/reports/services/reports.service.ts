import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import { QueryReportDto } from '../dto/query-report.dto.js';
import { QueryTopDishesDto } from '../dto/query-top-dishes.dto.js';

const MAX_REPORT_DAYS = 365;

interface DailyOrderAggregateRow {
  date_key: string;
  status: string;
  payment_status: string;
  payment_method: string;
  order_count: bigint | number;
  revenue_sum: string | number | null;
}

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(private readonly prisma: PrismaService) {}

  private resolveDateRange(from?: string, to?: string) {
    const toDate = to ? new Date(to) : new Date();
    const fromDate = from
      ? new Date(from)
      : new Date(toDate.getTime() - 30 * 24 * 60 * 60 * 1000);

    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
      throw new BadRequestException('Khoảng thời gian báo cáo không hợp lệ.');
    }
    if (fromDate > toDate) {
      throw new BadRequestException(
        'Ngày bắt đầu (from) phải nhỏ hơn hoặc bằng ngày kết thúc (to).',
      );
    }
    const diffDays =
      (toDate.getTime() - fromDate.getTime()) / (24 * 60 * 60 * 1000);
    if (diffDays > MAX_REPORT_DAYS) {
      throw new BadRequestException(
        `Khoảng thời gian báo cáo tối đa là ${MAX_REPORT_DAYS} ngày.`,
      );
    }
    return { fromDate, toDate };
  }

  /**
   * Tính toán báo cáo tổng quan kinh doanh & doanh thu (API-79)
   * Tổng hợp trực tiếp bằng SQL để không kéo toàn bộ bảng orders vào RAM.
   */
  async getSummary(query: QueryReportDto) {
    const { fromDate, toDate } = this.resolveDateRange(query.from, query.to);

    const [rows, newCustomersCount] = await Promise.all([
      this.prisma.$queryRaw<DailyOrderAggregateRow[]>`
        SELECT
          DATE_FORMAT(DATE_ADD(created_at, INTERVAL 7 HOUR), '%Y-%m-%d') AS date_key,
          status,
          payment_status,
          payment_method,
          COUNT(*) AS order_count,
          SUM(total_amount) AS revenue_sum
        FROM orders
        WHERE created_at >= ${fromDate} AND created_at <= ${toDate}
        GROUP BY date_key, status, payment_status, payment_method
      `,
      this.prisma.users.count({
        where: {
          role: 'CUSTOMER',
          created_at: {
            gte: fromDate,
            lte: toDate,
          },
        },
      }),
    ]);

    let totalOrders = 0;
    let totalRevenue = 0;
    let revenueOrdersCount = 0;
    let completedOrdersCount = 0;
    let cancelledOrdersCount = 0;
    let pendingOrdersCount = 0;
    let vnpayCount = 0;
    let vnpayRevenue = 0;
    let codCount = 0;
    let codRevenue = 0;

    const dailyMap = new Map<string, { revenue: number; orderCount: number }>();

    for (const row of rows) {
      const count = Number(row.order_count || 0);
      const amount = Number(row.revenue_sum || 0);
      totalOrders += count;

      const isCancelledOrFailed =
        row.status === 'CANCELLED' || row.status === 'DELIVERY_FAILED';
      const isRevenueOrder =
        !isCancelledOrFailed &&
        (row.status === 'COMPLETED' || row.payment_status === 'PAID');

      if (row.status === 'COMPLETED') {
        completedOrdersCount += count;
      } else if (row.status === 'CANCELLED') {
        cancelledOrdersCount += count;
      } else {
        pendingOrdersCount += count;
      }

      if (isRevenueOrder) {
        totalRevenue += amount;
        revenueOrdersCount += count;
      }

      if (row.payment_method === 'VNPAY') {
        vnpayCount += count;
        if (isRevenueOrder) vnpayRevenue += amount;
      } else {
        codCount += count;
        if (isRevenueOrder) codRevenue += amount;
      }

      const dateKey = String(row.date_key);
      const existing = dailyMap.get(dateKey) || { revenue: 0, orderCount: 0 };
      existing.orderCount += count;
      if (isRevenueOrder) {
        existing.revenue += amount;
      }
      dailyMap.set(dateKey, existing);
    }

    const averageOrderValue =
      revenueOrdersCount > 0
        ? Math.round(totalRevenue / revenueOrdersCount)
        : 0;

    const dailyRevenue = Array.from(dailyMap.entries())
      .map(([date, val]) => ({
        date,
        revenue: val.revenue,
        order_count: val.orderCount,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      period: {
        from: fromDate.toISOString(),
        to: toDate.toISOString(),
      },
      orders: {
        total: totalOrders,
        completed: completedOrdersCount,
        cancelled: cancelledOrdersCount,
        pending: pendingOrdersCount,
      },
      financial: {
        total_revenue: totalRevenue,
        average_order_value: averageOrderValue,
      },
      payment_methods: {
        vnpay: {
          count: vnpayCount,
          revenue: vnpayRevenue,
        },
        cod: {
          count: codCount,
          revenue: codRevenue,
        },
      },
      daily_revenue: dailyRevenue,
      customers: {
        new_registered: newCustomersCount,
      },
    };
  }

  /**
   * Lấy danh sách món ăn bán chạy nhất trong kỳ (API-80)
   * Gom nhóm trực tiếp ở DB bằng groupBy thay vì tải toàn bộ order_items vào RAM.
   */
  async getTopDishes(query: QueryTopDishesDto) {
    const { fromDate, toDate } = this.resolveDateRange(query.from, query.to);
    const limit = query.limit || 10;

    const grouped = await this.prisma.order_items.groupBy({
      by: ['dish_id'],
      where: {
        orders: {
          created_at: {
            gte: fromDate,
            lte: toDate,
          },
          status: {
            notIn: ['CANCELLED', 'DELIVERY_FAILED'],
          },
          OR: [{ status: 'COMPLETED' }, { payment_status: 'PAID' }],
        },
      },
      _sum: {
        quantity: true,
        line_total: true,
      },
      orderBy: [
        { _sum: { quantity: 'desc' } },
        { _sum: { line_total: 'desc' } },
      ],
      take: limit,
    });

    const dishIds = grouped.map((g) => g.dish_id);
    const dishes =
      dishIds.length > 0
        ? await this.prisma.dishes.findMany({
            where: { id: { in: dishIds } },
            select: {
              id: true,
              name: true,
              slug: true,
              dish_images: {
                where: { kind: 'COVER' },
                take: 1,
                select: { asset_path: true },
              },
            },
          })
        : [];
    const dishMap = new Map(dishes.map((d) => [d.id.toString(), d]));

    const topDishes = grouped.map((row) => {
      const dishId = row.dish_id.toString();
      const dishObj = dishMap.get(dishId);
      return {
        dishId,
        name: dishObj?.name || `Món #${dishId}`,
        slug: dishObj?.slug || '',
        coverUrl: dishObj?.dish_images[0]?.asset_path || null,
        totalSold: Number(row._sum.quantity || 0),
        revenue: Number(row._sum.line_total || 0),
      };
    });

    return {
      period: {
        from: fromDate.toISOString(),
        to: toDate.toISOString(),
      },
      limit,
      items: topDishes,
    };
  }

  /**
   * Tổng hợp nhanh các chỉ số KPI của Admin Dashboard trong 1 request thay vì gọi nhiều API rời rạc
   */
  async getDashboardKpis() {
    const [
      categoryCount,
      dishCount,
      kitchenQueueCount,
      customerCount,
      reviewStats,
    ] = await Promise.all([
      this.prisma.categories.count(),
      this.prisma.dishes.count({ where: { deleted_at: null } }),
      this.prisma.orders.count({
        where: { status: { in: ['CONFIRMED', 'PREPARING'] } },
      }),
      this.prisma.users.count({ where: { role: 'CUSTOMER' } }),
      this.prisma.reviews.aggregate({
        where: { visibility: 'VISIBLE' },
        _avg: { rating: true },
        _count: { id: true },
      }),
    ]);

    return {
      category_count: categoryCount,
      dish_count: dishCount,
      kitchen_queue_count: kitchenQueueCount,
      customer_count: customerCount,
      review_count: reviewStats._count.id,
      average_rating: reviewStats._avg.rating
        ? Number(reviewStats._avg.rating.toFixed(1))
        : 5.0,
    };
  }
}
