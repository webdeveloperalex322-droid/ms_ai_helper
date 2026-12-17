/**
 * The live catalog has no tags, so heat is read from the dish name and its composition. "Хот" is
 * a baked or fried roll, not a spicy one; sweet chili and lava sauces do not count either.
 */
const SPICY =
  /(^|[^а-я])остр(ый|ая|ое|ые|ой|ого)(?![а-я])|спайси|spic[ey]|халапень|огненн|кимчи|(суп|бульон)\s+том\s+ям|перечн[а-я]+|ч[её]рный\s+перец\s+соус/;

/** A guest avoiding heat gets no dish that only might be hot: lava, chili, tom yam balls. */
const POSSIBLY_SPICY = /(^|[^а-я])(лава|чили)(?![а-я])|том\s+ям/;

interface Dish {
  name?: string | null;
  ingredients: unknown;
  tags?: unknown;
}

function texts(dish: Dish): string[] {
  const strings = (value: unknown) =>
    Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  return [dish.name ?? '', ...strings(dish.ingredients), ...strings(dish.tags)].map((text) =>
    text.toLowerCase(),
  );
}

export function isSpicy(dish: Dish): boolean {
  return texts(dish).some((text) => SPICY.test(text));
}

export function mayBeSpicy(dish: Dish): boolean {
  return texts(dish).some((text) => SPICY.test(text) || POSSIBLY_SPICY.test(text));
}
