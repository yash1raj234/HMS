// HMS SaaS — Prescription service. Creates and manages prescriptions attached to encounters.
// A prescription belongs to an encounter. Multiple prescriptions per encounter are allowed
// (e.g. updated prescription after follow-up review).
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';

type Db = any;

export interface PrescriptionItemInput {
  drugName: string;
  dosage: string;
  frequency: string;  // OD, BD, TDS, QDS, SOS, etc.
  duration: string;    // "5 days", "2 weeks"
  route?: string;      // ORAL, IV, IM, TOPICAL, SUBLINGUAL
  instructions?: string;
  quantity?: number;
}

export interface CreatePrescriptionInput {
  notes?: string;
  items: PrescriptionItemInput[];
}

@Injectable()
export class PrescriptionService {
  /** Create a new prescription with line items for an encounter. */
  async create(db: Db, tenantId: string, providerId: string, encounterId: string, input: CreatePrescriptionInput) {
    const enc = await db.encounter.findUnique({ where: { id: encounterId } });
    if (!enc) throw new NotFoundException('Encounter not found');
    if (enc.status !== 'IN_PROGRESS') {
      throw new BadRequestException('Prescriptions can only be created during active consultation');
    }
    if (!input.items?.length) throw new BadRequestException('At least one prescription item is required');

    const rx = await db.prescription.create({
      data: {
        tenantId,
        encounterId,
        providerId,
        status: 'DRAFT',
        notes: input.notes?.trim() || null,
        items: {
          create: input.items.map((item) => ({
            tenantId,
            drugName: item.drugName.trim(),
            dosage: item.dosage.trim(),
            frequency: item.frequency.trim(),
            duration: item.duration.trim(),
            route: item.route?.trim() || null,
            instructions: item.instructions?.trim() || null,
            quantity: item.quantity || null,
          })),
        },
      },
      include: { items: true },
    });

    await db.auditLog.create({
      data: { tenantId, actorId: providerId, action: 'prescription.create', entity: 'prescription', entityId: rx.id },
    });
    return rx;
  }

  /** Finalize a draft prescription (no more edits after this). */
  async finalize(db: Db, tenantId: string, actorId: string, prescriptionId: string) {
    const rx = await db.prescription.findUnique({ where: { id: prescriptionId } });
    if (!rx) throw new NotFoundException('Prescription not found');
    if (rx.status !== 'DRAFT') throw new BadRequestException('Only DRAFT prescriptions can be finalized');

    const updated = await db.prescription.update({
      where: { id: prescriptionId },
      data: { status: 'FINALIZED' },
      include: { items: true },
    });
    await db.auditLog.create({
      data: { tenantId, actorId, action: 'prescription.finalize', entity: 'prescription', entityId: prescriptionId },
    });
    return updated;
  }

  /** List all prescriptions for an encounter. */
  async listForEncounter(db: Db, encounterId: string) {
    return db.prescription.findMany({
      where: { encounterId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Get a single prescription by ID with all items. */
  async getById(db: Db, id: string) {
    const rx = await db.prescription.findUnique({
      where: { id },
      include: { items: true, encounter: { include: { patient: true } } },
    });
    if (!rx) throw new NotFoundException('Prescription not found');
    return rx;
  }
}
