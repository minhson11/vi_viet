/**
 * Tạo hiệu ứng ảnh món ăn nhảy theo đường cong parabol vào icon giỏ hàng trên Header.
 */
export function flyToCart(
  sourceEl: HTMLElement | null | undefined,
  imageUrl?: string | null
): void {
  if (typeof window === "undefined" || !sourceEl) return;

  const targetEl = document.querySelector<HTMLElement>('[data-cart-target="true"]');
  if (!targetEl) return;

  const prefersReducedMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const bounceCartTarget = () => {
    targetEl.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.18) rotate(-4deg)", offset: 0.4 },
        { transform: "scale(0.94) rotate(2deg)", offset: 0.75 },
        { transform: "scale(1)" },
      ],
      { duration: 300, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" }
    );
  };

  if (prefersReducedMotion) {
    bounceCartTarget();
    return;
  }

  const srcRect = sourceEl.getBoundingClientRect();
  const dstRect = targetEl.getBoundingClientRect();
  if (srcRect.width === 0 || dstRect.width === 0) return;

  const size = 56;
  const startX = srcRect.left + srcRect.width / 2 - size / 2;
  const startY = srcRect.top + srcRect.height / 2 - size / 2;
  const endX = dstRect.left + dstRect.width / 2 - size / 2;
  const endY = dstRect.top + dstRect.height / 2 - size / 2;

  const flyer = document.createElement("div");
  flyer.setAttribute("aria-hidden", "true");
  flyer.style.cssText = `
    position: fixed;
    left: ${startX}px;
    top: ${startY}px;
    width: ${size}px;
    height: ${size}px;
    border-radius: 9999px;
    overflow: hidden;
    border: 2px solid #d4af37;
    box-shadow: 0 12px 28px rgba(183, 46, 36, 0.35);
    background: #b72e24;
    z-index: 9999;
    pointer-events: none;
    will-change: transform, opacity;
  `;

  if (imageUrl) {
    const img = document.createElement("img");
    img.src = imageUrl;
    img.alt = "";
    img.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
    flyer.appendChild(img);
  }

  document.body.appendChild(flyer);

  // Điểm đỉnh đường cong parabol để tạo cảm giác "nhảy" vọt vào giỏ
  const dx = endX - startX;
  const dy = endY - startY;
  const lift = Math.max(90, Math.abs(dx) * 0.25);
  const ctrlX = dx * 0.5;
  const ctrlY = Math.min(0, dy) - lift;

  const steps = [0, 0.2, 0.4, 0.65, 0.85, 1];
  const keyframes: Keyframe[] = steps.map((t) => {
    const x = 2 * (1 - t) * t * ctrlX + t * t * dx;
    const y = 2 * (1 - t) * t * ctrlY + t * t * dy;
    const scale = t < 0.25 ? 1 + t * 0.45 : Math.max(0.22, 1.11 - (t - 0.25) * 1.18);
    const rotate = t < 0.35 ? -10 * (t / 0.35) : 14 * ((t - 0.35) / 0.65) - 10;
    const opacity = t > 0.82 ? Math.max(0.15, 1 - (t - 0.82) * 4.5) : 1;
    return {
      transform: `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotate(${rotate}deg)`,
      opacity,
      offset: t,
    };
  });

  const anim = flyer.animate(keyframes, {
    duration: 560,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    fill: "forwards",
  });

  anim.onfinish = () => {
    flyer.remove();
    bounceCartTarget();
  };
  anim.oncancel = () => {
    flyer.remove();
  };
}
