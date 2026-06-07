import { Controller, Get, Post, Body, Req, BadRequestException } from '@nestjs/common';
import { Request } from 'express';
import { InventoryService } from './inventory.service';
import { RequirePermission } from '../common/permissions.guard';

@Controller('inventory')
export class InventoryController {
  constructor(private readonly invSvc: InventoryService) {}

  @Get('items')
  @RequirePermission('inventory.read')
  async getItems(@Req() req: Request) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.invSvc.getItems(req.ctx.db);
  }

  @Post('items')
  @RequirePermission('inventory.write')
  async addItem(@Req() req: Request, @Body() data: { name: string; type: string; unit: string }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.invSvc.addItem(req.ctx.db, data);
  }

  @Post('batches')
  @RequirePermission('inventory.write')
  async addBatch(@Req() req: Request, @Body() data: { itemId: string; batchNumber: string; expiryDate: Date; quantity: number; unitPrice: number }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.invSvc.addBatch(req.ctx.db, data);
  }

  @Post('dispense')
  @RequirePermission('inventory.write')
  async dispense(@Req() req: Request, @Body() data: { itemId: string; quantity: number; reason?: string }) {
    if (!req.ctx?.tenantId) throw new BadRequestException('No tenant context');
    return this.invSvc.dispense(req.ctx.db, data);
  }
}
