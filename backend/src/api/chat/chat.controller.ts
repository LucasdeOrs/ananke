import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ConversationService } from '../../ai/conversation/conversation.service';
import { RequestWithUser } from '../../common/request-with-user';
import { ChatMessageDto } from '../dto/chat-message.dto';

// Thin Communication Layer — docs/API-specification.md pattern extended to
// chat: POST /api/v1/chat. No business logic, no AI logic — just hands the
// message to the Conversation Service. Rate-limited (20 req/min/IP) because
// this is the one endpoint that spends real money per call.
@Controller('chat')
@UseGuards(ThrottlerGuard)
export class ChatController {
  constructor(private readonly conversationService: ConversationService) {}

  @Post()
  async chat(@Req() req: RequestWithUser, @Body() dto: ChatMessageDto) {
    return this.conversationService.handleMessage(req.userId, dto.message);
  }
}
