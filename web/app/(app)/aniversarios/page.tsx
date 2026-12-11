'use client';

import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Avatar, type Field, FormModal, Page, Section, State, useData, type Values } from '@/components/ui';
import { api } from '@/lib/api';

const monthName = (day: string) => {
  const s = new Date(`${day}T12:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const dayMonth = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', weekday: 'short' });
const when = (n: number) => (n === 0 ? 'Hoje 🎉' : n === 1 ? 'Amanhã' : `em ${n} dias`);

const FIELDS: Field[] = [
  { name: 'name', label: 'Nome', required: true },
  { name: 'birth_date', label: 'Data de nascimento', type: 'date', required: true },
  { name: 'notes', label: 'Observações', type: 'textarea' },
];

export default function Birthdays() {
  const { data, error, reload } = useData('/birthdays');
  const [editing, setEditing] = useState<Values | null>(null);
  const list: any[] = [...(data?.data ?? [])].sort((a, b) => a.days_until - b.days_until);

  async function save(v: Values) {
    const body = { name: v.name, birth_date: v.birth_date, notes: v.notes || null };
    await api(v.id ? `/birthdays/${v.id}` : '/birthdays', v.id ? 'PUT' : 'POST', body);
    await reload();
  }

  return (
    <Page title="Aniversários" actions={<button className="primary with-icon" onClick={() => setEditing({})}><Icon name="plus" />Aniversário</button>}>
      <State error={error} loading={!data} empty={data && !list.length ? 'Nenhum aniversário.' : ''} />
      {(() => {
        // Upcoming birthdays grouped by the month they fall in.
        const groups: { month: string; items: any[] }[] = [];
        for (const b of list) {
          const month = monthName(b.next_birthday);
          const last = groups.at(-1);
          if (last?.month === month) last.items.push(b);
          else groups.push({ month, items: [b] });
        }
        return groups.map(({ month, items }) => (
          <Section key={month} title={month} count={items.length}>
            {items.map((b) => (
              <li key={b.id} className={`tile ${b.days_until === 0 ? 'is-hot' : ''}`}>
                <Avatar name={b.name} color={b.family_user_color} size="md" />
                <button className="tile-main" onClick={() => setEditing(b)}>
                  <strong>{b.name}</strong>
                  <span className="meta">
                    {dayMonth(b.next_birthday)}
                    {!b.year_unknown && b.next_age != null && ` · faz ${b.next_age} anos`}
                  </span>
                </button>
                <span className={`badge ${b.days_until === 0 ? 'hot' : b.days_until <= 7 ? 'soon' : ''}`}>{when(b.days_until)}</span>
              </li>
            ))}
          </Section>
        ));
      })()}
      {editing && (
        <FormModal
          title={editing.id ? 'Editar aniversário' : 'Novo aniversário'}
          fields={FIELDS}
          initial={editing}
          onSubmit={save}
          onDelete={editing.id ? async () => { await api(`/birthdays/${editing.id}`, 'DELETE'); await reload(); } : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </Page>
  );
}
