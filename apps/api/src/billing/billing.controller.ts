import { Controller, Get, Post, Body, Param, Req, UseGuards, Query } from '@nestjs/common';
import { BillingService, CreateBillInput, AddPaymentInput } from './billing.service';
import { PermissionsGuard, RequirePermission } from '../common/permissions.guard';

@Controller('billing')
@UseGuards(PermissionsGuard)
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('catalog')
  @RequirePermission('bill.read') // Anyone who can read bills can see the catalog
  async getCatalog(@Req() req: any) {
    const { db, tenantId } = req.ctx;
    return this.billingService.getCatalog(db, tenantId);
  }

  @Get('stats')
  @RequirePermission('bill.read')
  async getStats(@Req() req: any) {
    const { db, tenantId } = req.ctx;
    return this.billingService.getDailyStats(db, tenantId);
  }

  @Get('bills')
  @RequirePermission('bill.read')
  async listBills(
    @Req() req: any,
    @Query('patientId') patientId?: string,
    @Query('status') status?: string,
  ) {
    const { db, tenantId } = req.ctx;
    return this.billingService.listBills(db, tenantId, { patientId, status });
  }

  @Get('bills/:id')
  @RequirePermission('bill.read')
  async getBill(@Req() req: any, @Param('id') id: string) {
    const { db } = req.ctx;
    return this.billingService.getBill(db, id);
  }

  @Post('bills')
  @RequirePermission('bill.write')
  async createBill(@Req() req: any, @Body() body: CreateBillInput) {
    const { db, tenantId, userId } = req.ctx;
    return this.billingService.createBill(db, tenantId, userId, body);
  }

  @Post('bills/:id/payments')
  @RequirePermission('payment.write')
  async addPayment(
    @Req() req: any,
    @Param('id') billId: string,
    @Body() body: AddPaymentInput,
  ) {
    const { db, tenantId, userId } = req.ctx;
    return this.billingService.addPayment(db, tenantId, userId, billId, body);
  }
}
