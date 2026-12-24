import { Injectable, Inject } from '@nestjs/common';
import { DATABASE_TOKEN, DrizzleDB } from '../../../database/database.module';
import { adminRules, AdminRule } from '../../../database/schema';
import { eq, and } from 'drizzle-orm';
import { DEFAULT_GROUP_LIMITS, type GroupLimits } from '../../assistant/services/category-groups';

@Injectable()
export class AdminRulesService {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: DrizzleDB) {}

  async getForNetwork(rn: string, target = 'WEB'): Promise<AdminRule | null> {
    const [rule] = await this.db
      .select()
      .from(adminRules)
      .where(and(eq(adminRules.rn, rn), eq(adminRules.target, target)))
      .limit(1);

    return rule ?? null;
  }

  async getMaxCards(rn: string, target = 'WEB'): Promise<number> {
    const rule = await this.getForNetwork(rn, target);
    return rule?.maxCardsInResponse ?? 5;
  }

  /**
   * Limits of an answer to a suggestion with category groups (spec 029). Read on every such answer,
   * so a change in «Правила ответов» applies without a restart. Never throws: defaults instead.
   */
  async getGroupLimits(rn: string, target = 'WEB'): Promise<GroupLimits> {
    try {
      const rule = await this.getForNetwork(rn, target);
      const pick = (value: number | null | undefined, fallback: number) =>
        Number.isInteger(value) && (value as number) >= 1 ? (value as number) : fallback;
      return {
        minGroups: pick(rule?.minAnswerGroups, DEFAULT_GROUP_LIMITS.minGroups),
        maxGroups: pick(rule?.maxAnswerGroups, DEFAULT_GROUP_LIMITS.maxGroups),
        perGroup: pick(rule?.maxCardsPerGroup, DEFAULT_GROUP_LIMITS.perGroup),
      };
    } catch {
      return { ...DEFAULT_GROUP_LIMITS };
    }
  }

  async getBannedPhrases(rn: string, target = 'WEB'): Promise<string[]> {
    const rule = await this.getForNetwork(rn, target);
    return (rule?.bannedPhrases as string[]) ?? [];
  }
}
