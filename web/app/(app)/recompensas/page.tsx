'use client';

import { useState } from 'react';
import { useSession } from '@/components/session';
import { attempt, type Field, FormModal, Page, State, useData, type Values } from '@/components/ui';
import { api } from '@/lib/api';

type Kind = 'reward' | 'redeem' | 'bonus' | 'people';
type Modal = { kind: Kind; values: Values } | null;

export default function Rewards() {
  const { me } = useSession();
  const admin = me.role === 'admin';
  const people = useData('/rewards/participants');
  const catalog = useData('/rewards/catalog');
  const requests = useData('/rewards/redemptions?status=pending');
  const [modal, setModal] = useState<Modal>(null);

  const everyone: any[] = people.data?.data ?? [];
  const participants = everyone.filter((p) => p.enabled);
  const rewards: any[] = catalog.data?.data ?? [];
  const pending: any[] = requests.data?.data ?? [];
  const reloadAll = () => Promise.all([people.reload(), catalog.reload(), requests.reload()]);
  const names = participants.map((p) => ({ value: p.id, label: `${p.display_name} (${p.balance} pts)` }));

  const forms: Record<Kind, { title: string; fields: Field[]; save: (v: Values) => Promise<unknown> }> = {
    reward: {
      title: 'Prêmio',
      fields: [{ name: 'name', label: 'Nome', required: true }, { name: 'cost', label: 'Custo em pontos', type: 'number', required: true }],
      save: (v) => api(v.id ? `/rewards/catalog/${v.id}` : '/rewards/catalog', v.id ? 'PATCH' : 'POST', { name: v.name, cost: Number(v.cost) }),
    },
    redeem: {
      title: 'Resgatar prêmio',
      fields: [{ name: 'user_id', label: 'Para quem', type: 'select', options: names }],
      save: (v) => api('/rewards/redemptions', 'POST', { kind: 'reward', user_id: Number(v.user_id), catalog_id: v.catalog_id }),
    },
    bonus: {
      title: 'Dar ou tirar pontos',
      fields: [
        { name: 'user_id', label: 'Para quem', type: 'select', options: names },
        { name: 'delta', label: 'Pontos (negativo tira)', type: 'number', required: true },
        { name: 'reason', label: 'Motivo' },
      ],
      save: (v) => api('/rewards/bonus', 'POST', { user_id: Number(v.user_id), delta: Number(v.delta), reason: v.reason || undefined }),
    },
    people: {
      title: 'Quem participa',
      fields: [{ name: 'ids', label: 'Participantes', type: 'multi', options: everyone.map((p) => ({ value: p.id, label: p.display_name })) }],
      save: async (v) => {
        for (const p of everyone) {
          const enabled = v.ids.includes(p.id);
          if (enabled !== p.enabled) await api(`/rewards/participants/${p.id}`, 'PUT', { enabled });
        }
      },
    },
  };

  const decide = (id: number, action: 'fulfill' | 'reject') =>
    attempt(async () => { await api(`/rewards/redemptions/${id}`, 'PATCH', { action }); await reloadAll(); });

  const firstPerson = participants[0]?.id;

  return (
    <Page
      title="Recompensas"
      actions={admin && (
        <>
          <button onClick={() => setModal({ kind: 'people', values: { ids: participants.map((p) => p.id) } })}>Participantes</button>
          <button disabled={!firstPerson} onClick={() => setModal({ kind: 'bonus', values: { user_id: firstPerson } })}>Pontos</button>
          <button className="primary" onClick={() => setModal({ kind: 'reward', values: {} })}>+ Prêmio</button>
        </>
      )}
    >
      <State
        error={people.error || catalog.error}
        loading={!people.data}
        empty={people.data && !participants.length ? 'Ninguém participa ainda. Toque em "Participantes".' : ''}
      />
      <div className="grid">
        {participants.map((p) => (
          <div key={p.id} className="card">
            <strong>{p.display_name}</strong>
            <div className="big">{p.balance} pts</div>
          </div>
        ))}
      </div>

      {pending.length > 0 && (
        <section className="card" style={{ marginTop: '1rem' }}>
          <h2>Pedidos esperando</h2>
          <ul className="list">
            {pending.map((r) => (
              <li key={r.id}>
                <div className="grow">
                  <strong>{r.reward_name ?? r.name ?? rewards.find((c) => c.id === r.catalog_id)?.name ?? 'Pedido'}</strong>
                  <div className="muted">{everyone.find((p) => p.id === r.user_id)?.display_name}</div>
                </div>
                {admin && <button className="primary" onClick={() => decide(r.id, 'fulfill')}>Entregar</button>}
                {admin && <button className="danger" onClick={() => decide(r.id, 'reject')}>Recusar</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card" style={{ marginTop: '1rem' }}>
        <h2>Prêmios</h2>
        <State empty={catalog.data && !rewards.length ? 'Nenhum prêmio cadastrado.' : ''} />
        <ul className="list">
          {rewards.map((r) => (
            <li key={r.id}>
              <button className="item" disabled={!admin} onClick={() => setModal({ kind: 'reward', values: r })}>
                <strong>{r.name}</strong>
                <div className="muted">{r.cost} pts</div>
              </button>
              <button
                disabled={!firstPerson}
                onClick={() => setModal({ kind: 'redeem', values: { catalog_id: r.id, user_id: participants.find((p) => p.id === me.id)?.id ?? firstPerson } })}
              >
                Resgatar
              </button>
            </li>
          ))}
        </ul>
      </section>

      {modal && (
        <FormModal
          title={forms[modal.kind].title}
          fields={forms[modal.kind].fields}
          initial={modal.values}
          onSubmit={async (v) => { await forms[modal.kind].save(v); await reloadAll(); }}
          onDelete={modal.kind === 'reward' && modal.values.id ? async () => { await api(`/rewards/catalog/${modal.values.id}`, 'DELETE'); await reloadAll(); } : undefined}
          onClose={() => setModal(null)}
        />
      )}
    </Page>
  );
}
