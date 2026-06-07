// HMS SaaS — Super Admin controller (platform routes, gated by PlatformGuard)
import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { PlatformGuard } from '../common/permissions.guard';
import { SuperAdminService } from './super-admin.service';

@Controller('platform/tenants')
@UseGuards(PlatformGuard) // SAFETY: every route here requires req.ctx.isPlatform
export class SuperAdminController {
  constructor(private svc: SuperAdminService) {}

  @Get()
  list() { return this.svc.listTenants(); }

  @Post()
  create(@Req() req: Request, @Body() b: { name: string; slug: string; planCode: string }) {
    return this.svc.createTenant({ ...b, actorId: req.ctx!.userId });
  }

  @Post(':id/suspend')
  suspend(@Req() req: Request, @Param('id') id: string) {
    return this.svc.suspendTenant(id, req.ctx!.userId);
  }

  @Post(':id/activate')
  activate(@Req() req: Request, @Param('id') id: string) {
    return this.svc.activateTenant(id, req.ctx!.userId);
  }

  @Post(':id/modules')
  setModule(@Req() req: Request, @Param('id') id: string, @Body() b: { moduleCode: string; enabled: boolean }) {
    return this.svc.setModule(id, b.moduleCode, b.enabled, req.ctx!.userId);
  }
}
