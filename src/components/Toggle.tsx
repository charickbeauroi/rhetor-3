import { motion } from 'framer-motion';
import { spring } from '@/app/hooks';

export function Toggle({
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-2">
      <span>
        <span className="block text-[15px]">{label}</span>
        {hint && <span className="block text-[13px] text-muted">{hint}</span>}
      </span>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative disabled:opacity-40 h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-ink/15'}`}
      >
        <motion.span
          transition={spring}
          animate={{ x: checked ? 22 : 2 }}
          className="absolute left-0 top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-soft"
        />
      </button>
    </label>
  );
}
