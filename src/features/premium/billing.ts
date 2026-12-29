import { useEffect } from 'react';
import { toast } from '@/app/toastStore';
import { useAuth } from '@/sync/authStore';
import { useAccess } from '@/sync/access';
import { STORAGE_PREFIX } from '@/sync/app';
import { contestApi, ContestError } from '@/features/contest/contest';

const TRIAL_KEY = `${STORAGE_PREFIX}-essai-demande`;
const REF_KEY = 'rhetor-parrain';
const REF_DONE = `${STORAGE_PREFIX}-parrain-envoye`;

/** Lien d'invitation à partager. */
export const inviteLink = (code: string) =>
  `${location.origin}/?parrain=${encodeURIComponent(code)}`;

/**
 * À monter une fois : garde le code de parrainage du lien d'arrivée, le rattache au compte,
 * et demande l'essai de 7 jours à la première connexion.
 */
export function useAccountAutomation() {
  const account = useAuth((s) => s.account);
  const status = useAccess((s) => s.status);
  const until = useAccess((s) => s.until);

  // Lien « ?parrain=CODE » : gardé jusqu'à la connexion.
  useEffect(() => {
    const code = new URLSearchParams(location.search).get('parrain');
    if (!code) return;
    try {
      localStorage.setItem(REF_KEY, code.trim().toUpperCase());
    } catch {
      /* stockage indisponible */
    }
  }, []);

  useEffect(() => {
    if (!account || !navigator.onLine) return;
    let code: string | null = null;
    try {
      code = localStorage.getItem(REF_KEY);
      if (localStorage.getItem(REF_DONE)) code = null;
    } catch {
      code = null;
    }
    if (!code) return;
    contestApi
      .referralClaim(code)
      .then(() => localStorage.setItem(REF_DONE, '1'))
      .catch((e: unknown) => {
        if (e instanceof ContestError && [400, 404].includes(e.status))
          localStorage.setItem(REF_DONE, '1');
      });
  }, [account]);

  // Essai : compte jamais activé (pas de date de fin), une seule demande par appareil.
  useEffect(() => {
    if (!account || status !== 'inactive' || until || !navigator.onLine) return;
    try {
      if (localStorage.getItem(TRIAL_KEY) === account.id) return;
      localStorage.setItem(TRIAL_KEY, account.id);
    } catch {
      return;
    }
    contestApi
      .trialStart()
      .then(async (r) => {
        if (!r.ok) return;
        await useAccess.getState().check();
        toast('Bienvenue ! Tout Rhetor est ouvert pour toi pendant 7 jours.', {
          tone: 'succes',
          duration: 6000,
        });
      })
      .catch((e: unknown) => {
        // Pas encore configuré côté serveur : on réessaiera plus tard.
        if (e instanceof ContestError && e.status === 503) localStorage.removeItem(TRIAL_KEY);
      });
  }, [account, status, until]);
}

/** Payer l'accès (1 an). En bêta, l'activation est offerte. */
export async function payNow(): Promise<boolean> {
  try {
    const r = await contestApi.pay();
    await useAccess.getState().check();
    const end = new Date(r.until).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    toast(
      `${r.mode === 'beta' ? 'Bêta : activation offerte. ' : ''}Compte activé jusqu’au ${end}${r.referralBonus ? ' (+1 mois de parrainage)' : ''}.`,
      { tone: 'succes', duration: 7000 },
    );
    return true;
  } catch (e) {
    toast(
      e instanceof ContestError && e.status === 503
        ? 'Paiement pas encore disponible : écris-nous sur WhatsApp pour activer ton compte.'
        : e instanceof ContestError
          ? e.message
          : 'Paiement impossible pour le moment.',
      { tone: 'erreur', duration: 6000 },
    );
    return false;
  }
}

/** Utiliser un code promo : l'accès est prolongé sans payer. */
export async function redeemPromo(code: string): Promise<boolean> {
  try {
    const r = await contestApi.promoRedeem(code);
    await useAccess.getState().check();
    const end = new Date(r.until).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    toast(`Code accepté : ton compte est activé jusqu’au ${end}.`, {
      tone: 'succes',
      duration: 7000,
    });
    return true;
  } catch (e) {
    toast(
      e instanceof ContestError && e.status === 503
        ? 'Les codes promo ne sont pas encore disponibles. Réessaie un peu plus tard.'
        : e instanceof ContestError
          ? e.message
          : 'Code impossible à vérifier pour le moment.',
      { tone: 'erreur', duration: 6000 },
    );
    return false;
  }
}
