"use client";

import React from "react";
import Link from "next/link";
import {
  Star,
  Check,
  ShoppingBag,
  Minus,
  Plus,
  CheckCircle2,
  Flame,
  Utensils,
  Leaf,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatVND } from "@/lib/utils/currency";
import { Dish, DishVariant, OptionGroup } from "@/features/admin-catalog/types";

interface DishCustomizerFormProps {
  dish: Dish;
  reviewsCount: number;
  selectedVariant: DishVariant | null;
  onSelectVariant: (v: DishVariant) => void;
  selectedOptions: Record<string, string[]>;
  onToggleOption: (group: OptionGroup, itemId: string) => void;
  quantity: number;
  onChangeQuantity: (updater: (q: number) => number) => void;
  specialNotes: string;
  onChangeSpecialNotes: (notes: string) => void;
  unitPrice: number;
  totalPrice: number;
  isAdding: boolean;
  addedSuccess: boolean;
  onAddToCart: () => void;
}

export function DishCustomizerForm({
  dish,
  reviewsCount,
  selectedVariant,
  onSelectVariant,
  selectedOptions,
  onToggleOption,
  quantity,
  onChangeQuantity,
  specialNotes,
  onChangeSpecialNotes,
  unitPrice,
  totalPrice,
  isAdding,
  addedSuccess,
  onAddToCart,
}: DishCustomizerFormProps) {
  return (
    <div className="lg:col-span-6 lg:sticky lg:top-24 bg-white border border-border/80 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
      {/* Tiêu đề & giá */}
      <div className="space-y-2 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2 flex-wrap text-xs">
          {dish.category?.name && (
            <span className="font-semibold text-brand-red">{dish.category.name}</span>
          )}
          {reviewsCount > 0 && (
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById("dish-tabs-section")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className="inline-flex items-center gap-1 text-ink-muted hover:text-ink cursor-pointer"
            >
              <span>·</span>
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-ink">5.0</span>
              <span>({reviewsCount} đánh giá)</span>
            </button>
          )}
        </div>

        <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink leading-tight">
          {dish.name}
        </h1>

        <div className="text-2xl font-bold font-mono text-brand-red pt-0.5">
          {formatVND(unitPrice)}
        </div>

        {/* Nhãn món ăn */}
        {dish.tags && dish.tags.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            {dish.tags.map((tItem, tIdx) => {
              const tag = tItem.tag;
              const code = (tag.slug || tag.name || "").toLowerCase();

              if (code.includes("ban-chay") || code.includes("bán chạy") || code.includes("hot")) {
                return (
                  <span
                    key={tag.id || tIdx}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                  >
                    <Flame className="w-3 h-3 text-amber-600" />
                    <span>{tag.name}</span>
                  </span>
                );
              }

              if (code.includes("dac-san") || code.includes("đặc sản") || code.includes("heritage")) {
                return (
                  <span
                    key={tag.id || tIdx}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-brand-red-light text-brand-red border border-brand-red/20"
                  >
                    <Utensils className="w-3 h-3" />
                    <span>{tag.name}</span>
                  </span>
                );
              }

              if (code.includes("thanh-dam") || code.includes("it-cay") || code.includes("chay") || code.includes("healthy")) {
                return (
                  <span
                    key={tag.id || tIdx}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200"
                  >
                    <Leaf className="w-3 h-3 text-emerald-600" />
                    <span>{tag.name}</span>
                  </span>
                );
              }

              return (
                <span
                  key={tag.id || tIdx}
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#faf7f5] text-ink-muted border border-border/80"
                >
                  #{tag.name}
                </span>
              );
            })}
          </div>
        )}

        {dish.description && (
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed pt-1">
            {dish.description}
          </p>
        )}
      </div>

      {/* Chọn khẩu phần / biến thể */}
      {dish.variants && dish.variants.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-ink">Chọn khẩu phần</span>
            <span className="text-[11px] text-ink-muted">Bắt buộc</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {dish.variants.map((v) => {
              const isSelected = selectedVariant?.id === v.id;
              const adj = Number(v.price_adjustment || 0);

              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectVariant(v)}
                  className={`px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? "border-brand-red bg-brand-red-light/60 text-brand-red"
                      : "border-border bg-white hover:bg-[#faf7f5] text-ink"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-xs font-semibold block truncate">{v.name}</span>
                    <span className="text-[11px] text-ink-muted font-mono">
                      {adj > 0 ? `+${formatVND(adj)}` : "Tiêu chuẩn"}
                    </span>
                  </div>
                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? "border-brand-red bg-brand-red text-white"
                        : "border-border bg-white"
                    }`}
                  >
                    {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Tùy chọn thêm / Topping */}
      {dish.option_groups && dish.option_groups.length > 0 && (
        <div className="space-y-4 pt-1 border-t border-border/60">
          {dish.option_groups.map((group, gIdx) => {
            const gId = group.id || `group-${gIdx}`;
            const selectedForGroup = group.id ? selectedOptions[group.id] || [] : [];

            return (
              <div key={gId} className="space-y-2 pt-2 first:pt-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-ink">{group.name}</h4>
                    <span className="text-[11px] text-ink-muted">
                      {group.max_choices === 1
                        ? "Chọn tối đa 1"
                        : `Chọn tối đa ${group.max_choices || "nhiều"}`}
                    </span>
                  </div>
                  {group.is_required && (
                    <span className="text-[10px] font-semibold text-brand-red bg-brand-red-light px-2 py-0.5 rounded">
                      Bắt buộc
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {group.items?.map((item, itemIdx) => {
                    const itemId = item.id || `item-${itemIdx}`;
                    const isChecked = item.id ? selectedForGroup.includes(item.id) : false;
                    const extra = Number(item.price_adjustment || 0);

                    return (
                      <label
                        key={itemId}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          isChecked
                            ? "border-brand-red/60 bg-brand-red-light/40 text-ink font-medium"
                            : "border-border/70 hover:bg-[#faf7f5] text-ink"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type={group.max_choices === 1 ? "radio" : "checkbox"}
                            name={`group-${gId}`}
                            checked={isChecked}
                            onChange={() => item.id && onToggleOption(group, item.id)}
                            className="w-4 h-4 accent-brand-red cursor-pointer"
                          />
                          <span>{item.name}</span>
                        </div>
                        {extra > 0 && (
                          <span className="text-ink-muted font-mono text-[11px]">
                            +{formatVND(extra)}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Ghi chú */}
      <div className="space-y-1.5 pt-2 border-t border-border/60">
        <label className="text-xs font-bold text-ink block">
          Ghi chú cho quán (không bắt buộc)
        </label>
        <input
          type="text"
          placeholder="Ít cay, không hành, để riêng nước dùng..."
          value={specialNotes}
          onChange={(e) => onChangeSpecialNotes(e.target.value)}
          className="w-full h-10 px-3.5 text-xs bg-[#faf7f5] border border-border rounded-lg focus:outline-none focus:border-brand-red text-ink placeholder:text-ink-light"
        />
      </div>

      {/* Số lượng & Nút thêm vào giỏ */}
      <div className="pt-3 border-t border-border/60 space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center border border-border rounded-xl bg-[#faf7f5] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onChangeQuantity((q) => Math.max(1, q - 1))}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white text-ink transition-colors cursor-pointer"
              aria-label="Giảm số lượng"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-10 text-center text-sm font-bold font-mono text-ink">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => onChangeQuantity((q) => q + 1)}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white text-ink transition-colors cursor-pointer"
              aria-label="Tăng số lượng"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <Button
            variant="primary"
            size="lg"
            className="flex-1 h-11 rounded-xl text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
            onClick={onAddToCart}
            disabled={isAdding}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              {isAdding ? "Đang thêm..." : `Thêm vào giỏ · ${formatVND(totalPrice)}`}
            </span>
          </Button>
        </div>

        {addedSuccess && (
          <div className="px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              Đã thêm vào giỏ hàng
            </span>
            <Link
              href="/gio-hang"
              className="font-semibold underline text-emerald-900 hover:text-emerald-700 ml-2 shrink-0"
            >
              Xem giỏ hàng →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
