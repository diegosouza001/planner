'use client';

import { useState } from 'react';
import { type Field, FormModal, Page, State, useData, type Values } from '@/components/ui';
import { api } from '@/lib/api';

const FIELDS: Field[] = [
  { name: 'title', label: 'Título' },
  { name: 'content', label: 'Texto', type: 'textarea', required: true },
  { name: 'color', label: 'Cor', type: 'color' },
  { name: 'pinned', label: 'Fixar no painel', type: 'checkbox' },
];

export default function Notes() {
  const { data, error, reload } = useData('/notes');
  const [editing, setEditing] = useState<Values | null>(null);
  const notes: any[] = data?.data ?? [];

  async function save(v: Values) {
    const body = { title: v.title || null, content: v.content, color: v.color, pinned: v.pinned ? 1 : 0 };
    await api(v.id ? `/notes/${v.id}` : '/notes', v.id ? 'PUT' : 'POST', body);
    await reload();
  }

  return (
    <Page title="Notas" actions={<button className="primary" onClick={() => setEditing({ color: '#FFEB3B' })}>+ Nota</button>}>
      <State error={error} loading={!data} empty={data && !notes.length ? 'Nenhuma nota.' : ''} />
      <div className="grid">
        {notes.map((n) => (
          <button key={n.id} className="note" style={{ borderTopColor: n.color }} onClick={() => setEditing({ ...n, pinned: !!n.pinned })}>
            <strong>{n.pinned ? '📌 ' : ''}{n.title}</strong>
            {'\n'}{n.content}
          </button>
        ))}
      </div>
      {editing && (
        <FormModal
          title={editing.id ? 'Editar nota' : 'Nova nota'}
          fields={FIELDS}
          initial={editing}
          onSubmit={save}
          onDelete={editing.id ? async () => { await api(`/notes/${editing.id}`, 'DELETE'); await reload(); } : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </Page>
  );
}
