// FlyBook custom reactions — book/knowledge themed, icon based (no emoji,
// deliberately not Facebook's set). Single definition used by every screen.
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ReactionKey = 'loved' | 'bookish' | 'inspired' | 'insightful' | 'respect' | 'amazed';

export interface ReactionDef {
  key: ReactionKey;
  label: string;
  icon: string; // Ionicons name (filled)
  iconOutline: string;
  color: string;
}

export const REACTIONS: ReactionDef[] = [
  { key: 'loved', label: 'Loved', icon: 'heart', iconOutline: 'heart-outline', color: '#F43F5E' },
  { key: 'bookish', label: 'Bookish', icon: 'book', iconOutline: 'book-outline', color: '#1450B4' },
  { key: 'inspired', label: 'Inspired', icon: 'sparkles', iconOutline: 'sparkles-outline', color: '#0EA5C6' },
  { key: 'insightful', label: 'Insightful', icon: 'bulb', iconOutline: 'bulb-outline', color: '#7C3AED' },
  { key: 'respect', label: 'Respect', icon: 'ribbon', iconOutline: 'ribbon-outline', color: '#22A06B' },
  { key: 'amazed', label: 'Amazed', icon: 'star', iconOutline: 'star-outline', color: '#E8A33D' },
];

export const reactionByKey = (key?: ReactionKey | null): ReactionDef | undefined =>
  REACTIONS.find(r => r.key === key);

// The server only stores like/unlike (no reaction type yet), so the chosen
// reaction is kept on-device. Keys are scoped per surface: "opinion:<id>".
const STORAGE_KEY = 'flybook-reactions-v1';
type ReactionMap = Record<string, ReactionKey>;

let cache: ReactionMap | null = null;
const listeners = new Set<(m: ReactionMap) => void>();

async function loadMap(): Promise<ReactionMap> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    cache = raw ? JSON.parse(raw) : {};
  } catch {
    cache = {};
  }
  return cache!;
}

export function useReactions(scope: string) {
  const [map, setMap] = useState<ReactionMap>(cache ?? {});

  useEffect(() => {
    let alive = true;
    loadMap().then(m => { if (alive) setMap({ ...m }); });
    const fn = (m: ReactionMap) => setMap({ ...m });
    listeners.add(fn);
    return () => { alive = false; listeners.delete(fn); };
  }, []);

  const getReaction = useCallback(
    (postId: string): ReactionKey | null => map[`${scope}:${postId}`] ?? null,
    [map, scope],
  );

  const setReaction = useCallback(async (postId: string, key: ReactionKey | null) => {
    const m = { ...(await loadMap()) };
    if (key) m[`${scope}:${postId}`] = key;
    else delete m[`${scope}:${postId}`];
    cache = m;
    listeners.forEach(fn => fn(m));
    try { await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(m)); } catch {}
  }, [scope]);

  return { getReaction, setReaction };
}
