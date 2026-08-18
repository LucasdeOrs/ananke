import { DomainException } from '../shared/domain-exception';
import { Category } from './category.entity';

function baseProps() {
  return { userId: 'user-1', name: 'Food' };
}

function defaultCategory() {
  return Category.fromPersistence({
    id: 'cat-1',
    userId: 'user-1',
    name: 'Food',
    isDefault: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

describe('Category', () => {
  it('registers a valid category, never as default', () => {
    const category = Category.register(baseProps());

    expect(category.id).toBeDefined();
    expect(category.name).toBe('Food');
    expect(category.isDefault).toBe(false);
  });

  it('trims the name on register', () => {
    const category = Category.register({ ...baseProps(), name: '  Food  ' });

    expect(category.name).toBe('Food');
  });

  it('rejects an empty or whitespace-only name', () => {
    expect(() => Category.register({ ...baseProps(), name: '' })).toThrow(DomainException);
    expect(() => Category.register({ ...baseProps(), name: '   ' })).toThrow(DomainException);
  });

  it('rejects a name longer than 50 characters', () => {
    expect(() => Category.register({ ...baseProps(), name: 'a'.repeat(51) })).toThrow(DomainException);
  });

  it('accepts a name exactly 50 characters long', () => {
    const category = Category.register({ ...baseProps(), name: 'a'.repeat(50) });
    expect(category.name).toBe('a'.repeat(50));
  });

  it('updates the name through updateName and bumps updatedAt', () => {
    const category = Category.register(baseProps());
    const originalUpdatedAt = category.updatedAt;

    category.updateName('Groceries');

    expect(category.name).toBe('Groceries');
    expect(category.updatedAt.getTime()).toBeGreaterThanOrEqual(originalUpdatedAt.getTime());
  });

  it('rejects updating to an empty or too-long name', () => {
    const category = Category.register(baseProps());

    expect(() => category.updateName('')).toThrow(DomainException);
    expect(() => category.updateName('a'.repeat(51))).toThrow(DomainException);
  });

  it('assertDeletable() passes for a non-default category', () => {
    const category = Category.register(baseProps());
    expect(() => category.assertDeletable()).not.toThrow();
  });

  it('assertDeletable() throws CATEGORY_IS_DEFAULT for a default category', () => {
    const category = defaultCategory();
    expect(() => category.assertDeletable()).toThrow(DomainException);
    try {
      category.assertDeletable();
    } catch (error) {
      expect((error as DomainException).error.code).toBe('CATEGORY_IS_DEFAULT');
    }
  });

  it('allows renaming a default category', () => {
    const category = defaultCategory();

    category.updateName('Groceries');

    expect(category.name).toBe('Groceries');
    expect(category.isDefault).toBe(true);
  });
});
