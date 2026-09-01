import { Module } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AI_PROVIDER } from '../../ai/ai-provider.port';
import { ConversationMemoryStore } from '../../ai/conversation/conversation-memory.store';
import { ConversationService } from '../../ai/conversation/conversation.service';
import { ClaudeAiProvider } from '../../ai/providers/claude-ai.provider';
import { CapabilityOrchestrator } from '../../application/orchestrator/capability-orchestrator';
import { PrismaCategoryRepository } from '../../infrastructure/persistence/prisma-category.repository';
import { CATEGORY_REPOSITORY } from '../../infrastructure/persistence/tokens';
import { BudgetsModule } from '../budgets/budgets.module';
import { CategoriesModule } from '../categories/categories.module';
import { ExpensesModule } from '../expenses/expenses.module';
import { GoalsModule } from '../goals/goals.module';
import { InsightsModule } from '../insights/insights.module';
import { PlanningModule } from '../planning/planning.module';
import { ProfileModule } from '../profile/profile.module';
import { RecurringExpensesModule } from '../recurring-expenses/recurring-expenses.module';
import { SimulationsModule } from '../simulations/simulations.module';
import { ChatController } from './chat.controller';

// Rate limiting is scoped to this module only (POST /chat) via a local
// ThrottlerGuard applied directly on the controller — not registered as a
// global APP_GUARD, which would apply it to every other endpoint.
@Module({
  imports: [
    ExpensesModule,
    BudgetsModule,
    ProfileModule,
    PlanningModule,
    SimulationsModule,
    CategoriesModule,
    GoalsModule,
    RecurringExpensesModule,
    InsightsModule,
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 20 }]),
  ],
  controllers: [ChatController],
  providers: [
    ConversationService,
    CapabilityOrchestrator,
    ConversationMemoryStore,
    ThrottlerGuard,
    { provide: AI_PROVIDER, useClass: ClaudeAiProvider },
    { provide: CATEGORY_REPOSITORY, useClass: PrismaCategoryRepository },
  ],
})
export class ChatModule {}
