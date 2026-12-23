import { ApiProperty } from '@nestjs/swagger';

export class ProductCardDto {
  @ApiProperty()
  product_id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  price: number;

  @ApiProperty({ example: 'RUB' })
  currency: string;

  @ApiProperty({ required: false })
  image_url?: string;

  @ApiProperty()
  reason: string;

  @ApiProperty({ example: 'show_product_card' })
  ui_action: string;
}

export class CardGroupDto {
  @ApiProperty({ nullable: true, description: 'Menu section id; null for the "Другое" group' })
  category_id: string | null;

  @ApiProperty({ example: 'Роллы' })
  name: string;

  @ApiProperty({ type: [String], description: 'Ids of `cards` in this section, in card order' })
  product_ids: string[];
}

export class ProductAnswerResponseDto {
  @ApiProperty()
  request_id: string;

  @ApiProperty()
  reply_text: string;

  @ApiProperty({ type: [ProductCardDto] })
  cards: ProductCardDto[];

  @ApiProperty({
    type: [CardGroupDto],
    description: 'Cards split by menu section, sections in menu order; empty without cards',
  })
  groups: CardGroupDto[];

  @ApiProperty({ type: [String] })
  quick_replies: string[];

  @ApiProperty({ type: [Object] })
  actions: any[];

  @ApiProperty()
  need_clarification: boolean;

  @ApiProperty({ required: false, nullable: true })
  clarification_question?: string | null;

  @ApiProperty({ required: false, nullable: true })
  debug?: any;
}
