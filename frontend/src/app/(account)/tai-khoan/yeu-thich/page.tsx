"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import { formatVND } from "@/lib/utils/currency";
import { userProfileApi, UserFavoriteDish } from "@/features/auth/api/user-profile.api";

export default function AccountFavoritesPage() {
  const [favorites, setFavorites] = useState<UserFavoriteDish[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadFavorites = async () => {
    setIsLoading(true);
    try {
      const list = await userProfileApi.getFavorites();
      setFavorites(list);
    } catch (err) {
      console.error("Failed to load favorites:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFavorites();
  }, []);

  const handleRemoveFavorite = async (dishId: string) => {
    try {
      await userProfileApi.removeFavorite(dishId);
      setFavorites((prev) => prev.filter((f) => f.dish_id !== dishId && f.id !== dishId));
    } catch (err) {
      console.error("Failed to remove favorite:", err);
    }
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-border/60 pb-3.5 flex items-baseline justify-between">
        <div>
          <h1 className="text-lg font-bold text-ink">Món yêu thích</h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Các món bạn đã lưu để đặt lại nhanh hơn
          </p>
        </div>
        <span className="text-xs text-ink-muted">{favorites.length} món</span>
      </div>

      {isLoading ? (
        <div className="py-10 text-center text-xs text-ink-muted">Đang tải...</div>
      ) : favorites.length === 0 ? (
        <div className="border border-dashed border-border rounded-xl py-10 px-6 text-center space-y-2.5">
          <Heart className="w-7 h-7 text-ink-light mx-auto" />
          <p className="text-sm font-semibold text-ink">Chưa có món yêu thích</p>
          <p className="text-xs text-ink-muted">
            Bấm biểu tượng trái tim ở trang món ăn để lưu vào danh sách này.
          </p>
          <Link href="/thuc-don" className="inline-block pt-1">
            <Button variant="primary" size="sm" className="rounded-lg text-white">
              <ShoppingBag className="w-3.5 h-3.5 mr-1.5" />
              <span>Xem thực đơn</span>
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {favorites.map((fav) => (
            <div
              key={fav.id || fav.dish_id}
              className="bg-white border border-border/80 rounded-xl overflow-hidden hover:border-brand-red/40 transition-colors flex flex-col justify-between"
            >
              <div>
                <Link href={`/mon/${fav.slug}`} className="block aspect-[4/3] bg-[#faf7f5] overflow-hidden">
                  {fav.image_url ? (
                    <img
                      src={fav.image_url}
                      alt={fav.name}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-ink-muted">
                      Chưa có ảnh
                    </div>
                  )}
                </Link>
                <div className="p-3.5">
                  {fav.category_name && (
                    <span className="text-[10px] font-semibold text-ink-muted uppercase tracking-wider block">
                      {fav.category_name}
                    </span>
                  )}
                  <Link href={`/mon/${fav.slug}`}>
                    <h3 className="font-bold text-sm text-ink hover:text-brand-red transition-colors line-clamp-1 mt-0.5">
                      {fav.name}
                    </h3>
                  </Link>
                  <p className="font-bold text-brand-red text-xs mt-1 font-mono">
                    {formatVND(fav.base_price)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 px-3.5 pb-3.5">
                <Link href={`/mon/${fav.slug}`} className="flex-1">
                  <Button variant="primary" size="sm" className="w-full text-xs rounded-lg text-white">
                    Đặt món
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleRemoveFavorite(fav.dish_id || fav.id)}
                  className="text-red-600 hover:bg-red-50 rounded-lg"
                  title="Bỏ thích"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
