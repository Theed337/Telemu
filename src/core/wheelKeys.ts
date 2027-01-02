/** Funktionen, die sich auf Lenkradknöpfe legen lassen. */
export const WHEEL_ACTIONS = ['dashNext', 'dashPrev', 'overlays', 'volUp', 'volDown', 'voice', 'spotter', 'coach', 'warm', 'mediaPlay', 'mediaNext', 'mediaPrev', 'pitPlan'] as const;
export type WheelAction = (typeof WHEEL_ACTIONS)[number];
export type WheelKeys = Partial<Record<WheelAction, string>>;

/** neu gedrückte Knöpfe → ausgelöste Funktionen */
export const fired = (keys: WheelKeys, now: string[], held: string[]): WheelAction[] => {
  const fresh = now.filter((b) => !held.includes(b));
  return WHEEL_ACTIONS.filter((a) => !!keys[a] && fresh.includes(keys[a]!));
};
