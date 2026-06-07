// HMS SaaS — Billing Service. Handles invoicing, service catalog, and payments.
// All monetary values are in minor units (e.g., Paise or Cents). 10000 = ₹100.00.
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';

type Db = any;

export interface BillItemInput {
  catalogId: string;
  quantity: number;
}

export interface CreateBillInput {
  patientId: string;
  encounterId?: string;
  discount?: number; // Minor units
  notes?: string;
  items: BillItemInput[];
}

export interface AddPaymentInput {
  amount: number; // Minor units
  method: 'CASH' | 'CARD' | 'UPI' | 'BANK_TRANSFER' | 'INSURANCE';
  transactionId?: string;
  notes?: string;
}

@Injectable()
export class BillingService {
  /** Get the active service catalog (what we can bill for). */
  async getCatalog(db: Db, tenantId: string) {
    return db.serviceCatalog.findMany({
      where: { tenantId, active: true },
      orderBy: { name: 'asc' },
    });
  }

  /** Create a new bill. */
  async createBill(db: Db, tenantId: string, actorId: string, input: CreateBillInput) {
    if (!input.items || input.items.length === 0) {
      throw new BadRequestException('A bill must have at least one item');
    }

    // 1. Fetch catalog items to freeze prices and names
    const catalogIds = input.items.map(i => i.catalogId);
    const catalogItems = await db.serviceCatalog.findMany({
      where: { tenantId, id: { in: catalogIds } },
    });

    const catalogMap = new Map(catalogItems.map((c: any) => [c.id, c]));

    // 2. Prepare bill items and calculate totals
    let totalAmount = 0;
    const billItemsData = input.items.map(item => {
      const catalog = catalogMap.get(item.catalogId);
      if (!catalog) throw new BadRequestException(`Catalog item ${item.catalogId} not found`);

      const lineTotal = catalog.price * item.quantity;
      totalAmount += lineTotal;

      return {
        tenantId,
        catalogId: catalog.id,
        name: catalog.name, // snapshot name
        unitPrice: catalog.price, // snapshot price
        quantity: item.quantity,
        total: lineTotal,
      };
    });

    const discount = input.discount || 0;
    if (discount > totalAmount) {
      throw new BadRequestException('Discount cannot exceed total amount');
    }
    const netAmount = totalAmount - discount;
    const status = netAmount === 0 ? 'PAID' : 'UNPAID';

    // 3. Create the bill and items in a transaction
    const bill = await db.bill.create({
      data: {
        tenantId,
        patientId: input.patientId,
        encounterId: input.encounterId || null,
        totalAmount,
        discount,
        netAmount,
        status,
        notes: input.notes,
        items: {
          create: billItemsData,
        },
      },
      include: { items: true },
    });

    await db.auditLog.create({
      data: { tenantId, actorId, action: 'bill.create', entity: 'bill', entityId: bill.id },
    });

    return bill;
  }

  /** Get a specific bill with items and payments. */
  async getBill(db: Db, billId: string) {
    const bill = await db.bill.findUnique({
      where: { id: billId },
      include: {
        items: true,
        payments: { orderBy: { createdAt: 'desc' } },
        patient: true,
        encounter: { select: { tokenNumber: true, type: true } },
      },
    });
    if (!bill) throw new NotFoundException('Bill not found');
    return bill;
  }

  /** List bills for a tenant (optionally filtered by patient or status). */
  async listBills(db: Db, tenantId: string, filters?: { patientId?: string; status?: string }) {
    const where: any = { tenantId };
    if (filters?.patientId) where.patientId = filters.patientId;
    if (filters?.status) where.status = filters.status;

    return db.bill.findMany({
      where,
      include: { patient: { select: { fullName: true, mrn: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100, // Limit for recent bills
    });
  }

  /** Record a payment against a bill. */
  async addPayment(db: Db, tenantId: string, actorId: string, billId: string, input: AddPaymentInput) {
    if (input.amount <= 0) throw new BadRequestException('Payment amount must be greater than zero');

    // Use a transaction to ensure atomic payment application
    return await db.$transaction(async (tx: any) => {
      const bill = await tx.bill.findUnique({
        where: { id: billId },
        include: { payments: true },
      });

      if (!bill) throw new NotFoundException('Bill not found');
      if (bill.status === 'PAID' || bill.status === 'CANCELLED') {
        throw new BadRequestException(`Cannot add payment to a ${bill.status} bill`);
      }

      const previouslyPaid = bill.payments.reduce((sum: number, p: any) => sum + p.amount, 0);
      const balance = bill.netAmount - previouslyPaid;

      if (input.amount > balance) {
        throw new BadRequestException(`Payment amount (${input.amount}) exceeds outstanding balance (${balance})`);
      }

      // 1. Create the payment record
      const payment = await tx.payment.create({
        data: {
          tenantId,
          billId,
          amount: input.amount,
          method: input.method,
          transactionId: input.transactionId || null,
          collectedById: actorId,
          notes: input.notes,
        },
      });

      // 2. Update bill status
      const newTotalPaid = previouslyPaid + input.amount;
      const newStatus = newTotalPaid >= bill.netAmount ? 'PAID' : 'PARTIAL';

      await tx.bill.update({
        where: { id: billId },
        data: { status: newStatus },
      });

      await tx.auditLog.create({
        data: { tenantId, actorId, action: 'payment.add', entity: 'payment', entityId: payment.id },
      });

      return payment;
    });
  }

  /** Dashboard Stats: Get today's revenue and outstanding bills. */
  async getDailyStats(db: Db, tenantId: string) {
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);

    const [paymentsToday, unpaidCount] = await Promise.all([
      db.payment.aggregate({
        where: { tenantId, createdAt: { gte: startOfDay } },
        _sum: { amount: true },
      }),
      db.bill.count({
        where: { tenantId, status: { in: ['UNPAID', 'PARTIAL'] } },
      }),
    ]);

    return {
      revenueToday: paymentsToday._sum.amount || 0,
      unpaidBillsCount: unpaidCount,
    };
  }
}
