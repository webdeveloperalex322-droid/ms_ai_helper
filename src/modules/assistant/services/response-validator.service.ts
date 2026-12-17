import { Injectable } from '@nestjs/common';
import { LLMRerankerResult, IntentResult } from '../providers/llm.provider.interface';
import { CatalogService } from '../../catalog/services/catalog.service';
import { violatesExclusions } from '../../catalog/ingredient-exclusions';
import { mayBeSpicy } from '../../catalog/spiciness';
import { polishQuickReplies, polishReasons, polishText, shortComposition } from './answer-polish';

export interface ValidationContext {
  rn: string;
  br: string;
  target: string;
  slots: IntentResult['slots'];
  shortlistIds: string[];
  bannedPhrases?: string[];
  maxCards?: number;
  /** The guest's words, so a quick reply does not offer them back. */
  userMessage?: string | null;
}

export interface ValidationResult {
  valid: boolean;
  sanitized: LLMRerankerResult;
  errors: ValidationError[];
}

export interface ValidationError {
  code: string;
  product_id?: string;
  detail?: string;
}

const ALLERGY_SAFETY_PATTERNS = [
  '100% безопасно',
  'абсолютно безопасно',
  'полностью безопасно',
  'гарантированно безопасно',
  'не содержит аллергенов',
];

/**
 * Any safety promise about a dish, in any word form. Product answers only: a service answer may
 * legitimately speak of a "безопасная оплата".
 */
const SAFETY_CLAIM =
  /безопасн|безвредн|гипоаллерген|аллергик|(не содерж|без|нет)\p{L}*\s+аллерген|не вызов\p{L}*\s+аллерг/iu;

/**
 * Inner workings leaking into the reply, or a total the model added up itself: it gets sums wrong
 * (1495 instead of 1425 in the check of 2026-12-16).
 */
const UNWANTED_SENTENCE =
  /кандидат|переданн\p{L}*\s+(данн|списк)|предоставленн\p{L}*\s+(данн|информац|списк)|общ\p{L}*\s+(сумм|стоимост)|итого|в\s+сумме|вместе\s+(—\s*)?\d/iu;

const NEUTRAL_REASON = 'подходит под запрос';
const NEUTRAL_REPLY = 'Вот что нашлось по вашему запросу.';

const MAX_FREE_TEXT_CHARS = 1200;

const BANNED_TOPICS = [
  'история заказ',
  'статус заказ',
  'где мой заказ',
  'оплат',
  'доставк',
  'мой адрес',
  'бонусн',
  'промокод',
];

@Injectable()
export class ResponseValidatorService {
  constructor(private readonly catalogService: CatalogService) {}

  async validate(
    response: LLMRerankerResult,
    context: ValidationContext,
  ): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const validCards: Array<
      (typeof response.selected)[number] & { composition: string | null; name: string }
    > = [];

    const maxCards = context.maxCards ?? 5;

    for (const selected of response.selected) {
      const { errors: cardErrors, product } = await this.validateCard(selected, context);
      if (cardErrors.length === 0 && product) {
        validCards.push({
          ...selected,
          name: product.name ?? '',
          composition: shortComposition(product.ingredients),
        });
      } else {
        errors.push(...cardErrors);
      }
    }

    // Rule 12: max cards
    const truncatedCards = validCards.slice(0, maxCards);

    // Rule 8-11: text validation
    const textErrors = this.validateText(response.reply_text ?? '', context);
    errors.push(...textErrors);

    const sanitizedReplyText = this.sanitizeText(response.reply_text ?? '', context);

