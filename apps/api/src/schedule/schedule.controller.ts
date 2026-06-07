// HMS SaaS — Schedule controller. Doctor availability + slot management.
import { Body, Controller, Delete, Get, Param, Post, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { ScheduleService, SetScheduleInput } from './schedule.service';
import { RequirePermission } from '../common/permissions.guard';

@Controller('schedules')
export class ScheduleController {
  constructor(private svc: ScheduleService) {}

  /** List all doctors with their schedules. */
  @Get('providers')
  @RequirePermission('schedule.read')
  listProviders(@Req() req: Request) {
    return this.svc.listProviders(req.ctx!.db);
  }

  /** Get a provider's weekly schedule. */
  @Get(':providerId')
  @RequirePermission('schedule.read')
  getSchedule(@Req() req: Request, @Param('providerId') providerId: string) {
    return this.svc.getSchedule(req.ctx!.db, providerId);
  }

  /** Available time slots for a provider on a date. Query: ?date=2024-01-15 */
  @Get(':providerId/slots')
  @RequirePermission('schedule.read')
  availableSlots(
    @Req() req: Request,
    @Param('providerId') providerId: string,
    @Query('date') date: string,
  ) {
    return this.svc.availableSlots(req.ctx!.db, providerId, date || new Date().toISOString().slice(0, 10));
  }

  /** Set/update schedule for a day. */
  @Post(':providerId')
  @RequirePermission('schedule.write')
  setSchedule(
    @Req() req: Request,
    @Param('providerId') providerId: string,
    @Body() body: SetScheduleInput,
  ) {
    return this.svc.setSchedule(req.ctx!.db, req.ctx!.tenantId, providerId, body);
  }

  /** Remove schedule for a day (doctor unavailable). */
  @Delete(':providerId/:dayOfWeek')
  @RequirePermission('schedule.write')
  deleteSchedule(
    @Req() req: Request,
    @Param('providerId') providerId: string,
    @Param('dayOfWeek') dayOfWeek: string,
  ) {
    return this.svc.deleteSchedule(req.ctx!.db, providerId, parseInt(dayOfWeek));
  }
}
