import { FinancialProfile } from './financial-profile.entity';

// No "save"/create method: exactly one FinancialProfile per user, created
// alongside the user in prisma/seed.ts. The application layer only reads
// and updates it.
export interface FinancialProfileRepository {
  findByUserId(userId: string): Promise<FinancialProfile | null>;
  update(profile: FinancialProfile): Promise<FinancialProfile>;
}
