import type { ReactNode } from 'react';

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-6 py-16 text-center">
      <div className="relative mb-6">
        <div className="absolute -inset-3 rotate-6 rounded-3xl bg-accent-soft/60" />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-surface text-accent shadow-soft">
          {icon}
        </div>
      </div>
      <h2 className="text-[19px] font-semibold tracking-tight">{title}</h2>
      {text && <p className="mt-2 text-[15px] leading-relaxed text-muted">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
