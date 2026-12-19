import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { spring, useIsDesktop } from '@/app/hooks';

interface Props {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

/** Feuille modale : monte du bas sur mobile, fenêtre centrée sur ordinateur. */
export function Sheet({ open, onClose, title, children, footer, wide }: Props) {
  const desktop = useIsDesktop();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement as HTMLElement;
    const t = setTimeout(() => panel.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      lastFocus.current?.focus?.();
    };
  }, [open, onClose]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onClose();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center">
          <motion.div
            className="absolute inset-0 bg-black/45 backdrop-blur-[3px] dark:bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? id : undefined}
            tabIndex={-1}
            className={`sheet-fade relative flex max-h-[92dvh] w-full flex-col overflow-hidden bg-elevated outline-none lg:max-h-[86dvh] lg:rounded-[32px] ${
              wide ? 'lg:max-w-2xl' : 'lg:max-w-lg'
            } rounded-t-[28px]`}
            initial={desktop ? { opacity: 0, scale: 0.96, y: 10 } : { y: '100%' }}
            animate={desktop ? { opacity: 1, scale: 1, y: 0 } : { y: 0 }}
            exit={desktop ? { opacity: 0, scale: 0.96, y: 10 } : { y: '100%' }}
            transition={spring}
            drag={desktop ? false : 'y'}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={onDragEnd}
          >
            {!desktop && (
              <div
                className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-ink/15"
                aria-hidden
              />
            )}
            <div className="flex items-center justify-between gap-3 px-6 pb-2 pt-4">
              {title && (
                <h2 id={id} className="text-[19px] font-semibold tracking-tight">
                  {title}
                </h2>
              )}
              <button className="btn-icon -mr-2 ml-auto" onClick={onClose} aria-label="Fermer">
                <X size={20} />
              </button>
            </div>
            <div
              className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-1"
              onPointerDownCapture={(e) => e.stopPropagation()}
            >
              {children}
            </div>
            {footer && (
              <div className="pb-safe shrink-0 border-t border-line bg-elevated px-6 pt-4">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
