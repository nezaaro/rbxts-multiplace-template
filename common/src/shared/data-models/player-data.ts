/**
 * Persistent player preferences.
 * Extend this model with your experience's server-owned progression and inventory.
 * Keep the Lyra schema in common/src/server/services/data.ts in sync.
 */
export const INITIAL_PLAYER_DATA = {
  settings: {
    audio: {
      music: 100,
      soundEffects: 100,
    },
  },
};

export type PlayerData = typeof INITIAL_PLAYER_DATA;
