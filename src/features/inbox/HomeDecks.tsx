import { useState } from 'react';
import { Segmented } from '@/components/Segmented';
import { DailyCards, DAILY_COUNT } from '@/features/home/DailyCards';
import { InboxCards, useInboxCount } from './InboxCards';

/** Accueil : les cartes envoyées par l'équipe (prioritaires) ou les cartes du jour de l'IA. */
export function HomeDecks() {
  const count = useInboxCount();
  const [tab, setTab] = useState<'nous' | 'ia'>('nous');
  return (
    <div>
      <div className="mx-auto mb-6 max-w-[340px]">
        <Segmented
          label="Cartes à découvrir"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'nous', label: count ? `Nos cartes · ${count}` : 'Nos cartes' },
            { value: 'ia', label: `Cartes de l’IA · ${DAILY_COUNT}` },
          ]}
        />
      </div>
      {tab === 'nous' ? <InboxCards /> : <DailyCards />}
    </div>
  );
}
