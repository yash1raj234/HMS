import { Controller, Get, Post, Body, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { StaffService } from './staff.service';
import { RolesGuard, Roles } from '../auth/roles.guard';
import { UserRole } from '@prisma/client';

@Controller('staff')
@UseGuards(RolesGuard)
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Get()
  @Roles(UserRole.HOSPITAL_ADMIN)
  getStaff(@Req() req: Request) {
    return this.staffService.getStaff(req.ctx!.tenantId);
  }

  @Post()
  @Roles(UserRole.HOSPITAL_ADMIN)
  inviteStaff(
    @Req() req: Request,
    @Body() body: { email: string; fullName: string; password: string; roles: UserRole[] }
  ) {
    return this.staffService.inviteStaff(
      req.ctx!.tenantId,
      body.email,
      body.fullName,
      body.password,
      body.roles
    );
  }
}
