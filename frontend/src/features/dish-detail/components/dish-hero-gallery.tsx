"use client";

import React from "react";
import Image from "next/image";
import { Clock, Flame, Zap } from "lucide-react";
import { Dish } from "@/features/admin-catalog/types";

interface DishHeroGalleryProps {
  dish: Dish;
  galleryImages: string[];
  selectedImageIndex: number;
  onSelectImageIndex: (index: number) => void;
  currentImageUrl: string;
}

export function DishHeroGallery({
  dish,
  galleryImages,
  selectedImageIndex,
  onSelectImageIndex,
  currentImageUrl,
}: DishHeroGalleryProps) {
  const spicyLevel = dish.spicy_level || 0;

  const spicyText =
    spicyLevel === 0
      ? "Không cay"
      : spicyLevel === 1
        ? "Cay nhẹ"
        : spicyLevel === 2
          ? "Cay vừa"
          : "Cay nồng";

  return (
    <div className="space-y-3">
      {/* Ảnh chính 4:3 sạch, không phủ badge che ảnh món */}
      <div className="relative rounded-2xl overflow-hidden bg-white border border-border/80 shadow-2xs">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#faf7f5]">
          <Image
            src={currentImageUrl}
            alt={dish.name}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 600px"
            className="object-cover object-center"
          />
        </div>
      </div>

      {/* Thumbnail góc chụp */}
      {galleryImages.length > 1 && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {galleryImages.map((imgUrl, idx) => {
            const isSelected = idx === selectedImageIndex;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectImageIndex(idx)}
                className={`relative w-18 sm:w-20 aspect-square rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer bg-white ${
                  isSelected
                    ? "border-brand-red"
                    : "border-border/70 hover:border-brand-red/40 opacity-75 hover:opacity-100"
                }`}
              >
                <Image
                  src={imgUrl}
                  alt={`${dish.name} - ảnh ${idx + 1}`}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Thanh thông số gọn trên 1 hàng */}
      <div className="grid grid-cols-3 divide-x divide-border/70 rounded-xl bg-white border border-border/80 py-3 text-center">
        <div className="px-2 flex flex-col items-center gap-0.5">
          <Clock className="w-4 h-4 text-ink-muted" />
          <span className="text-xs font-bold text-ink font-mono">
            {dish.prep_time_minutes ? `${dish.prep_time_minutes} phút` : "15 phút"}
          </span>
          <span className="text-[11px] text-ink-muted">Chế biến</span>
        </div>

        <div className="px-2 flex flex-col items-center gap-0.5">
          <Zap className="w-4 h-4 text-ink-muted" />
          <span className="text-xs font-bold text-ink font-mono">
            {dish.calories ? `${dish.calories} kcal` : "450 kcal"}
          </span>
          <span className="text-[11px] text-ink-muted">Năng lượng</span>
        </div>

        <div className="px-2 flex flex-col items-center gap-0.5">
          <Flame
            className={`w-4 h-4 ${spicyLevel > 0 ? "text-brand-red" : "text-ink-muted"}`}
          />
          <span className="text-xs font-bold text-ink">{spicyText}</span>
          <span className="text-[11px] text-ink-muted">Độ cay</span>
        </div>
      </div>
    </div>
  );
}
