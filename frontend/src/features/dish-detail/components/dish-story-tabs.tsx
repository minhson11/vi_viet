"use client";

import React, { useState } from "react";
import { MessageSquare, Star } from "lucide-react";
import { Dish } from "@/features/admin-catalog/types";
import { ReviewItem } from "@/features/reviews/api/reviews.api";

interface DishStoryTabsProps {
  dish: Dish;
  reviews: ReviewItem[];
}

export function DishStoryTabs({ dish, reviews }: DishStoryTabsProps) {
  const [activeTab, setActiveTab] = useState<"story" | "ingredients" | "reviews">("story");

  const tabs: { key: "story" | "ingredients" | "reviews"; label: string }[] = [
    { key: "story", label: "Giới thiệu món" },
    { key: "ingredients", label: "Thành phần" },
    { key: "reviews", label: `Đánh giá (${reviews.length})` },
  ];

  return (
    <div id="dish-tabs-section">
      <div className="bg-white border border-border/80 rounded-2xl shadow-2xs overflow-hidden">
        {/* Tabs Header */}
        <div className="flex items-center gap-1 border-b border-border/70 px-4 sm:px-6 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-3.5 text-xs sm:text-sm font-semibold relative transition-colors shrink-0 cursor-pointer ${
                  isActive ? "text-brand-red" : "text-ink-muted hover:text-ink"
                }`}
              >
                {tab.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-red" />
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="p-5 sm:p-6">
          {activeTab === "story" && (
            <div className="max-w-3xl space-y-3">
              <h3 className="font-headline text-lg sm:text-xl font-bold text-ink">
                {dish.name}
              </h3>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed whitespace-pre-line">
                {dish.story ||
                  dish.description ||
                  "Món ăn được chế biến tươi mỗi ngày từ nguyên liệu chọn lọc theo công thức truyền thống của Vị Việt."}
              </p>
            </div>
          )}

          {activeTab === "ingredients" && (
            <div className="max-w-3xl space-y-4">
              {dish.ingredients && dish.ingredients.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {dish.ingredients.map((ing, iIdx) => (
                    <div
                      key={ing.id || iIdx}
                      className="px-3.5 py-2.5 rounded-lg bg-[#faf7f5] border border-border/70 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-ink">{ing.name}</span>
                      <div className="flex items-center gap-1.5">
                        {ing.note && (
                          <span className="text-[11px] text-ink-muted">{ing.note}</span>
                        )}
                        {ing.is_allergen && (
                          <span className="text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 whitespace-nowrap">
                            Có thể gây dị ứng
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                  Nguyên liệu được nhập tươi mỗi sáng, chế biến trong ngày và không dùng chất bảo quản.
                </p>
              )}
            </div>
          )}

          {activeTab === "reviews" && (
            <div className="max-w-3xl space-y-3">
              {reviews.length === 0 ? (
                <div className="text-center py-8 text-ink-muted space-y-1.5">
                  <MessageSquare className="w-7 h-7 mx-auto text-ink-light" />
                  <p className="text-sm font-semibold text-ink">Chưa có đánh giá nào</p>
                  <p className="text-xs">
                    Đánh giá từ khách đã đặt món sẽ hiển thị tại đây.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/60">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-brand-red-light text-brand-red flex items-center justify-center font-bold text-xs">
                            {(rev.author_display_name || rev.user_name || "K")
                              .charAt(0)
                              .toUpperCase()}
                          </div>
                          <div>
                            <span className="text-xs font-semibold text-ink block">
                              {rev.author_display_name || rev.user_name || "Khách hàng"}
                            </span>
                            <span className="text-[10px] text-ink-muted">
                              {new Date(rev.created_at).toLocaleDateString("vi-VN")}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i < rev.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-border"
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {(rev.comment || rev.content) && (
                        <p className="text-xs text-ink leading-relaxed">
                          {rev.comment || rev.content}
                        </p>
                      )}

                      {rev.images && rev.images.length > 0 && (
                        <div className="flex items-center gap-2 pt-1 flex-wrap">
                          {rev.images.map((imgUrl, imgIdx) => (
                            <a
                              key={imgIdx}
                              href={imgUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="w-14 h-14 rounded-lg overflow-hidden border border-border hover:opacity-85 transition-opacity"
                            >
                              <img
                                src={imgUrl}
                                alt={`Ảnh đánh giá ${imgIdx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      )}

                      {rev.reply && (
                        <div className="p-2.5 rounded-lg bg-[#faf7f5] border border-border/70 text-xs space-y-0.5">
                          <span className="font-semibold text-brand-red text-[11px] block">
                            Phản hồi từ cửa hàng
                          </span>
                          <p className="text-ink-muted text-[11px] leading-relaxed">
                            {rev.reply}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
