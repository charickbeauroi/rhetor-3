import { motion } from 'framer-motion';
import { useId } from 'react';
import { spring } from '@/app/hooks';

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-2xl bg-ink/5 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative min-h-[38px] flex-1 rounded-xl px-2 text-[14px] font-medium transition-colors ${active ? 'text-ink' : 'text-muted'}`}
          >
            {active && (
              <motion.span
                layoutId={id}
                transition={spring}
                className="absolute inset-0 rounded-xl bg-surface shadow-soft"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
