"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MapPin, Plus, Trash2, CheckCircle2 } from "lucide-react";
import { userProfileApi, UserAddress } from "@/features/auth/api/user-profile.api";

export default function AccountAddressPage() {
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  // Form states
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadAddresses = async () => {
    setIsLoading(true);
    try {
      const list = await userProfileApi.getAddresses();
      setAddresses(list);
    } catch (err) {
      console.error("Failed to load addresses:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAddresses();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName || !phone || !addressLine) return;
    setIsSubmitting(true);
    try {
      await userProfileApi.createAddress({
        recipient_name: recipientName,
        phone,
        address_line: addressLine,
        is_default: isDefault,
      });
      setShowAddForm(false);
      setRecipientName("");
      setPhone("");
      setAddressLine("");
      setIsDefault(false);
      await loadAddresses();
    } catch (err) {
      console.error("Failed to create address:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      await userProfileApi.setDefaultAddress(id);
      await loadAddresses();
    } catch (err) {
      console.error("Failed to set default address:", err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa địa chỉ này?")) return;
    try {
      await userProfileApi.deleteAddress(id);
      setAddresses((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      console.error("Failed to delete address:", err);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3.5">
        <div>
          <h1 className="text-lg font-bold text-ink">Sổ địa chỉ</h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Lưu sẵn địa chỉ để chọn nhanh khi đặt hàng
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setShowAddForm(!showAddForm)}
          className="rounded-lg text-white"
        >
          <Plus className="w-4 h-4" />
          <span>{showAddForm ? "Đóng" : "Thêm địa chỉ"}</span>
        </Button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="bg-[#faf7f5] border border-border/80 rounded-xl p-4 space-y-3.5"
        >
          <h3 className="font-bold text-sm text-ink">Thêm địa chỉ mới</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Họ tên người nhận"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Nguyễn Văn A"
              required
            />
            <Input
              label="Số điện thoại"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0901234567"
              required
            />
          </div>
          <Input
            label="Địa chỉ chi tiết"
            value={addressLine}
            onChange={(e) => setAddressLine(e.target.value)}
            placeholder="Số nhà, đường, phường/xã, quận/huyện..."
            required
          />
          <label className="inline-flex items-center gap-2 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="accent-brand-red rounded"
            />
            <span>Đặt làm địa chỉ mặc định</span>
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              className="rounded-lg text-white"
            >
              {isSubmitting ? "Đang lưu..." : "Lưu địa chỉ"}
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="py-10 text-center text-xs text-ink-muted">Đang tải...</div>
      ) : addresses.length === 0 ? (
        <div className="border border-dashed border-border rounded-xl p-8 text-center space-y-1.5">
          <MapPin className="w-7 h-7 text-ink-light mx-auto" />
          <p className="text-sm font-semibold text-ink">Chưa có địa chỉ nào</p>
          <p className="text-xs text-ink-muted">
            Thêm địa chỉ để rút ngắn thao tác ở bước thanh toán.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border/60 border border-border/80 rounded-xl overflow-hidden">
          {addresses.map((a) => (
            <div
              key={a.id}
              className="p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-ink">{a.recipient_name}</span>
                  <span className="text-xs text-ink-muted font-mono">· {a.phone}</span>
                  {a.is_default && (
                    <span className="text-[10px] bg-brand-red/10 text-brand-red px-2 py-0.5 rounded font-semibold">
                      Mặc định
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink-muted">{a.address_line}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                {!a.is_default && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleSetDefault(a.id)}
                    className="text-xs rounded-lg"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    Mặc định
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDelete(a.id)}
                  className="text-xs text-red-600 hover:bg-red-50 rounded-lg"
                  title="Xóa địa chỉ"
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