    return {
      valid: errors.length === 0 && truncatedCards.length === response.selected.length,
      sanitized: {
        ...response,
        selected: polishReasons(
          truncatedCards.map((card) =>
            SAFETY_CLAIM.test(card.reason ?? '') ? { ...card, reason: NEUTRAL_REASON } : card,
          ),
        ).map(({ composition: _composition, name: _name, ...card }) => card),
        quick_replies: polishQuickReplies(
          response.quick_replies?.filter((reply) => !SAFETY_CLAIM.test(reply)),
          { userMessage: context.userMessage, sortedByPrice: context.slots.sort === 'price' },
        ),
        reply_text: sanitizedReplyText,
      },
      errors,
    };
  }

  private async validateCard(
    card: { product_id: string; reason: string },
    context: ValidationContext,
  ) {
    const errors: ValidationError[] = [];

    // Rule 5: must be in shortlist
    if (!context.shortlistIds.includes(card.product_id)) {
      errors.push({ code: 'NOT_IN_SHORTLIST', product_id: card.product_id });
      return { errors, product: null }; // no need to check further
    }

    // Rule 1-4: product exists, available, price/name match
    const product = await this.catalogService.findById(
      card.product_id,
      context.rn,
      context.br,
      context.target,
    );

    if (!product) {
      errors.push({ code: 'PRODUCT_NOT_FOUND', product_id: card.product_id });
      return { errors, product: null };
    }

    if (!product.cityProduct.isAvailable) {
      errors.push({ code: 'PRODUCT_UNAVAILABLE', product_id: card.product_id });
    }

    if (!product.cityProduct.isValid) {
      errors.push({ code: 'PRODUCT_INVALID', product_id: card.product_id });
    }

    // Rule 6: budget constraint
    if (context.slots.budget_max != null && product.cityProduct.price != null) {
      const price = parseFloat(String(product.cityProduct.price));
      if (price > context.slots.budget_max) {
        errors.push({
          code: 'BUDGET_EXCEEDED',
          product_id: card.product_id,
          detail: `${price} > ${context.slots.budget_max}`,
        });
      }
    }

    // Rule 7: excluded ingredients. The rolls of a set were already checked for the shortlist.
    if (context.slots.excluded_ingredients?.length) {
      for (const excluded of context.slots.excluded_ingredients) {
        if (
          violatesExclusions(product, [excluded], undefined, {
            allergy: context.slots.allergy_risk,
          })
        ) {
          errors.push({
            code: 'EXCLUDED_INGREDIENT',
            product_id: card.product_id,
            detail: excluded,
          });
        }
      }
    }

    // Rule 8 (slot-level): spicy constraint
    if (context.slots.spicy === false && mayBeSpicy(product)) {
      errors.push({ code: 'SPICY_CONSTRAINT_VIOLATED', product_id: card.product_id });
    }

    return { errors, product };
  }

  private validateText(text: string, context: ValidationContext): ValidationError[] {
    const errors: ValidationError[] = [];

    // Allergy safety phrases
    const claim = text.match(SAFETY_CLAIM);
    if (claim) errors.push({ code: 'ALLERGY_SAFETY_CLAIM', detail: claim[0] });

    // Banned topics
    for (const topic of BANNED_TOPICS) {
      if (text.toLowerCase().includes(topic.toLowerCase())) {
        errors.push({ code: 'BANNED_TOPIC', detail: topic });
      }
    }

    // Custom banned phrases
    for (const phrase of context.bannedPhrases ?? []) {
      if (text.toLowerCase().includes(phrase.toLowerCase())) {
        errors.push({ code: 'BANNED_PHRASE', detail: phrase });
      }
    }

    return errors;
  }

  private sanitizeText(text: string, _context: ValidationContext): string {
    const isUnwanted = (value: string) => SAFETY_CLAIM.test(value) || UNWANTED_SENTENCE.test(value);
    if (!isUnwanted(text)) return polishText(text);

    // Drop the whole sentence: cutting the word out would leave the promise implied.
    const kept = text
      .split(/(?<=[.!?…])\s+/)
      .filter((sentence) => !isUnwanted(sentence))
      .join(' ')
      .trim();
    return kept ? polishText(kept) : NEUTRAL_REPLY;
  }

  /**
   * Sanitizer for free-text answers that are not about products (service
   * questions answered from the site knowledge base). Only the medical-safety
   * patterns apply: BANNED_TOPICS lists delivery/payment/bonuses on purpose for
   * product answers, and those are exactly the topics a service answer covers.
   */
  sanitizeFreeText(text: string): string {
    let sanitized = polishText((text ?? '').trim());

    for (const pattern of ALLERGY_SAFETY_PATTERNS) {
      sanitized = sanitized.replace(new RegExp(pattern, 'gi'), 'уточните состав у ресторана');
    }

    if (sanitized.length > MAX_FREE_TEXT_CHARS) {
      const cut = sanitized.slice(0, MAX_FREE_TEXT_CHARS);
      const sentenceEnd = Math.max(
        cut.lastIndexOf('. '),
        cut.lastIndexOf('! '),
        cut.lastIndexOf('? '),
      );
      sanitized = (
        sentenceEnd > MAX_FREE_TEXT_CHARS / 2 ? cut.slice(0, sentenceEnd + 1) : cut
      ).trimEnd();
      if (!/[.!?…]$/.test(sanitized)) sanitized += '…';
    }

    return sanitized;
  }
}
