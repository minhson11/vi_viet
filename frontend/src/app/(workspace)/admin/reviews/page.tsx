"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AdminHeader } from "@/components/layout/admin-header";
import {
  Star,
  RefreshCw,
  MessageSquare,
  EyeOff,
  Eye,
  CheckCircle2,
  AlertCircle,
  X,
  Search,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { reviewsApi, ReviewItem } from "@/features/reviews/api/reviews.api";

type TabFilter = "ALL" | "UNREPLIED" | "VISIBLE" | "HIDDEN";
type SortOption = "NEWEST" | "LOWEST_RATING" | "HIGHEST_RATING";

function isReviewVisible(r: ReviewItem) {
  return r.visibility === "VISIBLE" || r.status === "PUBLISHED";
}

function getInitials(name?: string | null) {
  const s = (name || "K").trim();
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return s.slice(0, 2).toUpperCase();
}

function formatDateTime(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [tabFilter, setTabFilter] = useState<TabFilter>("ALL");
  const [ratingFilter, setRatingFilter] = useState<number | "ALL">("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("NEWEST");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isLoading, setIsLoading] = useState(true);

  const [replyingReview, setReplyingReview] = useState<ReviewItem | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (type: "success" | "error", text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadReviews = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await reviewsApi.getAdminReviews({ limit: 200 });
      setReviews(res.items);
    } catch (err) {
      console.error("Failed to load reviews:", err);
      showToast("error", "Không thể tải danh sách đánh giá.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    setPage(1);
  }, [tabFilter, ratingFilter, searchTerm, sortBy, pageSize]);

  const handleToggleHide = async (r: ReviewItem) => {
    const currentlyVisible = isReviewVisible(r);
    const nextVisibility = currentlyVisible ? "HIDDEN" : "VISIBLE";

    setModeratingId(r.id);
    try {
      await reviewsApi.moderateReview(r.id, { visibility: nextVisibility });
      setReviews((prev) =>
        prev.map((item) =>
          item.id === r.id
            ? { ...item, visibility: nextVisibility, status: nextVisibility }
            : item
        )
      );
      showToast(
        "success",
        nextVisibility === "HIDDEN" ? "Đã ẩn đánh giá." : "Đã hiển thị lại đánh giá."
      );
    } catch (err: any) {
      showToast("error", err?.message || "Không thể cập nhật trạng thái đánh giá.");
    } finally {
      setModeratingId(null);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyingReview) return;
    if (!replyText.trim()) {
      showToast("error", "Vui lòng nhập nội dung phản hồi.");
      return;
    }

    setIsSubmittingReply(true);
    try {
      await reviewsApi.moderateReview(replyingReview.id, {
        reply: replyText.trim(),
      });
      setReviews((prev) =>
        prev.map((item) =>
          item.id === replyingReview.id
            ? { ...item, reply: replyText.trim(), replied_at: new Date().toISOString() }
            : item
        )
      );
      showToast("success", "Đã gửi phản hồi thành công.");
      setReplyingReview(null);
      setReplyText("");
    } catch (err: any) {
      showToast("error", err?.message || "Không thể gửi phản hồi.");
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const stats = useMemo(() => {
    const total = reviews.length;
    const avg =
      total > 0 ? (reviews.reduce((s, r) => s + r.rating, 0) / total).toFixed(1) : "0.0";
    const visible = reviews.filter(isReviewVisible).length;
    const hidden = total - visible;
    const unreplied = reviews.filter((r) => !r.reply).length;
    return { total, avg, visible, hidden, unreplied };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = reviews.filter((r) => {
      const visible = isReviewVisible(r);
      if (tabFilter === "VISIBLE" && !visible) return false;
      if (tabFilter === "HIDDEN" && visible) return false;
      if (tabFilter === "UNREPLIED" && !!r.reply) return false;
      if (ratingFilter !== "ALL" && r.rating !== ratingFilter) return false;

      if (q) {
        const author = (r.user_name || r.author_display_name || "").toLowerCase();
        const dish = (r.dish_name || "").toLowerCase();
        const body = (r.content || r.comment || "").toLowerCase();
        if (!author.includes(q) && !dish.includes(q) && !body.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "LOWEST_RATING") return a.rating - b.rating;
      if (sortBy === "HIGHEST_RATING") return b.rating - a.rating;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [reviews, tabFilter, ratingFilter, searchTerm, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedReviews = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredReviews.slice(start, start + pageSize);
  }, [filteredReviews, safePage, pageSize]);

  const startItem = filteredReviews.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, filteredReviews.length);

  return (
    <div className="flex-1 flex flex-col bg-[#f7f7f8] min-h-screen">
      <AdminHeader
        title="Đánh giá khách hàng"
        subtitle="Theo dõi mức độ hài lòng, kiểm duyệt nội dung và phản hồi thực khách"
        action={
          <Button variant="outline" size="sm" onClick={loadReviews} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Làm mới</span>
          </Button>
        }
      />

      <div className="p-5 sm:p-6 max-w-[1440px] w-full mx-auto space-y-4">
        {toastMessage && (
          <div
            className={`px-4 py-2.5 rounded-lg border flex items-center justify-between text-xs font-medium ${
              toastMessage.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {toastMessage.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span>{toastMessage.text}</span>
            </div>
            <button type="button" onClick={() => setToastMessage(null)} className="p-0.5">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Compact Summary Strip */}
        <div className="bg-white border border-neutral-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-neutral-200">
          <div className="px-5 py-4">
            <div className="text-xs font-medium text-neutral-500">Điểm trung bình</div>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-2xl font-bold text-neutral-900 tabular-nums">
                {stats.avg}
              </span>
              <span className="text-xs text-neutral-400">/ 5.0</span>
              <div className="flex items-center gap-0.5 ml-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < Math.round(Number(stats.avg))
                        ? "fill-amber-400 text-amber-400"
                        : "text-neutral-200"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs font-medium text-neutral-500">Tổng đánh giá</div>
            <div className="mt-1 text-2xl font-bold text-neutral-900 tabular-nums">
              {stats.total}
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs font-medium text-neutral-500">Chưa phản hồi</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-amber-600 tabular-nums">
                {stats.unreplied}
              </span>
              <span className="text-xs text-neutral-400">cần trả lời</span>
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs font-medium text-neutral-500">Đang ẩn</div>
            <div className="mt-1 text-2xl font-bold text-neutral-900 tabular-nums">
              {stats.hidden}
            </div>
          </div>
        </div>

        {/* Main Reviews Card */}
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          {/* Underline Tabs */}
          <div className="px-5 border-b border-neutral-200 flex items-center gap-6 overflow-x-auto">
            {[
              { key: "ALL" as TabFilter, label: "Tất cả", count: stats.total },
              { key: "UNREPLIED" as TabFilter, label: "Chưa phản hồi", count: stats.unreplied },
              { key: "VISIBLE" as TabFilter, label: "Đang hiển thị", count: stats.visible },
              { key: "HIDDEN" as TabFilter, label: "Đã ẩn", count: stats.hidden },
            ].map((tab) => {
              const active = tabFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTabFilter(tab.key)}
                  className={`relative py-3.5 text-sm font-medium whitespace-nowrap transition-colors flex items-center gap-2 ${
                    active ? "text-neutral-900" : "text-neutral-500 hover:text-neutral-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold tabular-nums ${
                      active
                        ? "bg-brand-red/10 text-brand-red"
                        : "bg-neutral-100 text-neutral-500"
                    }`}
                  >
                    {tab.count}
                  </span>
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-red rounded-full" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Search + Rating + Sort Toolbar */}
          <div className="px-5 py-3.5 border-b border-neutral-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Tìm theo tên khách, tên món, nội dung..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 text-sm bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-900 placeholder:text-neutral-400 focus:bg-white focus:outline-none focus:border-neutral-400"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setRatingFilter("ALL")}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    ratingFilter === "ALL"
                      ? "bg-neutral-900 text-white border-neutral-900"
                      : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                  }`}
                >
                  Mọi mức sao
                </button>
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = reviews.filter((r) => r.rating === star).length;
                  const active = ratingFilter === star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingFilter(star)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1 transition-colors ${
                        active
                          ? "bg-neutral-900 text-white border-neutral-900"
                          : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                      }`}
                    >
                      <span>{star}</span>
                      <Star
                        className={`w-3 h-3 ${
                          active ? "fill-amber-400 text-amber-400" : "fill-amber-400 text-amber-400"
                        }`}
                      />
                      <span className="opacity-65 tabular-nums">({count})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-neutral-500 shrink-0">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="py-1.5 pl-2 pr-7 text-xs font-medium bg-white border border-neutral-200 rounded-lg text-neutral-700 focus:outline-none focus:border-neutral-400"
              >
                <option value="NEWEST">Mới nhất</option>
                <option value="LOWEST_RATING">Sao thấp nhất trước</option>
                <option value="HIGHEST_RATING">Sao cao nhất trước</option>
              </select>
            </div>
          </div>

          {/* Reviews List */}
          {isLoading ? (
            <div className="p-5 space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 bg-neutral-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : paginatedReviews.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm font-medium text-neutral-700">
                Không có đánh giá nào phù hợp
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                Thử thay đổi bộ lọc số sao hoặc từ khóa tìm kiếm
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {paginatedReviews.map((r) => {
                const visible = isReviewVisible(r);
                const author = r.user_name || r.author_display_name || "Khách hàng";
                return (
                  <div
                    key={r.id}
                    className={`px-5 py-4 transition-colors ${
                      visible ? "hover:bg-neutral-50/60" : "bg-neutral-50/80 opacity-75"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      {/* Author + Dish */}
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-700 font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5">
                          {getInitials(author)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-neutral-900">
                              {author}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                                visible
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-neutral-100 text-neutral-500 border-neutral-200"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  visible ? "bg-emerald-500" : "bg-neutral-400"
                                }`}
                              />
                              {visible ? "Hiển thị" : "Đã ẩn"}
                            </span>
                            <span className="text-xs text-neutral-400 tabular-nums">
                              {formatDateTime(r.created_at)}
                            </span>
                          </div>
                          {r.dish_name && (
                            <div className="text-xs text-neutral-500 mt-0.5">
                              Món:{" "}
                              <span className="font-medium text-neutral-800">{r.dish_name}</span>
                              {r.variant_name && (
                                <span className="text-neutral-400"> · {r.variant_name}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Rating Stars */}
                      <div className="flex items-center gap-0.5 shrink-0 pl-12 sm:pl-0">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < r.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-neutral-200"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Content + Photos + Reply */}
                    <div className="pl-12 mt-2.5 space-y-3">
                      <p className="text-sm text-neutral-700 leading-relaxed">
                        {r.content || r.comment || (
                          <span className="text-neutral-400 italic">
                            Khách hàng chỉ chấm sao, không để lại nhận xét.
                          </span>
                        )}
                      </p>

                      {r.images && r.images.length > 0 && (
                        <div className="flex items-center gap-2 flex-wrap">
                          {r.images.map((imgUrl, idx) => (
                            <a
                              key={idx}
                              href={imgUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="w-14 h-14 rounded-lg overflow-hidden border border-neutral-200 hover:opacity-85 transition-opacity"
                              title="Xem ảnh gốc"
                            >
                              <img
                                src={imgUrl}
                                alt={`Ảnh đánh giá ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      )}

                      {r.reply && (
                        <div className="border-l-2 border-brand-red/70 bg-neutral-50 px-3.5 py-2.5 rounded-r-lg space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-neutral-900">
                              Phản hồi từ Vị Việt
                            </span>
                            {r.replied_at && (
                              <span className="text-[11px] text-neutral-400 tabular-nums">
                                {formatDateTime(r.replied_at)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-neutral-600 leading-relaxed">{r.reply}</p>
                        </div>
                      )}

                      {/* Action Row */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingReview(r);
                            setReplyText(r.reply || "");
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-neutral-700 bg-white border border-neutral-200 hover:bg-neutral-50 hover:border-neutral-300 transition-colors"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-neutral-400" />
                          <span>{r.reply ? "Sửa phản hồi" : "Phản hồi"}</span>
                        </button>

                        <button
                          type="button"
                          disabled={moderatingId === r.id}
                          onClick={() => handleToggleHide(r)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors disabled:opacity-50 ${
                            visible
                              ? "bg-white border-neutral-200 text-neutral-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50"
                              : "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {visible ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>Ẩn đánh giá</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>Hiển thị lại</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          <div className="px-5 py-3.5 border-t border-neutral-200 bg-neutral-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-neutral-600">
            <div className="flex items-center gap-3">
              <span>
                Hiển thị{" "}
                <strong className="font-semibold text-neutral-900 tabular-nums">
                  {startItem}–{endItem}
                </strong>{" "}
                /{" "}
                <strong className="font-semibold text-neutral-900 tabular-nums">
                  {filteredReviews.length}
                </strong>{" "}
                đánh giá
              </span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="py-1 pl-2 pr-6 bg-white border border-neutral-200 rounded-md text-xs text-neutral-700"
              >
                <option value={10}>10 / trang</option>
                <option value={20}>20 / trang</option>
              </select>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 text-xs font-medium text-neutral-700 tabular-nums">
                Trang {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Reply Modal */}
      {replyingReview && (
        <div className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
              <h3 className="font-semibold text-base text-neutral-900">
                Phản hồi đánh giá
              </h3>
              <button
                type="button"
                onClick={() => setReplyingReview(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendReply} className="p-5 space-y-4">
              <div className="p-3.5 bg-neutral-50 border border-neutral-200 rounded-lg text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-neutral-900">
                    {replyingReview.user_name ||
                      replyingReview.author_display_name ||
                      "Khách hàng"}
                  </span>
                  <span className="text-amber-500 font-semibold">
                    {replyingReview.rating}/5 sao
                  </span>
                </div>
                <p className="text-neutral-600">
                  {replyingReview.content || replyingReview.comment || "Không có nhận xét."}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  Nội dung phản hồi <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={4}
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Cảm ơn bạn đã thưởng thức và góp ý cho Vị Việt..."
                  className="w-full p-3 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:outline-none focus:border-neutral-400 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setReplyingReview(null)}
                  disabled={isSubmittingReply}
                >
                  Hủy
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSubmittingReply}>
                  {isSubmittingReply ? "Đang gửi..." : "Gửi phản hồi"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
