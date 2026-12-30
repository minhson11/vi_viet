"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { formatVND } from "@/lib/utils/currency";
import { Dish } from "@/features/admin-catalog/types";

interface DishRelatedSliderProps {
  relatedDishes: Dish[];
}

export function DishRelatedSlider({ relatedDishes }: DishRelatedSliderProps) {
  if (relatedDishes.length === 0) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-headline text-xl font-bold text-ink">
            Có thể bạn cũng thích
          </h3>
          <Link
            href="/thuc-don"
            className="text-xs font-semibold text-brand-red hover:underline flex items-center gap-1"
          >
            <span>Xem thực đơn</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {relatedDishes.slice(0, 4).map((rDish) => (
            <Link
              key={rDish.id}
              href={`/mon/${rDish.slug}`}
              className="group rounded-xl overflow-hidden bg-white border border-border/80 hover:border-brand-red/50 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#faf7f5]">
                  <Image
                    src={rDish.image_url || "/placeholder-dish.jpg"}
                    alt={rDish.name}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-3">
                  <p className="text-[11px] text-ink-muted line-clamp-1">
                    {rDish.category?.name || "Thực đơn"}
                  </p>
                  <h4 className="text-xs sm:text-sm font-bold text-ink group-hover:text-brand-red transition-colors line-clamp-1 mt-0.5">
                    {rDish.name}
                  </h4>
                </div>
              </div>
              <div className="px-3 pb-3 flex items-center justify-between">
                <span className="text-xs sm:text-sm font-bold font-mono text-brand-red">
                  {formatVND(Number(rDish.base_price || 0))}
                </span>
                <span className="text-[11px] text-ink-muted group-hover:text-brand-red">
                  Xem →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
