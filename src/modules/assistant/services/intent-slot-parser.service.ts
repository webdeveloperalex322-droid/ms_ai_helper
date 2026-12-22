import { Injectable, Inject } from '@nestjs/common';
import { LLM_PROVIDER_TOKEN, LLMProvider, IntentResult } from '../providers/llm.provider.interface';
import {
  CategoryResolverService,
  LEGACY_CATEGORY_SLUGS,
} from '../../catalog/services/category-resolver.service';
import { applyGuestRequest, isComplaint } from './guest-request';
import { extractExclusions, mentionsAllergy, mergeExclusions } from './message-exclusions';
import { excludesGluten } from '../../catalog/ingredient-exclusions';

const MAX_KNOWN_CATEGORIES = 40;

const KNOWN_INGREDIENTS = [
  'лосось',
  'краб',
  'тунец',
  'авокадо',
  'огурец',
  'сливочный сыр',
  'креветка',
];

@Injectable()
export class IntentSlotParserService {
  constructor(
    @Inject(LLM_PROVIDER_TOKEN) private readonly llmProvider: LLMProvider,
    private readonly categoryResolver: CategoryResolverService,
  ) {}

  async parse(
    message: string,
    context: { rn: string; target: string; screenContext?: string },
  ): Promise<IntentResult> {
    if (isComplaint(message)) {
      return this.parseFromPayload({ intent: 'complaint', slots: {} });
    }

    const result = await this.llmProvider.parseIntent({
      message,
      screenContext: context.screenContext,
      target: context.target,
      knownCategories: await this.knownCategories(context.rn, context.target),
      knownIngredients: KNOWN_INGREDIENTS,
    });

    const slots = mergeExclusions(result.slots, extractExclusions(message));
    // The model does not always flag an allergy, and the stricter filter depends on it. Gluten is
    // treated as one even unnamed: coeliac disease reacts to traces (spec 026, FR-002).
    const gluten = excludesGluten(slots.excluded_ingredients);
    const withAllergy =
      mentionsAllergy(message) || gluten ? { ...slots, allergy_risk: true } : slots;
    const requested = applyGuestRequest(withAllergy, message);
    // "Я беременна, что мне можно?" is about the menu, even if the model saw no dish in it.
    const isAboutMenu =
      result.intent === 'unsupported' && (requested.diet || requested.sort || gluten);
    return {
      ...result,
      intent: isAboutMenu ? 'product_recommendation' : result.intent,
      slots: requested,
    };
  }

  parseFromPayload(payload: { intent: string; slots: Record<string, any> }): IntentResult {
    return {
      intent: payload.intent,
      slots: payload.slots,
      need_clarification: false,
      clarification_question: null,
      confidence: 1.0,
    };
  }

  /** Real catalog categories, so questions are not limited to a hardcoded list. */
  private async knownCategories(rn: string, target: string): Promise<string[]> {
    try {
      const options = await this.categoryResolver.listOptions(rn, target);
      // With the name next to it the model returns the slug instead of inventing a category.
      const known = options
        .filter((o) => o.slug)
        .map((o) => (o.name && o.name !== o.slug ? `${o.slug} (${o.name})` : o.slug));
      if (known.length) return known.slice(0, MAX_KNOWN_CATEGORIES);
    } catch {
      // Falls through to the legacy list — the assistant must keep answering.
    }

    return [...LEGACY_CATEGORY_SLUGS];
  }
}
