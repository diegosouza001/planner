'use client';

import { useState } from 'react';
import { useSession } from '@/components/session';
import { attempt, type Field, FormModal, Page, State, useData, type Values } from '@/components/ui';
import { api } from '@/lib/api';
import { brDate, isoDate, monthLabel, shiftMonth, today } from '@/lib/format';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Six weeks starting on the Sunday on or before the 1st. */
function gridDays(month: string) {
  const [y, m] = month.split('-').map(Number);
  const offset = new Date(y, m - 1, 1).getDay();
  return Array.from({ length: 42 }, (_, i) => isoDate(new Date(y, m - 1, 1 - offset + i)));
}

const covers = (e: any, day: string) =>
  e.start_datetime.slice(0, 10) <= day && (e.end_datetime ?? e.start_datetime).slice(0, 10) >= day;

// Series and synced events carry rules this form cannot express; saving them here would damage them.
const isSeries = (e: any) => !!(e.recurrence_rule || e.is_recurring_instance);
const isExternal = (e: any) => !!e.external_source && e.external_source !== 'local';

export default function Calendar() {
  const { users } = useSession();
  const [month, setMonth] = useState(today().slice(0, 7));
  const [day, setDay] = useState(today());
  const [editing, setEditing] = useState<Values | null>(null);
  const days = gridDays(month);
  const { data, error, reload } = useData(`/calendar?from=${days[0]}&to=${days[41]}`);

  const events: any[] = data?.data ?? [];
  const dayEvents = events.filter((e) => covers(e, day));

  const fields: Field[] = [
    { name: 'title', label: 'Título', required: true },
    { name: 'all_day', label: 'Dia inteiro', type: 'checkbox' },
    { name: 'date', label: 'Data', type: 'date', required: true },
    { name: 'end_date', label: 'Até (opcional)', type: 'date' },
    { name: 'start_time', label: 'Início', type: 'time', required: true, show: (v) => !v.all_day },
    { name: 'end_time', label: 'Fim', type: 'time', show: (v) => !v.all_day },
    { name: 'location', label: 'Local' },
    { name: 'description', label: 'Descrição', type: 'textarea' },
    { name: 'assigned_to', label: 'Quem participa', type: 'multi', options: users.map((u) => ({ value: u.id, label: u.display_name })) },
    {
      name: 'recurrence_rule', label: 'Repetição', type: 'select', show: (v) => !v.id,
      options: [
        { value: '', label: 'Não repete' },
        { value: 'FREQ=DAILY;INTERVAL=1', label: 'Todo dia' },
        { value: 'FREQ=WEEKLY;INTERVAL=1', label: 'Toda semana' },
        { value: 'FREQ=MONTHLY;INTERVAL=1', label: 'Todo mês' },
        { value: 'FREQ=YEARLY;INTERVAL=1', label: 'Todo ano' },
      ],
    },
  ];

  function open(event?: any) {
    if (!event) {
      setEditing({ date: day, start_time: '09:00', end_time: '10:00', assigned_to: [], recurrence_rule: '' });
      return;
    }
    if (isExternal(event)) {
      alert('Este evento vem de um calendário externo e só pode ser alterado lá.');
      return;
    }
    if (isSeries(event)) {
      if (confirm(`"${event.title}" se repete e ainda não pode ser editado aqui. Excluir TODAS as repetições?`)) {
        void attempt(async () => { await api(`/calendar/${event.id}`, 'DELETE'); await reload(); });
      }
      return;
    }
    const date = event.start_datetime.slice(0, 10);
    const end = event.end_datetime?.slice(0, 10);
    setEditing({
      ...event,
      all_day: !!event.all_day,
      date,
      end_date: end && end !== date ? end : '',
      start_time: event.start_datetime.slice(11, 16),
      end_time: event.end_datetime?.slice(11, 16) ?? '',
      assigned_to: (event.assigned_users ?? []).map((u: any) => u.id),
    });
  }

  async function save(v: Values) {
    const last = v.end_date || v.date;
    const body = {
      title: v.title,
      description: v.description || null,
      location: v.location || null,
      all_day: !!v.all_day,
      start_datetime: v.all_day ? v.date : `${v.date}T${v.start_time}`,
      end_datetime: v.all_day ? (v.end_date || null) : v.end_time || v.end_date ? `${last}T${v.end_time || v.start_time}` : null,
      assigned_to: v.assigned_to,
      ...(v.id ? {} : { recurrence_rule: v.recurrence_rule || null }),
    };
    await api(v.id ? `/calendar/${v.id}` : '/calendar', v.id ? 'PUT' : 'POST', body);
    await reload();
  }

  return (
    <Page
      title="Calendário"
      actions={
        <>
          <button aria-label="Mês anterior" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
          <strong>{monthLabel(month)}</strong>
          <button aria-label="Próximo mês" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
          <button onClick={() => { setMonth(today().slice(0, 7)); setDay(today()); }}>Hoje</button>
          <button className="primary" onClick={() => open()}>+ Evento</button>
        </>
      }
    >
      <State error={error} />
      <div className="cal-layout">
        <div className="cal">
          {WEEKDAYS.map((w) => <div key={w} className="weekday">{w}</div>)}
          {days.map((d) => {
            const list = events.filter((e) => covers(e, d));
            return (
              <button key={d} aria-pressed={d === day} className={`${d.startsWith(month) ? '' : 'out'} ${d === today() ? 'today' : ''}`} onClick={() => setDay(d)}>
                <b>{Number(d.slice(8))}</b>
                {list.slice(0, 3).map((e, i) => <span key={i} className="chip" style={{ borderColor: e.color }}>{e.title}</span>)}
                {list.length > 3 && <span className="chip">+{list.length - 3}</span>}
              </button>
            );
          })}
        </div>
        <section className="card">
          <h2>{brDate(day)}</h2>
          <State loading={!data && !error} empty={data && !dayEvents.length ? 'Nada neste dia.' : ''} />
          <ul className="list">
            {dayEvents.map((e, i) => (
              <li key={`${e.id}-${i}`}>
                <span className="dot" style={{ background: e.color }} />
                <button className="item" onClick={() => open(e)}>
                  <strong>{e.title}</strong>
                  <div className="muted">
                    {e.all_day ? 'Dia inteiro' : e.start_datetime.slice(11, 16)}
                    {e.location ? ` · ${e.location}` : ''}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {editing && (
        <FormModal
          title={editing.id ? 'Editar evento' : 'Novo evento'}
          fields={fields}
          initial={editing}
          onSubmit={save}
          onDelete={editing.id ? async () => { await api(`/calendar/${editing.id}`, 'DELETE'); await reload(); } : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </Page>
  );
}
