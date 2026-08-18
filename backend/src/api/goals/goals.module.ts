import { Module } from '@nestjs/common';
import { GoalManagementCapability } from '../../application/capabilities/goal-management.capability';
import { GoalService } from '../../application/services/goal.service';
import { PrismaGoalRepository } from '../../infrastructure/persistence/prisma-goal.repository';
import { GOAL_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { GoalsController } from './goals.controller';

@Module({
  controllers: [GoalsController],
  providers: [
    GoalManagementCapability,
    GoalService,
    { provide: GOAL_REPOSITORY, useClass: PrismaGoalRepository },
  ],
  exports: [GoalManagementCapability],
})
export class GoalsModule {}
