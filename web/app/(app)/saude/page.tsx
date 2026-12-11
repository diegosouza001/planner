'use client';

import { useState } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { useSession } from '@/components/session';
import { type Field, FormModal, Page, Section, State, Tabs, useData, type Values } from '@/components/ui';
import { api } from '@/lib/api';
import { dayLabel, localParts, nowLocal } from '@/lib/format';

type Tab = 'vitals' | 'medications' | 'activities';

const VITALS: Record<string, [string, string]> = {
  weight: ['Peso', 'kg'],
  bp: ['Pressão', 'mmHg'],
  glucose: ['Glicemia', 'mg/dL'],
  temperature: ['Temperatura', '°C'],
  pulse: ['Batimentos', 'bpm'],
};
const num = (n: number) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const vitalValue = (r: any) => `${num(r.value_num)}${r.value_num2 != null ? `/${num(r.value_num2)}` : ''}`;
const TAB_ICON: Record<Tab, IconName> = { vitals: 'activity', medications: 'pill', activities: 'health' };
const whenOf = (r: any) => r.measured_at ?? r.performed_at ?? r.created_at ?? '';

const ACTIVITIES: Record<string, string> = { walk: 'Caminhada', run: 'Corrida', bike: 'Bicicleta', swim: 'Natação', other: 'Outra' };

const CONFIG: Record<Tab, {
  add: string;
  fields: Field[];
  initial: () => Values;
  body: (v: Values) => Values;
}> = {
  vitals: {
    add: 'Medida',
    fields: [
      { name: 'type', label: 'Tipo', type: 'select', options: Object.entries(VITALS).map(([value, [label]]) => ({ value, label })) },
      { name: 'value_num', label: 'Valor (pressão: máxima)', type: 'number', required: true },
      { name: 'value_num2', label: 'Mínima', type: 'number', required: true, show: (v) => v.type === 'bp' },
      { name: 'measured_at', label: 'Quando', type: 'datetime-local', required: true },
      { name: 'note', label: 'Observação' },
    ],
    initial: () => ({ type: 'weight', measured_at: nowLocal() }),
    body: (v) => ({
      type: v.type,
      value_num: Number(v.value_num),
      value_num2: v.type === 'bp' ? Number(v.value_num2) : null,
      unit: VITALS[v.type]?.[1] ?? v.unit,
      measured_at: v.measured_at,
      note: v.note || null,
    }),
  },
  medications: {
    add: 'Remédio',
    fields: [
      { name: 'name', label: 'Nome', required: true },
      { name: 'dosage_text', label: 'Dose e horários' },
      { name: 'note', label: 'Observação', type: 'textarea' },
      { name: 'active', label: 'Em uso', type: 'checkbox' },
    ],
    initial: () => ({ active: true }),
    body: (v) => ({ name: v.name, dosage_text: v.dosage_text || null, note: v.note || null, active: v.active ? 1 : 0 }),
  },
  activities: {
    add: 'Atividade',
    fields: [
      { name: 'type', label: 'Tipo', type: 'select', options: Object.entries(ACTIVITIES).map(([value, label]) => ({ value, label })) },
      { name: 'duration_min', label: 'Minutos', type: 'number' },
      { name: 'distance_km', label: 'Distância (km)', type: 'number' },
      { name: 'performed_at', label: 'Quando', type: 'datetime-local', required: true },
      { name: 'note', label: 'Observação' },
    ],
    initial: () => ({ type: 'walk', performed_at: nowLocal() }),
    body: (v) => ({
      type: v.type,
      duration_min: v.duration_min ? Number(v.duration_min) : null,
      distance_km: v.distance_km ? Number(v.distance_km) : null,
      performed_at: v.performed_at,
      note: v.note || null,
    }),
  },
};

