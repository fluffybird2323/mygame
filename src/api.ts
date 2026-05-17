const BASE_URL = '/api';

export interface PersistedState {
  gold: number;
  elixir: number;
  maxGold: number;
  maxElixir: number;
  armyCapacity: number;
  trainedTroops: { type: string; count: number }[];
  buildings: any[];
  builders: any[];
  campaignProgress: Record<string, number>;
}

export async function loadBase(playerId: string): Promise<PersistedState | null> {
  try {
    const res = await fetch(`${BASE_URL}/base/${encodeURIComponent(playerId)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { state } = await res.json();
    return state as PersistedState;
  } catch (e) {
    console.error('[api] loadBase failed:', e);
    return null;
  }
}

export async function saveBase(playerId: string, state: PersistedState): Promise<void> {
  try {
    await fetch(`${BASE_URL}/base/${encodeURIComponent(playerId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state }),
    });
  } catch (e) {
    console.error('[api] saveBase failed:', e);
  }
}
