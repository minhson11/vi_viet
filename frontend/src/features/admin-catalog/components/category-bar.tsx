"use client";

import React from "react";
import { Category } from "../types";
import { cn } from "@/lib/utils/cn";
import { Plus, Edit2, Layers } from "lucide-react";

interface CategoryBarProps {
  categories: Category[];
  totalDishesCount?: number;
  selectedCategoryId?: string;
  onSelectCategory: (id: string | undefined) => void;
  onAddCategory: () => void;
  onEditCategory: (cat: Category) => void;
}

export const CategoryBar: React.FC<CategoryBarProps> = ({
  categories,
  totalDishesCount,
  selectedCategoryId,
  onSelectCategory,
  onAddCategory,
  onEditCategory,
}) => {
  return (
    <div className="w-full bg-white border border-border/80 rounded-xl p-4 shadow-2xs space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-ink">
          <Layers className="w-4 h-4 text-brand-red" />
          <span>Danh mục thực đơn ({categories.length})</span>
        </div>
        <button
          type="button"
          onClick={onAddCategory}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-red hover:text-brand-red-hover hover:underline cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Thêm danh mục</span>
        </button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
        {/* All button */}
        <button
          type="button"
          onClick={() => onSelectCategory(undefined)}
          className={cn(
            "px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer border",
            selectedCategoryId === undefined
              ? "bg-brand-red text-white border-brand-red"
              : "bg-[#faf7f5] text-ink border-border/70 hover:border-brand-red/50"
          )}
        >
          <span>Tất cả món</span>
          {totalDishesCount !== undefined && (
            <span
              className={cn(
                "text-[10px] px-1.5 py-0.2 rounded-full font-bold",
                selectedCategoryId === undefined
                  ? "bg-white/20 text-white"
                  : "bg-white text-ink border border-border/70"
              )}
            >
              {totalDishesCount}
            </span>
          )}
        </button>

        {/* Categories pills */}
        {categories.map((cat) => {
          const isSelected = selectedCategoryId === cat.id;

          return (
            <div
              key={cat.id}
              className={cn(
                "group relative px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer border",
                isSelected
                  ? "bg-brand-red text-white border-brand-red font-semibold"
                  : "bg-white text-ink border-border/70 hover:bg-[#faf7f5] hover:border-brand-red/40"
              )}
              onClick={() => onSelectCategory(cat.id)}
            >
              <span>{cat.name}</span>
              {cat.dish_count !== undefined && (
                <span
                  className={cn(
                    "text-[10px] px-1.5 py-0.2 rounded-full font-bold",
                    isSelected
                      ? "bg-white/20 text-white"
                      : "bg-[#faf7f5] text-ink-muted border border-border/70"
                  )}
                >
                  {cat.dish_count}
                </span>
              )}
              <button
                type="button"
                title="Chỉnh sửa danh mục"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditCategory(cat);
                }}
                className={cn(
                  "p-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer",
                  isSelected ? "hover:bg-white/20 text-white" : "hover:bg-border/60 text-ink-muted"
                )}
              >
                <Edit2 className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

