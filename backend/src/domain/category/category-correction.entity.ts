import { randomUUID } from 'node:crypto';
import { DomainException } from '../shared/domain-exception';

export interface RegisterCategoryCorrectionProps {
  userId: string;
  merchant: string | null;
  fromCategoryId: string;
  toCategoryId: string;
}

export interface RestoreCategoryCorrectionProps {
  id: string;
  userId: string;
  merchant: string | null;
  fromCategoryId: string | null;
  toCategoryId: string | null;
  correctedAt: Date;
}

// Closes the gap between docs/Agent-specification.md's "Learning" section
// ("When the user manually changes a category, the agent should register
// that feedback through backend tools") and the actual code — previously
// nothing distinguished a correction from an ordinary edit, and nothing
// persisted it. An append-only historical fact: no mutators, matching
// Database-design.md's "the database stores facts" rule. Read by
// CategorySuggestionService to weight explicit corrections above passive
// merchant-history majority.
export class CategoryCorrection {
  private constructor(
    private readonly _id: string,
    private readonly _userId: string,
    private readonly _merchant: string | null,
    private readonly _fromCategoryId: string | null,
    private readonly _toCategoryId: string | null,
    private readonly _correctedAt: Date,
  ) {}

  static register(props: RegisterCategoryCorrectionProps): CategoryCorrection {
    if (props.fromCategoryId === props.toCategoryId) {
      throw new DomainException({
        code: 'CATEGORY_CORRECTION_NO_CHANGE',
        message: 'A correction must change the category.',
        field: 'toCategoryId',
      });
    }

    return new CategoryCorrection(
      randomUUID(),
      props.userId,
      props.merchant,
      props.fromCategoryId,
      props.toCategoryId,
      new Date(),
    );
  }

  static fromPersistence(props: RestoreCategoryCorrectionProps): CategoryCorrection {
    return new CategoryCorrection(
      props.id,
      props.userId,
      props.merchant,
      props.fromCategoryId,
      props.toCategoryId,
      props.correctedAt,
    );
  }

  get id(): string {
    return this._id;
  }

  get userId(): string {
    return this._userId;
  }

  get merchant(): string | null {
    return this._merchant;
  }

  get fromCategoryId(): string | null {
    return this._fromCategoryId;
  }

  get toCategoryId(): string | null {
    return this._toCategoryId;
  }

  get correctedAt(): Date {
    return this._correctedAt;
  }
}