export default function Health() {
  const { me } = useSession();
  const [tab, setTab] = useState<Tab>('vitals');
  const { data, error, reload } = useData(`/health/${tab}?user_id=${me.id}`);
  const [editing, setEditing] = useState<Values | null>(null);
  const config = CONFIG[tab];
  const rows: any[] = data?.data ?? [];

  async function save(v: Values) {
    await api(v.id ? `/health/${tab}/${v.id}` : `/health/${tab}`, v.id ? 'PATCH' : 'POST', config.body(v));
    await reload();
  }

  return (
    <Page title="Saúde" actions={<button className="primary with-icon" onClick={() => setEditing(config.initial())}><Icon name="plus" />{config.add}</button>}>
      <Tabs value={tab} options={[['vitals', 'Medidas'], ['medications', 'Remédios'], ['activities', 'Atividades']]} onChange={setTab} />
      <State error={error} loading={!data} empty={data && !rows.length ? 'Nada registrado.' : ''} />
      {data && tab === 'vitals' && rows.length > 0 && (() => {
        // The latest value of each kind of measure, newest reading first.
        const latest = new Map<string, any>();
        for (const r of [...rows].sort((a, b) => whenOf(b).localeCompare(whenOf(a)))) if (!latest.has(r.type)) latest.set(r.type, r);
        return (
          <div className="vital-tiles">
            {[...latest.values()].map((r) => (
              <button key={r.type} className="vital" onClick={() => setEditing(r)}>
                <span className="vital-name">{VITALS[r.type]?.[0] ?? r.type}</span>
                <strong>{vitalValue(r)}<small> {r.unit ?? VITALS[r.type]?.[1] ?? ''}</small></strong>
                <span className="vital-when">{dayLabel(localParts(whenOf(r)).day)}</span>
              </button>
            ))}
          </div>
        );
      })()}
      {data && rows.length > 0 && (
        tab === 'medications' ? (
          <Section title="Remédios" count={rows.length}>
            {[...rows].sort((a, b) => Number(b.active) - Number(a.active)).map((r) => (
              <li key={r.id} className={`tile ${r.active ? '' : 'is-done'}`}>
                <span className="lead-icon"><Icon name="pill" /></span>
                <button className="tile-main" onClick={() => setEditing({ ...r, active: !!r.active })}>
                  <strong>{r.name}</strong>
                  <span className="meta">{r.dosage_text || 'Sem dose cadastrada'}</span>
                </button>
                <span className={`badge ${r.active ? 'ok' : ''}`}>{r.active ? 'Em uso' : 'Parado'}</span>
              </li>
            ))}
          </Section>
        ) : (() => {
          // History grouped by day, newest first.
          const days = new Map<string, any[]>();
          for (const r of [...rows].sort((a, b) => whenOf(b).localeCompare(whenOf(a)))) {
            const day = localParts(whenOf(r)).day;
            days.set(day, [...(days.get(day) ?? []), r]);
          }
          return [...days].map(([day, items]) => (
            <Section key={day} title={dayLabel(day)}>
              {items.map((r) => (
                <li key={r.id} className="tile">
                  <span className="lead-icon"><Icon name={TAB_ICON[tab]} /></span>
                  <button className="tile-main" onClick={() => setEditing(r)}>
                    {tab === 'vitals' ? (
                      <>
                        <strong>{VITALS[r.type]?.[0] ?? r.type}</strong>
                        <span className="meta">{[localParts(whenOf(r)).time, r.note].filter(Boolean).join(' · ')}</span>
                      </>
                    ) : (
                      <>
                        <strong>{ACTIVITIES[r.type] ?? r.type}</strong>
                        <span className="meta">
                          {r.duration_min ? <span className="chip"><Icon name="clock" />{r.duration_min} min</span> : null}
                          {r.distance_km ? <span className="chip">{num(r.distance_km)} km</span> : null}
                          {localParts(whenOf(r)).time && <span>{localParts(whenOf(r)).time}</span>}
                        </span>
                      </>
                    )}
                  </button>
                  {tab === 'vitals' && <strong className="amount">{vitalValue(r)} <small className="muted">{r.unit ?? ''}</small></strong>}
                </li>
              ))}
            </Section>
          ));
        })()
      )}
      {editing && (
        <FormModal
          title={editing.id ? 'Editar' : `Adicionar ${config.add.toLowerCase()}`}
          fields={config.fields}
          initial={editing}
          onSubmit={save}
          onDelete={editing.id ? async () => { await api(`/health/${tab}/${editing.id}`, 'DELETE'); await reload(); } : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </Page>
  );
}
