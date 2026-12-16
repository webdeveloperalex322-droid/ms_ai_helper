/**
 * The live catalog has no tags, so heat is read from the dish name and its composition. "Хот" is
 * a baked or fried roll, not a spicy one; sweet chili and lava sauces do not count either.
 */
const SPICY =
  /(^|[^а-я])остр(ый|ая|ое|ые|ой|ого)(?![а-я])|спайси|spicy|халапень|огненн|кимчи|(суп|бульон)\s+том\s+ям|перечн[а-я]+|ч[её]рный\s+перец\s+соус/;

export function isSpicy(product: { name: string; ingredients: unknown; tags?: unknown }): boolean {
  const strings = (value: unknown) =>
    Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  return [product.name, ...strings(product.ingredients), ...strings(product.tags)].some((text) =>
    SPICY.test(text.toLowerCase()),
  );
}
