import { Injectable } from '@nestjs/common';
import { FinancialProfile as PrismaFinancialProfile } from '@prisma/client';
import { FinancialProfile } from '../../domain/financial-profile/financial-profile.entity';
import { FinancialProfileRepository } from '../../domain/financial-profile/financial-profile.repository';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrismaFinancialProfileRepository implements FinancialProfileRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUserId(userId: string): Promise<FinancialProfile | null> {
    const row = await this.prisma.financialProfile.findUnique({ where: { userId } });
    return row ? toDomain(row) : null;
  }

  async update(profile: FinancialProfile): Promise<FinancialProfile> {
    const row = await this.prisma.financialProfile.update({
      where: { userId: profile.userId },
      data: {
        monthlyIncome: profile.monthlyIncome,
        investmentGoal: profile.investmentGoal,
        currency: profile.currency,
        timezone: profile.timezone,
      },
    });
    return toDomain(row);
  }
}

function toDomain(row: PrismaFinancialProfile): FinancialProfile {
  return FinancialProfile.fromPersistence({
    id: row.id,
    userId: row.userId,
    monthlyIncome: row.monthlyIncome,
    investmentGoal: row.investmentGoal,
    currency: row.currency,
    timezone: row.timezone,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}
