import { Check, ChevronDown, Copy, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useSettings } from '@/app/hooks';
import { toast } from '@/app/toastStore';
import { externalPrompt } from './externalPrompt';

/** Consigne sur mesure pour ChatGPT, Gemini, Claude… : à copier en un toucher. */
export function PromptCard({ compact = false }: { compact?: boolean }) {
  const { limits } = useSettings();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = externalPrompt(limits);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Secours : sélection d'une zone de texte cachée.
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    toast('Consigne copiée : colle-la dans ton IA, puis réponds aux questions de « MA DEMANDE ».', {
      tone: 'succes',
    });
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="rounded-2xl bg-ink/[0.03] p-4 text-[14px]">
      <p className="flex items-center gap-1.5 font-semibold text-ink">
        <Sparkles size={15} className="text-accent" /> Consigne pour une IA
      </p>
      {!compact && (
        <p className="mt-1 leading-relaxed text-muted">
          Colle-la dans ChatGPT, Gemini ou Claude, puis réponds aux questions de « MA DEMANDE » :
          tes phrases, une occasion, ou rien (l’IA choisit pour toi). Elle te rend un tableau pour
          le modèle Excel et un CSV prêt à importer, aux bonnes longueurs.
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button className="btn-primary flex-1" onClick={copy}>
          {copied ? <Check size={17} /> : <Copy size={17} />}{' '}
          {copied ? 'Copiée' : 'Copier la consigne'}
        </button>
        <button
          className="btn-soft px-3"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={open ? 'Masquer la consigne' : 'Voir la consigne'}
        >
          <ChevronDown size={17} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && (
        <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-surface p-3 font-sans text-[12.5px] leading-relaxed text-muted">
          {text}
        </pre>
      )}
    </div>
  );
}
