"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { AdminHeader } from "@/components/layout/admin-header";
import { Button } from "@/components/ui/button";
import { CategoryModal } from "@/features/admin-catalog/components/category-modal";
import {
  DishTable,
  DishPriceFilter,
  DishSortOption,
  DishSpicyFilter,
  DishStatusFilter,
} from "@/features/admin-catalog/components/dish-table";
import { MenuImportModal } from "@/features/admin-catalog/components/menu-import-modal";
import { Category, Dish } from "@/features/admin-catalog/types";
import { adminCatalogApi } from "@/features/admin-catalog/api/admin-catalog.api";
import { FileUp, Plus, RefreshCw, Edit2 } from "lucide-react";

export default function AdminMenuPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState<DishStatusFilter>("ALL");
  const [priceFilter, setPriceFilter] = useState<DishPriceFilter>("ALL");
  const [spicyFilter, setSpicyFilter] = useState<DishSpicyFilter>("ALL");
  const [sortBy, setSortBy] = useState<DishSortOption>("DEFAULT");
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isImportOpen, setIsImportOpen] = useState(false);

  // Pagination state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [catsRes, dishesRes] = await Promise.all([
        adminCatalogApi.getCategories(),
        adminCatalogApi.getDishes({ limit: 200 }),
      ]);

      const dishList: Dish[] = Array.isArray(dishesRes)
        ? dishesRes
        : (dishesRes as any).data || [];
      setDishes(dishList);

      const catsWithCount = catsRes.map((cat) => ({
        ...cat,
        dish_count: dishList.filter((d) => d.category_id === cat.id).length,
      }));
      setCategories(catsWithCount);
    } catch (err) {
      console.error("Failed to load catalog data:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reset về trang 1 khi thay đổi bộ lọc / tìm kiếm / danh mục
  useEffect(() => {
    setPage(1);
  }, [selectedCategoryId, statusFilter, priceFilter, spicyFilter, sortBy, searchQuery, pageSize]);

  const handleToggleActive = async (id: string, active: boolean) => {
    try {
      await adminCatalogApi.toggleDishActive(id, active);
      setDishes((prev) =>
        prev.map((d) => (d.id === id ? { ...d, is_active: active } : d))
      );
    } catch (err: any) {
      alert(err.message || "Không thể cập nhật trạng thái món");
    }
  };

  const handleDeleteDish = async (id: string) => {
    if (!window.confirm("Bạn có chắc chắn muốn xóa món ăn này khỏi thực đơn?")) return;
    try {
      await adminCatalogApi.deleteDish(id);
      setDishes((prev) => prev.filter((d) => d.id !== id));
    } catch (err: any) {
      alert(err.message || "Không thể xóa món ăn");
    }
  };

  const activeCount = useMemo(() => dishes.filter((d) => d.is_active).length, [dishes]);
  const inactiveCount = dishes.length - activeCount;

  const categoryScopedDishes = useMemo(() => {
    if (!selectedCategoryId) return dishes;
    return dishes.filter((d) => d.category_id === selectedCategoryId);
  }, [dishes, selectedCategoryId]);

  const filteredDishes = useMemo(() => {
    const filtered = categoryScopedDishes.filter((d) => {
      if (statusFilter === "ACTIVE" && !d.is_active) return false;
      if (statusFilter === "INACTIVE" && d.is_active) return false;

      if (priceFilter === "UNDER_50K" && d.base_price >= 50000) return false;
      if (priceFilter === "50K_100K" && (d.base_price < 50000 || d.base_price > 100000)) {
        return false;
      }
      if (priceFilter === "OVER_100K" && d.base_price <= 100000) return false;

      if (spicyFilter === "NON_SPICY" && (d.spicy_level || 0) > 0) return false;
      if (spicyFilter === "SPICY" && (d.spicy_level || 0) <= 0) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          d.name.toLowerCase().includes(q) ||
          (d.slug || "").toLowerCase().includes(q) ||
          (d.description || "").toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (sortBy === "PRICE_ASC") {
      return [...filtered].sort((a, b) => a.base_price - b.base_price);
    }
    if (sortBy === "PRICE_DESC") {
      return [...filtered].sort((a, b) => b.base_price - a.base_price);
    }
    if (sortBy === "NAME_ASC") {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name, "vi"));
    }
    return filtered;
  }, [categoryScopedDishes, statusFilter, priceFilter, spicyFilter, sortBy, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredDishes.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedDishes = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredDishes.slice(start, start + pageSize);
  }, [filteredDishes, safePage, pageSize]);

  const statusCounts = useMemo(
    () => ({
      all: categoryScopedDishes.length,
      active: categoryScopedDishes.filter((d) => d.is_active).length,
      inactive: categoryScopedDishes.filter((d) => !d.is_active).length,
    }),
    [categoryScopedDishes]
  );

  const hasActiveFilters =
    statusFilter !== "ALL" ||
    priceFilter !== "ALL" ||
    spicyFilter !== "ALL" ||
    sortBy !== "DEFAULT" ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setStatusFilter("ALL");
    setPriceFilter("ALL");
    setSpicyFilter("ALL");
    setSortBy("DEFAULT");
    setSearchQuery("");
  };

  return (
    <>
      <AdminHeader
        title="Thực đơn"
        subtitle={`${dishes.length} món · ${activeCount} đang bán · ${inactiveCount} tạm ẩn · ${categories.length} danh mục`}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              disabled={isLoading}
              title="Làm mới"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsImportOpen(true)}
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Import Excel</span>
            </Button>
            <Link href="/admin/menu/new">
              <Button variant="primary" size="sm">
                <Plus className="w-4 h-4" />
                <span>Thêm món</span>
              </Button>
            </Link>
          </div>
        }
      />

      <div className="p-5 sm:p-6 bg-[#f7f7f8] min-h-[calc(100vh-4rem)]">
        {/* Khung quản lý liền mạch kiểu Shopify/Sapo: Category Tabs + Filters + Table + Pagination */}
        <div className="bg-white border border-neutral-200 rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
          {/* Underline Category Tabs */}
          <div className="px-4 border-b border-neutral-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar -mb-px">
              <button
                type="button"
                onClick={() => setSelectedCategoryId(undefined)}
                className={`px-3 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  selectedCategoryId === undefined
                    ? "border-brand-red text-brand-red"
                    : "border-transparent text-neutral-500 hover:text-neutral-900"
                }`}
              >
                <span>Tất cả</span>
                <span className="text-[11px] font-mono text-neutral-400">
                  {dishes.length}
                </span>
              </button>

              {categories.map((cat) => {
                const isSelected = selectedCategoryId === cat.id;
                return (
                  <div
                    key={cat.id}
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`group px-3 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? "border-brand-red text-brand-red"
                        : "border-transparent text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    <span>{cat.name}</span>
                    <span
                      className={`text-[11px] font-mono ${
                        isSelected ? "text-brand-red/75" : "text-neutral-400"
                      }`}
                    >
                      {cat.dish_count ?? 0}
                    </span>
                    <button
                      type="button"
                      title="Sửa danh mục"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingCategory(cat);
                        setIsCategoryModalOpen(true);
                      }}
                      className="p-0.5 rounded opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-neutral-800 transition-opacity cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingCategory(null);
                setIsCategoryModalOpen(true);
              }}
              className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-neutral-600 hover:text-brand-red transition-colors cursor-pointer py-2"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Danh mục</span>
            </button>
          </div>

          {/* Filters + Data Table + Pagination */}
          <DishTable
            dishes={paginatedDishes}
            totalFiltered={filteredDishes.length}
            page={safePage}
            pageSize={pageSize}
            totalPages={totalPages}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            isLoading={isLoading}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusFilter={statusFilter}
            statusCounts={statusCounts}
            onStatusFilterChange={setStatusFilter}
            priceFilter={priceFilter}
            onPriceFilterChange={setPriceFilter}
            spicyFilter={spicyFilter}
            onSpicyFilterChange={setSpicyFilter}
            sortBy={sortBy}
            onSortChange={setSortBy}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={handleResetFilters}
            onToggleActive={handleToggleActive}
            onDeleteDish={handleDeleteDish}
          />
        </div>
      </div>

      {/* Category Modal & Import Modal */}
      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        category={editingCategory}
        onSuccess={loadData}
      />
      <MenuImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={loadData}
      />
    </>
  );
}

