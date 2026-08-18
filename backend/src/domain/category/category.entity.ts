import { randomUUID } from 'node:crypto';
import { DomainException } from '../shared/domain-exception';

export interface RegisterCategoryProps {
  userId: string;
  name: string;
}

export interface RestoreCategoryProps {
  id: string;
  userId: string;
  name: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Category Management (create/update/delete) — Phase 3.2. `isDefault`
// protects the 9 seed categories from deletion (not from renaming) — a
// domain invariant, not a persistence detail, so it lives here even though
// CategoryView never exposes it (approved Phase 3.2 decision: color/icon/
// isDefault stay out of the contract for this iteration).
export class Category {
  private _name: string;
  private _updatedAt: Date;

  private constructor(
    private readonly _id: string,
    private readonly _userId: string,
    private readonly _isDefault: boolean,
    private readonly _createdAt: Date,
    name: string,
    updatedAt: Date,
  ) {
    this._name = name;
    this._updatedAt = updatedAt;
  }

  static register(props: RegisterCategoryProps): Category {
    Category.assertValidName(props.name);

    const now = new Date();
    return new Category(randomUUID(), props.userId, false, now, props.name.trim(), now);
  }

  static fromPersistence(props: RestoreCategoryProps): Category {
    return new Category(props.id, props.userId, props.isDefault, props.createdAt, props.name, props.updatedAt);
  }

  updateName(name: string): void {
    Category.assertValidName(name);
    this._name = name.trim();
    this._updatedAt = new Date();
  }

  // Called before a delete is attempted — default categories may be
  // renamed freely but never removed (approved Phase 3.2 decision).
  assertDeletable(): void {
    if (this._isDefault) {
      throw new DomainException({
        code: 'CATEGORY_IS_DEFAULT',
        message: 'Default categories cannot be deleted.',
        field: 'categoryId',
      });
    }
  }

  private static assertValidName(name: string): void {
    if (!name || !name.trim()) {
      throw new DomainException({
        code: 'INVALID_NAME',
        message: 'Name must not be empty.',
        field: 'name',
      });
    }
    if (name.trim().length > 50) {
      throw new DomainException({
        code: 'INVALID_NAME',
        message: 'Name must be at most 50 characters.',
        field: 'name',
      });
    }
  }

  get id(): string {
    return this._id;
  }

  get userId(): string {
    return this._userId;
  }

  get name(): string {
    return this._name;
  }

  get isDefault(): boolean {
    return this._isDefault;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }
}
