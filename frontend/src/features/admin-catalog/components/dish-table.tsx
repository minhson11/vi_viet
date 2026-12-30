"use client";

import React from "react";
import Link from "next/link";
import { Dish } from "../types";
import { formatVND } from "@/lib/utils/currency";
import {
  Edit,
  Trash2,
  Image as ImageIcon,
  Search,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

export type DishStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";
export type DishPriceFilter = "ALL" | "UNDER_50K" | "50K_100K" | "OVER_100K";
export type DishSpicyFilter = "ALL" | "NON_SPICY" | "SPICY";
export type DishSortOption = "DEFAULT" | "PRICE_ASC" | "PRICE_DESC" | "NAME_ASC";

interface DishTableProps {
  dishes: Dish[];
  totalFiltered: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  statusFilter: DishStatusFilter;
  statusCounts: { all: number; active: number; inactive: number };
  onStatusFilterChange: (next: DishStatusFilter) => void;
  priceFilter: DishPriceFilter;
  onPriceFilterChange: (next: DishPriceFilter) => void;
  spicyFilter: DishSpicyFilter;
  onSpicyFilterChange: (next: DishSpicyFilter) => void;
  sortBy: DishSortOption;
  onSortChange: (next: DishSortOption) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  onToggleActive: (id: string, active: boolean) => void;
  onDeleteDish: (id: string) => void;
}

export const DishTable: React.FC<DishTableProps> = ({
  dishes,
  totalFiltered,
  page,
  pageSize,
  totalPages,
  onPageChange,
  onPageSizeChange,
  isLoading,
  searchQuery,
  onSearchChange,
  statusFilter,
  statusCounts,
  onStatusFilterChange,
  priceFilter,
  onPriceFilterChange,
  spicyFilter,
  onSpicyFilterChange,
  sortBy,
  onSortChange,
  hasActiveFilters,
  onResetFilters,
  onToggleActive,
  onDeleteDish,
}) => {
  const startRow = totalFiltered === 0 ? 0 : (page - 1) * pageSize + 1;
  const endRow = Math.min(page * pageSize, totalFiltered);

  const pageNumbers = (() => {
    const pages: number[] = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, start + 4);
    const adjustedStart = Math.max(1, end - 4);
    for (let i = adjustedStart; i <= end; i++) pages.push(i);
    return pages;
  })();

  return (
    <div className="w-full">
      {/* Compact Filter Toolbar */}
      <div className="px-4 py-3 border-b border-neutral-200 flex flex-wrap items-center gap-2.5 bg-white">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo tên món, đường dẫn..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full h-8 pl-8 pr-3 bg-neutral-50 border border-neutral-200 rounded-md text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-400 focus:bg-white"
          />
        </div>

        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value as DishStatusFilter)}
          aria-label="Lọc theo trạng thái"
          className="h-8 px-2.5 bg-white border border-neutral-200 rounded-md text-xs text-neutral-700 font-medium focus:outline-none focus:border-neutral-400"
        >
          <option value="ALL">Trạng thái: Tất cả ({statusCounts.all})</option>
          <option value="ACTIVE">Đang bán ({statusCounts.active})</option>
          <option value="INACTIVE">Tạm ẩn ({statusCounts.inactive})</option>
        </select>

        {/* Price Filter */}
        <select
          value={priceFilter}
          onChange={(e) => onPriceFilterChange(e.target.value as DishPriceFilter)}
          aria-label="Lọc theo khoảng giá"
          className="h-8 px-2.5 bg-white border border-neutral-200 rounded-md text-xs text-neutral-700 font-medium focus:outline-none focus:border-neutral-400"
        >
          <option value="ALL">Mức giá: Tất cả</option>
          <option value="UNDER_50K">Dưới 50.000 đ</option>
          <option value="50K_100K">50.000 – 100.000 đ</option>
          <option value="OVER_100K">Trên 100.000 đ</option>
        </select>

        {/* Spicy Filter */}
        <select
          value={spicyFilter}
          onChange={(e) => onSpicyFilterChange(e.target.value as DishSpicyFilter)}
          aria-label="Lọc theo độ cay"
          className="h-8 px-2.5 bg-white border border-neutral-200 rounded-md text-xs text-neutral-700 font-medium focus:outline-none focus:border-neutral-400"
        >
          <option value="ALL">Độ cay: Tất cả</option>
          <option value="NON_SPICY">Không cay</option>
          <option value="SPICY">Có cay</option>
        </select>

        {/* Sort */}
        <select
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as DishSortOption)}
          aria-label="Sắp xếp món ăn"
          className="h-8 px-2.5 bg-white border border-neutral-200 rounded-md text-xs text-neutral-700 font-medium focus:outline-none focus:border-neutral-400"
        >
          <option value="DEFAULT">Sắp xếp: Mặc định</option>
          <option value="PRICE_ASC">Giá: Thấp → Cao</option>
          <option value="PRICE_DESC">Giá: Cao → Thấp</option>
          <option value="NAME_ASC">Tên: A → Z</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-brand-red transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Đặt lại</span>
          </button>
        )}
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-semibold text-neutral-500">
            <tr>
              <th className="py-2.5 pl-4 pr-3">Món ăn</th>
              <th className="py-2.5 px-3">Danh mục</th>
              <th className="py-2.5 px-3 text-right">Giá cơ bản</th>
              <th className="py-2.5 px-3 text-center">Cấu hình</th>
              <th className="py-2.5 px-3 text-center">Trạng thái</th>
              <th className="py-2.5 pl-3 pr-4 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200/75">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-neutral-400">
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : dishes.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-neutral-500">
                  Không có món ăn nào khớp với bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              dishes.map((dish) => {
                const variantCount = dish.variants?.length || 0;
                const optionGroupCount = dish.option_groups?.length || 0;
                const thumbSrc =
                  typeof dish.image_url === "string"
                    ? dish.image_url
                    : (dish.image_url as any)?.asset_path;

                return (
                  <tr
                    key={dish.id}
                    className="hover:bg-neutral-50/90 transition-colors"
                  >
                    {/* Dish Thumbnail + Name + Slug */}
                    <td className="py-2.5 pl-4 pr-3">
                      <div className="flex items-center gap-3 min-w-[220px]">
                        <div className="w-10 h-10 rounded-md bg-neutral-100 border border-neutral-200 overflow-hidden flex items-center justify-center shrink-0">
                          {thumbSrc ? (
                            <img
                              src={thumbSrc}
                              alt={dish.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="w-4 h-4 text-neutral-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/admin/menu/${dish.id}`}
                            className="font-semibold text-[13px] text-neutral-900 hover:text-brand-red transition-colors line-clamp-1"
                          >
                            {dish.name}
                          </Link>
                          <div className="flex items-center gap-2 text-[11px] text-neutral-400 font-mono">
                            <span className="truncate max-w-[220px]">/{dish.slug}</span>
                            {dish.spicy_level > 0 && (
                              <span className="text-brand-red font-sans font-medium">
                                · Cay {dish.spicy_level}/3
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-2.5 px-3 text-neutral-600 whitespace-nowrap">
                      {dish.category?.name || "—"}
                    </td>

                    {/* Price */}
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-neutral-900 whitespace-nowrap">
                      {formatVND(dish.base_price)}
                    </td>

                    {/* Variants & Option groups */}
                    <td className="py-2.5 px-3 text-center text-neutral-500 font-mono whitespace-nowrap">
                      {variantCount} size · {optionGroupCount} nhóm
                    </td>

                    {/* Status Dot Toggle */}
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleActive(dish.id, !dish.is_active)}
                        title="Bấm để chuyển trạng thái bán"
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                          dish.is_active
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            : "bg-neutral-100 text-neutral-600 border-neutral-200 hover:bg-neutral-200"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            dish.is_active ? "bg-emerald-500" : "bg-neutral-400"
                          }`}
                        />
                        <span>{dish.is_active ? "Đang bán" : "Tạm ẩn"}</span>
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/mon/${dish.slug}`}
                          target="_blank"
                          title="Xem trên storefront"
                          className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          href={`/admin/menu/${dish.id}`}
                          title="Chỉnh sửa"
                          className="p-1.5 rounded-md text-neutral-500 hover:text-brand-red hover:bg-neutral-100 transition-colors"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          title="Xóa món"
                          onClick={() => onDeleteDish(dish.id)}
                          className="p-1.5 rounded-md text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-4 py-3 border-t border-neutral-200 bg-neutral-50/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-600">
        <div className="flex items-center gap-3">
          <span>
            Hiển thị{" "}
            <strong className="font-mono text-neutral-900">
              {startRow}–{endRow}
            </strong>{" "}
            / <strong className="font-mono text-neutral-900">{totalFiltered}</strong> món
          </span>

          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Số dòng mỗi trang"
            className="h-7 px-2 bg-white border border-neutral-200 rounded-md text-xs text-neutral-700 focus:outline-none"
          >
            <option value={10}>10 dòng / trang</option>
            <option value={20}>20 dòng / trang</option>
            <option value={50}>50 dòng / trang</option>
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="h-7 px-2 rounded-md border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 disabled:pointer-events-none inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Trước</span>
          </button>

          {pageNumbers.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => onPageChange(num)}
              className={`h-7 min-w-7 px-2 rounded-md text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                num === page
                  ? "bg-brand-red text-white border-brand-red"
                  : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100"
              }`}
            >
              {num}
            </button>
          ))}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="h-7 px-2 rounded-md border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 disabled:pointer-events-none inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Sau</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
