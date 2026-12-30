"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";
import { userProfileApi } from "@/features/auth/api/user-profile.api";

const SPICY_OPTIONS = ["Không ăn cay", "Cay nhẹ", "Cay vừa", "Rất cay"];
const DIETARY_OPTIONS = [
  "Ít dầu mỡ / Nước trong",
  "Nhiều hành hoa",
  "Không ăn hành lá",
  "Không bột ngọt",
  "Ít đường",
  "Ăn chay định kỳ",
];

export default function AccountPreferencesPage() {
  const [spicyLevel, setSpicyLevel] = useState<number>(1);
  const [selectedFlags, setSelectedFlags] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadPreferences() {
      try {
        const pref = await userProfileApi.getPreferences();
        if (pref) {
          if (typeof pref.spicy_level === "number") {
            setSpicyLevel(pref.spicy_level);
          }
          if (Array.isArray(pref.dietary_flags)) {
            setSelectedFlags(pref.dietary_flags);
          }
        }
      } catch (err) {
        console.error("Failed to load preferences:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadPreferences();
  }, []);

  const toggleFlag = (flag: string) => {
    setSelectedFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSuccessMsg(null);
    try {
      await userProfileApi.updatePreferences({
        spicy_level: spicyLevel,
        dietary_flags: selectedFlags,
      });
      setSuccessMsg("Đã lưu khẩu vị ẩm thực thành công!");
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      console.error("Failed to save preferences:", err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-border/60 pb-3.5">
        <h1 className="text-lg font-bold text-ink">Khẩu vị &amp; sở thích</h1>
        <p className="text-xs text-ink-muted mt-0.5">
          Lưu thói quen ăn uống để gợi ý món phù hợp hơn
        </p>
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-xs text-ink-muted">Đang tải...</div>
      ) : (
        <div className="space-y-5">
          <div>
            <label className="text-xs font-semibold text-ink block mb-2">
              Mức độ ăn cay
            </label>
            <div className="flex flex-wrap gap-2">
              {SPICY_OPTIONS.map((sp, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSpicyLevel(i)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    spicyLevel === i
                      ? "border-brand-red bg-brand-red text-white font-semibold"
                      : "border-border bg-[#faf7f5] text-ink hover:border-brand-red/50"
                  }`}
                >
                  {sp}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-ink block mb-2">
              Ghi chú nêm nếm thường dùng
            </label>
            <div className="flex flex-wrap gap-2">
              {DIETARY_OPTIONS.map((pref) => {
                const isSelected = selectedFlags.includes(pref);
                return (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => toggleFlag(pref)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      isSelected
                        ? "border-brand-red bg-brand-red-light text-brand-red font-semibold"
                        : "border-border bg-white text-ink-muted hover:text-ink hover:border-brand-red/40"
                    }`}
                  >
                    {pref}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-border/60 flex justify-end">
            <Button
              variant="primary"
              size="md"
              onClick={handleSave}
              disabled={isSaving}
              className="rounded-lg text-white"
            >
              {isSaving ? "Đang lưu..." : "Lưu thay đổi"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
