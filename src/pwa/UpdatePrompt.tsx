import { useRegisterSW } from 'virtual:pwa-register/react';
import { AnimatePresence, motion } from 'framer-motion';
import { spring } from '@/app/hooks';

/** Toast sobre « Nouvelle version disponible — Actualiser ». */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  return (
    <AnimatePresence>
      {needRefresh && (
        <motion.div
          role="status"
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          transition={spring}
          className="glass fixed inset-x-4 bottom-28 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 shadow-float lg:bottom-6"
        >
          <span className="flex-1 text-[14px]">Nouvelle version disponible</span>
          <button
            className="btn-ghost min-h-[36px] px-3 text-[14px]"
            onClick={() => setNeedRefresh(false)}
          >
            Plus tard
          </button>
          <button
            className="btn-primary min-h-[36px] px-4 text-[14px]"
            onClick={() => updateServiceWorker(true)}
          >
            Actualiser
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
