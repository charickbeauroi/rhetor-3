import { useRef, type PointerEvent, type MouseEvent } from 'react';
import { haptic } from '@/lib/haptics';

/**
 * Appui long (≈ 0,5 s) au doigt ou à la souris, et clic droit sur ordinateur.
 * Un déplacement de plus de 10 px (glisser une carte) annule l'appui.
 * Le clic qui suit un appui long est ignoré.
 */
export function useLongPress(onLong: ((x: number, y: number) => void) | undefined, ms = 480) {
  const timer = useRef<number>();
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const clear = () => {
    window.clearTimeout(timer.current);
    start.current = null;
  };
  if (!onLong) return {};
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      fired.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      const { clientX, clientY } = e;
      timer.current = window.setTimeout(() => {
        fired.current = true;
        haptic(14);
        onLong(clientX, clientY);
      }, ms);
    },
    onPointerMove: (e: PointerEvent) => {
      const s = start.current;
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      clear();
      fired.current = true;
      onLong(e.clientX, e.clientY);
    },
    /** À appeler au début du onClick : vrai si ce clic suit un appui long (à ignorer). */
    swallowClick: () => {
      if (!fired.current) return false;
      fired.current = false;
      return true;
    },
  };
}
