'use client';

import { createContext, useContext } from 'react';

export type User = { id: number; display_name: string; avatar_color?: string; color?: string; role?: string };
export type Session = { me: User & { role: string }; users: User[] };

export const SessionContext = createContext<Session | null>(null);

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession outside the app shell');
  return session;
}
