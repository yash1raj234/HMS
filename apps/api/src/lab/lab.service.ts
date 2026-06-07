import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';

type Db = any;

@Injectable()
export class LabService {
  async getCatalog(db: Db) {
    return db.labTestCatalog.findMany({ orderBy: { name: 'asc' } });
  }

  async addTestToCatalog(db: Db, data: { code: string; name: string; price: number }) {
    return db.labTestCatalog.create({ data });
  }

  async getOrders(db: Db, status?: string) {
    const where = status ? { status } : {};
    return db.labOrder.findMany({
      where,
      include: {
        patient: true,
        test: true,
        provider: true,
        results: true
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async createOrder(db: Db, data: { patientId: string; testId: string; encounterId?: string; providerId?: string; notes?: string }) {
    return db.$transaction(async (tx: Db) => {
      // Create the lab order
      const order = await tx.labOrder.create({
        data: {
          patientId: data.patientId,
          testId: data.testId,
          encounterId: data.encounterId,
          providerId: data.providerId,
          notes: data.notes,
          status: 'ORDERED'
        },
        include: { test: true }
      });

      // Optionally, queue a bill generation (Lab tests usually are billed before or after)
      // We will bill it immediately to ServiceCatalog if encounterId exists
      if (data.encounterId) {
        // We will do this via billing service or manually here
        // For now, let's keep it simple: Lab order is created. Billing can pull 'ORDERED' lab orders.
      }

      return order;
    });
  }

  async updateOrderStatus(db: Db, orderId: string, status: string) {
    return db.labOrder.update({
      where: { id: orderId },
      data: { status }
    });
  }

  async addResult(db: Db, orderId: string, data: { testName: string; value: string; unit?: string; refRange?: string; notes?: string }) {
    return db.$transaction(async (tx: Db) => {
      const result = await tx.labResult.create({
        data: {
          labOrderId: orderId,
          testName: data.testName,
          value: data.value,
          unit: data.unit,
          refRange: data.refRange,
          notes: data.notes
        }
      });

      // Auto-complete order if results are added (simple heuristic)
      await tx.labOrder.update({
        where: { id: orderId },
        data: { status: 'COMPLETED' }
      });

      return result;
    });
  }
}
