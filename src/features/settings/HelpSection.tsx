import { useState } from 'react';
import { Loader2, MessageCircle, Send } from 'lucide-react';
import { Segmented } from '@/components/Segmented';
import { toast } from '@/app/toastStore';
import { useOnline } from '@/app/hooks';
import { WHATSAPP } from '@/sync/app';
import { contestApi, ContestError, type FeedbackKind } from '@/features/contest/contest';

const KINDS: { value: FeedbackKind; label: string; placeholder: string }[] = [
  {
    value: 'probleme',
    label: 'Un problème',
    placeholder: 'Que s’est-il passé ? Sur quel écran ? Que faisais-tu juste avant ?',
  },
  { value: 'idee', label: 'Une idée', placeholder: 'Qu’aimerais-tu voir dans l’app ?' },
  { value: 'question', label: 'Une question', placeholder: 'Pose ta question à l’équipe Rhetor.' },
];

/** Paramètres › Aide : écrire à l'équipe (problème, idée, question). */
export function HelpSection() {
  const online = useOnline();
  const [kind, setKind] = useState<FeedbackKind>('probleme');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const current = KINDS.find((k) => k.value === kind)!;

  const send = async () => {
    setBusy(true);
    try {
      await contestApi.feedback({ kind, message: message.trim(), page: location.pathname });
      setMessage('');
      toast('Merci ! Ton message est arrivé à l’équipe Rhetor.', { tone: 'succes' });
    } catch (e) {
      toast(e instanceof ContestError ? e.message : 'Envoi impossible pour le moment.', {
        tone: 'erreur',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <Segmented
        label="Type de message"
        value={kind}
        onChange={setKind}
        options={KINDS.map((k) => ({ value: k.value, label: k.label }))}
      />
      <label className="block">
        <span className="sr-only">Ton message</span>
        <textarea
          className="input min-h-[120px] resize-y"
          placeholder={current.placeholder}
          maxLength={3000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      <p className="text-[12.5px] text-muted">
        Avec ton message, l’équipe reçoit ton nom, ton e-mail, l’app, l’écran et le modèle de ton
        appareil, pour pouvoir te répondre et comprendre le problème.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          className="btn-primary"
          disabled={!online || busy || message.trim().length < 3}
          onClick={() => void send()}
        >
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />} Envoyer
        </button>
        {WHATSAPP && (
          <a
            className="btn-soft"
            href={`https://wa.me/${WHATSAPP}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={18} /> WhatsApp
          </a>
        )}
      </div>
      {!online && <p className="text-[13px] text-muted">Connecte-toi à Internet pour envoyer.</p>}
    </div>
  );
}
