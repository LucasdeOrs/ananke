import { Module } from '@nestjs/common';
import { UserConfigurationCapability } from '../../application/capabilities/user-configuration.capability';
import { FinancialProfileService } from '../../application/services/financial-profile.service';
import { PrismaFinancialProfileRepository } from '../../infrastructure/persistence/prisma-financial-profile.repository';
import { FINANCIAL_PROFILE_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { ProfileController } from './profile.controller';

@Module({
  controllers: [ProfileController],
  providers: [
    UserConfigurationCapability,
    FinancialProfileService,
    { provide: FINANCIAL_PROFILE_REPOSITORY, useClass: PrismaFinancialProfileRepository },
  ],
  exports: [UserConfigurationCapability],
})
export class ProfileModule {}
