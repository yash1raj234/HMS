import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { BillingService } from '../billing/billing.service';

type Db = any;

@Injectable()
export class PharmacyService {
  constructor(private billingSvc: BillingService) {}

  /** List finalized or dispensed prescriptions for the pharmacy dashboard */
  async listPrescriptions(db: Db, tenantId: string, status?: string) {
    return db.prescription.findMany({
      where: { 
        tenantId,
        status: status ? status : { in: ['FINALIZED', 'DISPENSED'] }
      },
      include: {
        items: true,
        encounter: {
          include: { patient: true, provider: { include: { user: true } } }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  /** Mark a prescription as dispensed and optionally generate a bill */
  async dispenseAndBill(db: Db, tenantId: string, actorId: string, prescriptionId: string) {
    const rx = await db.prescription.findUnique({
      where: { id: prescriptionId, tenantId },
      include: { items: true, encounter: true }
    });

    if (!rx) throw new NotFoundException('Prescription not found');
    if (rx.status !== 'FINALIZED') throw new BadRequestException('Prescription is not finalized or already dispensed');

    // Update status
    const updated = await db.prescription.update({
      where: { id: prescriptionId },
      data: { status: 'DISPENSED' },
      include: { items: true, encounter: { include: { patient: true } } }
    });

    // We will automatically map the drugs to the Service Catalog, or if not found, create a generic item.
    // For MVP, we will bill everything as generic PHARMACY items.
    const billItems = [];
    
    // Find a fallback generic pharmacy item, or create one on the fly if needed
    let catalogItem = await db.serviceCatalog.findFirst({
      where: { tenantId, type: 'PHARMACY' }
    });
    
    if (!catalogItem) {
      catalogItem = await db.serviceCatalog.create({
        data: {
          tenantId,
          code: 'RX-GEN',
          name: 'Pharmacy Medicine',
          type: 'PHARMACY',
          price: 10000 // default to 100.00 INR/USD if not set
        }
      });
    }

    // Build items payload
    for (const item of updated.items) {
      billItems.push({
        catalogId: catalogItem.id,
        quantity: item.quantity || 1, // fallback to 1 unit if doctor didn't specify quantity
        nameOverride: `Rx: ${item.drugName} (${item.dosage})`, // Save drug name on the bill
      });
    }

    if (billItems.length > 0) {
      // Create Bill
      const bill = await this.billingSvc.createBill(db, tenantId, actorId, {
        patientId: updated.encounter.patientId,
        encounterId: updated.encounter.id,
        discount: 0,
        notes: `Auto-generated from Prescription ${prescriptionId}`,
        items: billItems
      });

      await db.auditLog.create({
        data: { tenantId, actorId, action: 'pharmacy.dispense', entity: 'prescription', entityId: prescriptionId },
      });

      return { prescription: updated, bill };
    }

    return { prescription: updated };
  }
}
