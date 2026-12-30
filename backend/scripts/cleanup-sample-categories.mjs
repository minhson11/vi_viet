import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const isDryRun = process.argv.includes('--dry-run');
const isForce = process.argv.includes('--force');

async function main() {
  console.log('🔍 Đang tìm các danh mục có chứa chữ "mẫu" trong DB...');

  const allCategories = await prisma.categories.findMany({
    orderBy: { id: 'asc' },
    include: {
      dishes: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  const targetCategories = allCategories.filter((cat) =>
    cat.name.toLocaleLowerCase('vi-VN').includes('mẫu'),
  );

  if (targetCategories.length === 0) {
    console.log('✅ Không tìm thấy danh mục nào có chứa chữ "mẫu".');
    return;
  }

  console.log(`📋 Tìm thấy ${targetCategories.length} danh mục:`);
  for (const cat of targetCategories) {
    console.log(
      `  - [${cat.id.toString()}] ${cat.name} (slug: ${cat.slug}, số món: ${cat.dishes.length})`,
    );
    for (const dish of cat.dishes) {
      console.log(`      • Món [${dish.id.toString()}]: ${dish.name} (${dish.slug})`);
    }
  }

  if (isDryRun) {
    console.log('ℹ️ Chế độ --dry-run: chưa xóa dữ liệu nào.');
    return;
  }

  const categoryIds = targetCategories.map((c) => c.id);
  const dishIds = targetCategories.flatMap((c) => c.dishes.map((d) => d.id));

  if (dishIds.length > 0) {
    const orderItemCount = await prisma.order_items.count({
      where: { dish_id: { in: dishIds } },
    });

    if (orderItemCount > 0 && !isForce) {
      console.error(
        `⚠️ Có ${orderItemCount} order_items đang tham chiếu tới các món thuộc danh mục này. ` +
          'Nếu vẫn muốn xóa luôn các order_items liên quan, hãy chạy lại với cờ --force.',
      );
      process.exitCode = 1;
      return;
    }
  }

  await prisma.$transaction(async (tx) => {
    if (dishIds.length > 0) {
      if (isForce) {
        await tx.order_item_options.deleteMany({ where: { dish_id: { in: dishIds } } });
        await tx.order_items.deleteMany({ where: { dish_id: { in: dishIds } } });
      }

      await tx.cart_item_options.deleteMany({ where: { dish_id: { in: dishIds } } });
      await tx.cart_items.deleteMany({ where: { dish_id: { in: dishIds } } });
      await tx.option_values.deleteMany({ where: { dish_id: { in: dishIds } } });
      await tx.option_groups.deleteMany({ where: { dish_id: { in: dishIds } } });
      await tx.dish_variants.deleteMany({ where: { dish_id: { in: dishIds } } });
      await tx.story_sections.deleteMany({ where: { dish_id: { in: dishIds } } });
      await tx.dish_images.deleteMany({ where: { dish_id: { in: dishIds } } });
      await tx.dish_ingredients.deleteMany({ where: { dish_id: { in: dishIds } } });
      await tx.dish_tags.deleteMany({ where: { dish_id: { in: dishIds } } });
      await tx.favorites.deleteMany({ where: { dish_id: { in: dishIds } } });
      await tx.recommendation_items.deleteMany({ where: { dish_id: { in: dishIds } } });
      await tx.user_interactions.deleteMany({ where: { dish_id: { in: dishIds } } });

      const deletedDishes = await tx.dishes.deleteMany({
        where: { id: { in: dishIds } },
      });
      console.log(`🗑️ Đã xóa ${deletedDishes.count} món ăn liên quan.`);
    }

    const deletedCategories = await tx.categories.deleteMany({
      where: { id: { in: categoryIds } },
    });
    console.log(`✅ Đã xóa ${deletedCategories.count} danh mục có chữ "mẫu".`);
  });
}

main()
  .catch((err) => {
    console.error('❌ Lỗi khi xóa danh mục mẫu:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
