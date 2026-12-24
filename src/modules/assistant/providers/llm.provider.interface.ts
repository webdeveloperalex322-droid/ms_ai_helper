import type { CatalogSort, Diet } from '../../catalog/services/catalog.service';

export const LLM_PROVIDER_TOKEN = 'LLM_PROVIDER';

export interface IntentParseInput {
  message: string;
  screenContext?: string;
  target?: string;
  knownCategories?: string[];
  knownIngredients?: string[];
}

export interface IntentResult {
  intent: string;
  slots: {
    city_id?: string;
    target?: string;
    category?: string;
    budget_max?: number | null;
    preferred_ingredients?: string[];
    excluded_ingredients?: string[];
    taste?: string[];
    spicy?: boolean | null;
    people_count?: number | null;
    product_mentions?: string[];
    scenario?: string;
    excluded_product_names?: string[];
    allergy_risk?: boolean;
    /** Upper calorie bound, in the unit the catalogue provider reports (spec 012). */
    calories_max?: number | null;
    /** Set by the code from the guest's words, never by the model (spec 017). */
    diet?: Diet;
    sort?: CatalogSort;
  };
  need_clarification: boolean;
  clarification_question?: string | null;
  confidence: number;
}

export interface ProductCandidate {
  product_id: string;
  name: string;
  price: number;
  currency: string;
  image_url?: string;
  ingredients?: string[];
  allergens?: string[];
  tags?: string[];
  category_id?: string;
  /** Label of the suggestion's group the dish was taken from (spec 027). */
  group?: string;
  /** kcal per 100 g, as the catalogue reports it. */
  calories?: number;
  /** Catalogue figures per 100 g and portion weight in grams (spec 024). */
  protein?: number;
  fat?: number;
  carbs?: number;
  weight?: number;
  /**
   * Figures for a nutrition question, from the reference document or the
   * product card. When set, the prompt shows them instead of `calories`.
   */
  nutrition?: CandidateNutrition;
}

/** One size or serving of a dish; figures per 100 g. */
export interface NutritionVariant {
  /** "30 см", "в сет" */
  label?: string;
  kcal: number;
  protein?: number;
  fat?: number;
  carbs?: number;
  net_weight_g?: number;
  /** Reference only, at most 600 characters. */
  composition?: string;
  /** False when the source document cut the composition. */
  composition_complete?: boolean;
}

export interface CandidateNutrition {
  source: 'reference' | 'catalog';
  variants: NutritionVariant[];
}

export interface RerankerInput {
  user_request: string;
  constraints: Record<string, any>;
  candidates: ProductCandidate[];
  max_cards?: number;
  /** Suggestion with category groups: sections and dishes per section to aim for (spec 029). */
  group_limits?: { minGroups: number; maxGroups: number; perGroup: number };
}

export interface LLMRerankerResult {
  selected: Array<{
    product_id: string;
    reason: string;
  }>;
  reply_text: string;
  quick_replies?: string[];
  need_clarification?: boolean;
  clarification_question?: string | null;
}

/** A fragment of a site page handed to the model as grounding for a service question. */
export interface KnowledgePassageInput {
  id: string;
  title: string;
  heading?: string | null;
  url: string;
  text: string;
}

export interface KnowledgeAnswerInput {
  question: string;
  passages: KnowledgePassageInput[];
  city_name?: string;
}

export interface KnowledgeAnswerResult {
  /** Russian answer grounded in the passages, or a short "not on the site" note. */
  answer_text: string;
  /** Subset of the input passage ids the answer relied on. */
  used_passage_ids: string[];
  /** True when the passages do not contain the answer. */
  not_found: boolean;
  quick_replies?: string[];
}

export interface LLMProvider {
  parseIntent(input: IntentParseInput): Promise<IntentResult>;
  rerankAndAnswer(input: RerankerInput): Promise<LLMRerankerResult>;
  answerFromKnowledge(input: KnowledgeAnswerInput): Promise<KnowledgeAnswerResult>;
}
