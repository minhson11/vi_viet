import { useEffect, useRef } from "react";
import { httpClient } from "@/lib/http/client";
import { useAuth } from "@/features/auth/context/auth-context";

export interface OrderUpdateEvent {
  orderId: string;
  orderCode: string;
  status: string;
  paymentStatus: string;
  updatedAt: string;
}

/**
 * Hook lắng nghe luồng sự kiện thời gian thực Server-Sent Events (API-54)
 * Tự động kết nối lại với token mới khi access token được làm mới sau 15 phút.
 */
export function useOrderEvents(
  onOrderUpdated: (event: OrderUpdateEvent) => void,
) {
  const { token } = useAuth();
  const eventSourceRef = useRef<EventSource | null>(null);
  const callbackRef = useRef(onOrderUpdated);

  useEffect(() => {
    callbackRef.current = onOrderUpdated;
  }, [onOrderUpdated]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const activeToken = token || httpClient.getToken();
    if (!activeToken) return;

    const apiUrl =
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:7000/api/v1";
    const sseUrl = `${apiUrl}/events?token=${encodeURIComponent(activeToken)}`;

    const es = new EventSource(sseUrl, { withCredentials: true });
    eventSourceRef.current = es;

    es.addEventListener("order.updated", (e: MessageEvent) => {
      try {
        const payload: OrderUpdateEvent = JSON.parse(e.data);
        callbackRef.current(payload);
      } catch (err) {
        console.error("Failed to parse SSE order.updated payload:", err);
      }
    });

    es.onerror = () => {
      // Nếu token đã hết hạn, chủ động refresh để effect mở lại kết nối bằng token mới
      void httpClient.refreshTokens();
    };

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [token]);
}
