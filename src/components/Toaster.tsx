import { AnimatePresence, motion } from 'framer-motion';
import { useToasts } from '@/app/toastStore';
import { spring } from '@/app/hooks';

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-[max(12px,env(safe-area-inset-top))] z-[70] flex flex-col items-center gap-2 px-4"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ y: -20, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -16, opacity: 0, scale: 0.96 }}
            transition={spring}
            className="glass pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-2.5 text-[14px] shadow-float"
            role={t.tone === 'erreur' ? 'alert' : 'status'}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${t.tone === 'erreur' ? 'bg-danger' : t.tone === 'succes' ? 'bg-success' : 'bg-accent'}`}
            />
            <span className="flex-1">{t.message}</span>
            {t.action && (
              <button
                className="font-semibold text-accent"
                onClick={() => {
                  t.action?.run();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
