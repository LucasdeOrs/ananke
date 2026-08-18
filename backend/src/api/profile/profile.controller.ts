import { Body, Controller, Get, Put, Req } from '@nestjs/common';
import { UserConfigurationCapability } from '../../application/capabilities/user-configuration.capability';
import { RequestWithUser } from '../../common/request-with-user';
import { UpdateProfileDto } from '../dto/update-profile.dto';

// Thin Communication Layer — no :id, since there is exactly one profile per
// user (docs/API-specification.md: GET/PUT /api/v1/profile).
@Controller('profile')
export class ProfileController {
  constructor(private readonly userConfiguration: UserConfigurationCapability) {}

  @Get()
  async get(@Req() req: RequestWithUser) {
    return this.userConfiguration.getProfile(req.userId);
  }

  @Put()
  async update(@Req() req: RequestWithUser, @Body() dto: UpdateProfileDto) {
    return this.userConfiguration.updateProfile(req.userId, dto);
  }
}
