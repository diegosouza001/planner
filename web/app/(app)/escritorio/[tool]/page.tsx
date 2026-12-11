'use client';

import { use } from 'react';
import { State } from '@/components/ui';
import { TOOLS } from '@/lib/tools';

// The tool itself is drawn by ToolHost in the app layout, which keeps it alive between visits.
export default function ToolPage({ params }: { params: Promise<{ tool: string }> }) {
  const { tool: slug } = use(params);
  if (!TOOLS.some((t) => t.slug === slug)) return <State error="Ferramenta não encontrada." />;
  return null;
}
