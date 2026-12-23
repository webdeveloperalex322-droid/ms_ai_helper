/**
 * Cards of an answer split by menu section, so the client can show "Роллы", "Супы" as separate
 * blocks instead of one mixed list. `cards` keep the model's order; `groups` only point at them.
 */
export interface CardGroup {
  /** Menu section id as the catalogue has it; null for dishes without a known section. */
  category_id: string | null;
  name: string;
  product_ids: string[];
}

/** Section of a dish as the product row stores it. */
export interface ProductSection {
  product_id: string;
  category_id: string | null;
  category_name: string | null;
}

/** A menu section of the network: `category_id` or `slug` is what a product row refers to. */
export interface MenuSection {
  category_id: string;
  slug: string;
  name: string;
  order_index: number | null;
}

export const OTHER_GROUP_NAME = 'Другое';

const foldName = (name: string) => name.trim().toLowerCase().replace(/ё/g, 'е');

/**
 * Groups go in menu order (`order_index`); sections the menu does not know follow in the order
 * they first appear, dishes without any section come last. Inside a group the cards keep their
 * order, so the best pick of the model stays first.
 */
export function groupCards(
  productIds: string[],
  sections: ProductSection[],
  menu: MenuSection[],
): CardGroup[] {
  const sectionOf = new Map(sections.map((s) => [s.product_id, s]));
  const menuByRef = new Map<string, MenuSection>();
  const menuByName = new Map<string, MenuSection>();
  for (const m of menu) {
    menuByRef.set(m.category_id, m);
    if (!menuByRef.has(m.slug)) menuByRef.set(m.slug, m);
    if (!menuByName.has(foldName(m.name))) menuByName.set(foldName(m.name), m);
  }

  type Bucket = { group: CardGroup; order: number; seen: number; other: boolean };
  const buckets = new Map<string, Bucket>();

  productIds.forEach((productId, index) => {
    const section = sectionOf.get(productId);
    const ref = section?.category_id ?? null;
    const ownName = section?.category_name?.trim() ?? '';
    // Live products often carry a subcategory id the directory lacks: the name links them back.
    const known =
      (ref ? menuByRef.get(ref) : undefined) ??
      (ownName ? menuByName.get(foldName(ownName)) : undefined);
    const name = known?.name ?? ownName;
    const other = !known && !name;
    const key = known ? `menu:${known.category_id}` : other ? 'other' : `name:${name}`;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        group: {
          category_id: known?.category_id ?? (other ? null : ref),
          name: other ? OTHER_GROUP_NAME : name,
          product_ids: [],
        },
        order: known?.order_index ?? Number.POSITIVE_INFINITY,
        seen: index,
        other,
      };
      buckets.set(key, bucket);
    }
    if (!bucket.group.product_ids.includes(productId)) bucket.group.product_ids.push(productId);
  });

  return [...buckets.values()]
    .sort((a, b) => Number(a.other) - Number(b.other) || a.order - b.order || a.seen - b.seen)
    .map((b) => b.group);
}
