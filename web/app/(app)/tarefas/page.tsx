'use client';

import { useState } from 'react';
import { Icon } from '@/components/icons';
import { useSession } from '@/components/session';
import { attempt, Avatar, type Field, FormModal, Page, Section, State, Tabs, useData, type Values } from '@/components/ui';
import { api } from '@/lib/api';
import { brDate, dayLabel, today } from '@/lib/format';

const PRIORITIES = [
  { value: 'none', label: 'Sem prioridade' },
  { value: 'low', label: 'Baixa' },
  { value: 'medium', label: 'Média' },
  { value: 'high', label: 'Alta' },
  { value: 'urgent', label: 'Urgente' },
];
const REPEAT = [
  { value: '', label: 'Não repete' },
  { value: 'FREQ=DAILY;INTERVAL=1', label: 'Todo dia' },
  { value: 'FREQ=WEEKLY;INTERVAL=1', label: 'Toda semana' },
  { value: 'FREQ=MONTHLY;INTERVAL=1', label: 'Todo mês' },
];

const PRIORITY_LABEL: Record<string, string> = Object.fromEntries(PRIORITIES.map((p) => [p.value, p.label]));

/** Open tasks fall into these groups, in this order; done ones are one list. */
function groupOf(t: any) {
  if (!t.due_date) return 'none';
  const now = today();
  return t.due_date < now ? 'late' : t.due_date === now ? 'today' : 'next';
}
const GROUPS: [string, string, 'bad' | 'accent' | undefined][] = [
  ['late', 'Atrasadas', 'bad'], ['today', 'Hoje', 'accent'], ['next', 'Próximas', undefined], ['none', 'Sem prazo', undefined],
];
const byDue = (a: any, b: any) => `${a.due_date ?? '9'}${a.due_time ?? ''}`.localeCompare(`${b.due_date ?? '9'}${b.due_time ?? ''}`);

function TaskRow({ t, onToggle, onOpen }: { t: any; onToggle: () => void; onOpen: () => void }) {
  const done = t.status === 'done';
  const late = !done && t.due_date && t.due_date < today();
  const people: any[] = t.assigned_users ?? [];
  return (
    <li className={`tile ${done ? 'is-done' : ''}`}>
      <button className={`check-btn ${done ? 'on' : ''} prio-ring-${t.priority || 'none'}`} aria-label={done ? 'Reabrir' : 'Concluir'} onClick={onToggle}>
        {done && <Icon name="check" />}
      </button>
      <button className="tile-main" onClick={onOpen}>
        <strong>{t.title}</strong>
        <span className="meta">
          {t.due_date && (
            <span className={`chip ${late ? 'bad' : ''}`}>
              <Icon name="clock" />{late ? brDate(t.due_date) : dayLabel(t.due_date)}{t.due_time ? ` ${t.due_time}` : ''}
            </span>
          )}
          {t.priority && t.priority !== 'none' && <span className={`chip prio-chip-${t.priority}`}>{PRIORITY_LABEL[t.priority]}</span>}
          {t.recurrence_rule && <span className="chip"><Icon name="repeat" />Repete</span>}
          {t.points ? <span className="chip"><Icon name="star" />{t.points} pts</span> : null}
        </span>
      </button>
      {people.length > 0 && (
        <span className="stack" title={people.map((u) => u.display_name).join(', ')}>
          {people.slice(0, 3).map((u) => <Avatar key={u.id} name={u.display_name} color={u.avatar_color || u.color} />)}
        </span>
      )}
    </li>
  );
}

export default function Tasks() {
  const { users } = useSession();
  const { data, error, reload } = useData('/tasks');
  const [view, setView] = useState<'open' | 'done'>('open');
  const [editing, setEditing] = useState<Values | null>(null);

  const all: any[] = data?.data ?? [];
  const tasks: any[] = all.filter((t: any) => (view === 'done') === (t.status === 'done')).sort(view === 'done' ? (a, b) => byDue(b, a) : byDue);
  const openCount = all.filter((t) => t.status !== 'done').length;
  const rule: string = editing?.recurrence_rule ?? '';
  const fields: Field[] = [
    { name: 'title', label: 'Título', required: true },
    { name: 'description', label: 'Descrição', type: 'textarea' },
    { name: 'due_date', label: 'Prazo', type: 'date' },
    { name: 'due_time', label: 'Hora', type: 'time' },
    { name: 'priority', label: 'Prioridade', type: 'select', options: PRIORITIES },
    // A rule set elsewhere stays selectable, so saving does not silently drop it.
    { name: 'recurrence_rule', label: 'Repetição', type: 'select', options: REPEAT.some((r) => r.value === rule) ? REPEAT : [...REPEAT, { value: rule, label: 'Personalizada' }] },
    { name: 'assigned_to', label: 'Responsáveis', type: 'multi', options: users.map((u) => ({ value: u.id, label: u.display_name })) },
    { name: 'points', label: 'Pontos', type: 'number' },
  ];

  function open(task?: any) {
    setEditing(task
      ? { ...task, assigned_to: (task.assigned_users ?? []).map((u: any) => u.id), recurrence_rule: task.recurrence_rule ?? '' }
      : { priority: 'none', assigned_to: [], recurrence_rule: '' });
  }

  async function save(v: Values) {
    const body = {
      title: v.title,
      description: v.description || null,
      due_date: v.due_date || null,
      due_time: v.due_time || null,
      priority: v.priority,
      assigned_to: v.assigned_to,
      points: Number(v.points || 0),
      is_recurring: v.recurrence_rule ? 1 : 0,
      recurrence_rule: v.recurrence_rule || null,
    };
    await api(v.id ? `/tasks/${v.id}` : '/tasks', v.id ? 'PUT' : 'POST', body);
    await reload();
  }

  const toggle = (task: any) =>
    attempt(async () => {
      await api(`/tasks/${task.id}/status`, 'PATCH', { status: task.status === 'done' ? 'open' : 'done' });
      await reload();
    });

  return (
    <Page title="Tarefas" actions={<button className="primary with-icon" onClick={() => open()}><Icon name="plus" />Tarefa</button>}>
      <Tabs value={view} options={[['open', `Abertas · ${openCount}`], ['done', `Concluídas · ${all.length - openCount}`]]} onChange={setView} />
      <State error={error} loading={!data} empty={data && !tasks.length ? (view === 'open' ? 'Nenhuma tarefa aberta. 🎉' : 'Nada concluído ainda.') : ''} />
      {view === 'open'
        ? GROUPS.map(([key, title, tone]) => {
          const items = tasks.filter((t) => groupOf(t) === key);
          return items.length ? (
            <Section key={key} title={title} count={items.length} tone={tone}>
              {items.map((t) => <TaskRow key={t.id} t={t} onToggle={() => toggle(t)} onOpen={() => open(t)} />)}
            </Section>
          ) : null;
        })
        : tasks.length > 0 && (
          <Section>
            {tasks.map((t) => <TaskRow key={t.id} t={t} onToggle={() => toggle(t)} onOpen={() => open(t)} />)}
          </Section>
        )}
      {editing && (
        <FormModal
          title={editing.id ? 'Editar tarefa' : 'Nova tarefa'}
          fields={fields}
          initial={editing}
          onSubmit={save}
          onDelete={editing.id ? async () => { await api(`/tasks/${editing.id}`, 'DELETE'); await reload(); } : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </Page>
  );
}
