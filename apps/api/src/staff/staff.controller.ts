import { Controller, Get, Post, Body, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { StaffService } from './staff.service';
import { PermissionsGuard, RequirePermission } from '../common/permissions.guard';
import { UserRole } from '@prisma/client';

@Controller('staff')
@UseGuards(PermissionsGuard)
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Get()
  @RequirePermission('staff.manage')
  getStaff(@Req() req: Request) {
    return this.staffService.getStaff(req.ctx!.tenantId);
  }

  @Post()
  @RequirePermission('staff.manage')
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
