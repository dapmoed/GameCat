/** Улучшения между волнами. Раздел дизайна 6.7. */
import type { CatAge } from './cat';

export interface UpgradeDef {
  /** Идентификатор улучшения. */
  id: string;
  /** Название для интерфейса. */
  name: string;
  /** Эффект за уровень. */
  description: string;
  /** Максимальный уровень. */
  maxLevel: number;
  /** С какого возраста улучшение доступно. */
  minAge: CatAge;
}

export const UPGRADES: readonly UpgradeDef[] = [
  {
    id: 'health',
    name: 'Крепкое здоровье',
    description: '+20 к запасу здоровья и +20 здоровья сразу',
    maxLevel: 5,
    minAge: 'kitten',
  },
  {
    id: 'stomach',
    name: 'Большой желудок',
    description: '+20 к запасу сытости и +20 сытости сразу',
    maxLevel: 5,
    minAge: 'kitten',
  },
  {
    id: 'paws',
    name: 'Быстрые лапы',
    description: 'скорость броска +15 %',
    maxLevel: 5,
    minAge: 'kitten',
  },
  {
    id: 'hide',
    name: 'Толстая шкура',
    description: 'урон от укусов −12 %',
    maxLevel: 5,
    minAge: 'kitten',
  },
  {
    id: 'gut',
    name: 'Крепкий желудок',
    description: 'урон от яда −20 %, отравление короче на 1 с',
    maxLevel: 5,
    minAge: 'kitten',
  },
  {
    id: 'sense',
    name: 'Чутьё',
    description: 'на 1 скрытый предмет в волне больше, блик чуть заметнее',
    maxLevel: 5,
    minAge: 'kitten',
  },
  {
    id: 'luck',
    name: 'Удача',
    description: 'шанс появления врагов с баффами +25 %',
    maxLevel: 5,
    minAge: 'kitten',
  },
  {
    id: 'accuracy',
    name: 'Меткость',
    description: 'дальность броска клубка +15 %',
    maxLevel: 5,
    minAge: 'teen',
  },
  {
    id: 'voice',
    name: 'Громкий голос',
    description: 'радиус крика +20 %, перезарядка −1 с',
    maxLevel: 5,
    minAge: 'adult',
  },
  {
    id: 'laser',
    name: 'Лазерный взгляд',
    description: 'перезарядка лазера −0,5 с',
    maxLevel: 5,
    minAge: 'senior',
  },
];
