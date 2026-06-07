// HMS SaaS — Consultation service. The clinical heart of the OPD flow.
// Encounter lifecycle:  WAITING → IN_PROGRESS (doctor starts) → COMPLETED (doctor finishes)
// During IN_PROGRESS, doctor records vitals, adds diagnoses, writes prescriptions.
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';

type Db = any;

export interface RecordVitalsInput {
  systolicBp?: number;
  diastolicBp?: number;
  pulse?: number;
  temperature?: number;
  spo2?: number;
  weightKg?: number;
  heightCm?: number;
  respiratoryRate?: number;
  notes?: string;
}

export interface AddDiagnosisInput {
  icdCode?: string;
  description: string;
  type?: string; // PRIMARY | SECONDARY | DIFFERENTIAL
  notes?: string;
}

@Injectable()
export class ConsultationService {
  /** Doctor picks a patient from the queue → moves encounter to IN_PROGRESS. */
  async startConsultation(db: Db, tenantId: string, actorId: string, encounterId: string) {
    const enc = await db.encounter.findUnique({ where: { id: encounterId } });
    if (!enc) throw new NotFoundException('Encounter not found');
    if (enc.status !== 'WAITING' && enc.status !== 'SCHEDULED') {
      throw new BadRequestException(`Cannot start consultation on encounter with status ${enc.status}`);
    }
    const updated = await db.encounter.update({
      where: { id: encounterId },
      data: { status: 'IN_PROGRESS', providerId: actorId },
      include: { patient: true, vitals: true, diagnoses: true, prescriptions: { include: { items: true } } },
    });
    await db.auditLog.create({
      data: { tenantId, actorId, action: 'consultation.start', entity: 'encounter', entityId: encounterId },
    });
    return updated;
  }

  /** Record vitals for an active encounter. Multiple readings allowed (e.g. nurse then doctor). */
  async recordVitals(db: Db, tenantId: string, actorId: string, encounterId: string, input: RecordVitalsInput) {
    const enc = await db.encounter.findUnique({ where: { id: encounterId } });
    if (!enc) throw new NotFoundException('Encounter not found');
    if (enc.status !== 'IN_PROGRESS' && enc.status !== 'WAITING') {
      throw new BadRequestException('Vitals can only be recorded on active encounters');
    }
    const vitals = await db.vitals.create({
      data: { tenantId, encounterId, ...input },
    });
    await db.auditLog.create({
      data: { tenantId, actorId, action: 'vitals.record', entity: 'vitals', entityId: vitals.id },
    });
    return vitals;
  }

  /** Add a diagnosis to an encounter (primary, secondary, or differential). */
  async addDiagnosis(db: Db, tenantId: string, actorId: string, encounterId: string, input: AddDiagnosisInput) {
    const enc = await db.encounter.findUnique({ where: { id: encounterId } });
    if (!enc) throw new NotFoundException('Encounter not found');
    if (enc.status !== 'IN_PROGRESS') {
      throw new BadRequestException('Diagnosis can only be added during active consultation');
    }
    const diag = await db.diagnosis.create({
      data: {
        tenantId, encounterId,
        icdCode: input.icdCode?.trim() || null,
        description: input.description.trim(),
        type: input.type || 'PRIMARY',
        notes: input.notes?.trim() || null,
      },
    });
    await db.auditLog.create({
      data: { tenantId, actorId, action: 'diagnosis.add', entity: 'diagnosis', entityId: diag.id },
    });
    return diag;
  }

  /** Complete the consultation — marks encounter COMPLETED with end timestamp. */
  async completeConsultation(db: Db, tenantId: string, actorId: string, encounterId: string) {
    const enc = await db.encounter.findUnique({
      where: { id: encounterId },
      include: { prescriptions: true },
    });
    if (!enc) throw new NotFoundException('Encounter not found');
    if (enc.status !== 'IN_PROGRESS') {
      throw new BadRequestException('Can only complete an in-progress consultation');
    }
    // Auto-finalize any DRAFT prescriptions on completion
    for (const rx of enc.prescriptions) {
      if (rx.status === 'DRAFT') {
        await db.prescription.update({ where: { id: rx.id }, data: { status: 'FINALIZED' } });
      }
    }
    const updated = await db.encounter.update({
      where: { id: encounterId },
      data: { status: 'COMPLETED', endedAt: new Date() },
      include: { patient: true, vitals: true, diagnoses: true, prescriptions: { include: { items: true } } },
    });
    await db.auditLog.create({
      data: { tenantId, actorId, action: 'consultation.complete', entity: 'encounter', entityId: encounterId },
    });
    return updated;
  }

  /** Get full encounter with all clinical data. */
  async getEncounterDetail(db: Db, encounterId: string) {
    const enc = await db.encounter.findUnique({
      where: { id: encounterId },
      include: {
        patient: { include: { identifiers: true } },
        provider: { include: { user: true, department: true } },
        vitals: { orderBy: { recordedAt: 'desc' } },
        diagnoses: true,
        prescriptions: { include: { items: true }, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!enc) throw new NotFoundException('Encounter not found');
    return enc;
  }

  /** Doctor's queue: encounters assigned to this provider or unassigned, for today. */
  async doctorQueue(db: Db, providerId?: string) {
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    return db.encounter.findMany({
      where: {
        type: 'OPD',
        status: { in: ['WAITING', 'IN_PROGRESS'] },
        startedAt: { gte: startOfDay },
        ...(providerId ? { OR: [{ providerId }, { providerId: null }] } : {}),
      },
      orderBy: [{ status: 'asc' }, { tokenNumber: 'asc' }], // IN_PROGRESS first, then by token
      include: { patient: true },
    });
  }

  /** Doctor's completed consultations for today. */
  async doctorCompleted(db: Db, providerId?: string) {
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    return db.encounter.findMany({
      where: {
        type: 'OPD',
        status: 'COMPLETED',
        startedAt: { gte: startOfDay },
        ...(providerId ? { providerId } : {}),
      },
      orderBy: { endedAt: 'desc' },
      include: { patient: true },
    });
  }
}
