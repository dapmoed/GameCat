/** Комнаты и их порядок. Раздел дизайна 6.5. */
export type RoomId = 'kitchen' | 'pantry' | 'attic';

export const ROOM_IDS: readonly RoomId[] = ['kitchen', 'pantry', 'attic'];

export const ROOM_NAMES: Record<RoomId, string> = {
  kitchen: 'Кухня',
  pantry: 'Кладовая',
  attic: 'Чердак',
};
