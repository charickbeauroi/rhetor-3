import { useState } from 'react';
import { Loader2, TicketPercent } from 'lucide-react';
import { useOnline } from '@/app/hooks';
import { redeemPromo } from './billing';

/** Champ « code promo » : active ou prolonge le compte sans payer. */
export function PromoField({ onDone }: { onDone?: () => void }) {
  const online = useOnline();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!code.trim()) return;
    setBusy(true);
    const ok = await redeemPromo(code);
    setBusy(false);
    if (ok) {
      setCode('');
      onDone?.();
    }
  };
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">Code promo</span>
        <TicketPercent
          size={17}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          className="input pl-10 font-mono uppercase tracking-[0.08em]"
          placeholder="Code promo"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={24}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
      </label>
      <button className="btn-soft shrink-0 px-4" disabled={!online || busy || !code.trim()}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : null} Valider
      </button>
    </form>
  );
}
