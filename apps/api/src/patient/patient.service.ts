// HMS SaaS — Patient service. All operations run through the tenant-scoped client (req.ctx.db),
// so RLS guarantees a hospital only ever touches its own patients.
import { Injectable } from '@nestjs/common';

// The tenant-scoped Prisma client (forTenant). Loosely typed here to avoid coupling the
// controller layer to generated types.
type Db = any;

export interface RegisterPatientInput {
  fullName: string;
  dob?: string;     // YYYY-MM-DD
  sex?: string;     // M | F | OTHER
  phone?: string;
  abha?: string;    // ABHA / ABDM health id
  pmjay?: string;   // Ayushman Bharat (PM-JAY) card
  consents?: string[]; // e.g. ['TREATMENT','COMMS_SMS']
}

@Injectable()
export class PatientService {
  async list(db: Db) {
    return db.patient.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: { identifiers: true, consents: { where: { revokedAt: null } } },
    });
  }

  async register(db: Db, tenantId: string, actorId: string, input: RegisterPatientInput) {
    // Simple per-tenant MRN. The unique [tenantId, mrn] constraint protects against collisions;
    // a production system would use a sequence/counter table to avoid the count race.
    const count = await db.patient.count();
    const mrn = 'MRN' + String(count + 1).padStart(4, '0');

    const identifiers: { tenantId: string; system: string; value: string }[] = [];
    if (input.abha?.trim()) identifiers.push({ tenantId, system: 'ABHA', value: input.abha.trim() });
    if (input.pmjay?.trim()) identifiers.push({ tenantId, system: 'PMJAY', value: input.pmjay.trim() });

    // TREATMENT consent is always recorded; others (e.g. SMS) only if granted. DPDP requires this.
    const purposes = Array.from(new Set(['TREATMENT', ...(input.consents ?? [])]));

    const patient = await db.patient.create({
      data: {
        tenantId,
        mrn,
        fullName: input.fullName.trim(),
        dob: input.dob ? new Date(input.dob) : null,
        sex: input.sex || null,
        phone: input.phone?.trim() || null,
        identifiers: identifiers.length ? { create: identifiers } : undefined,
        consents: { create: purposes.map((purpose) => ({ tenantId, purpose })) },
      },
      include: { identifiers: true, consents: true },
    });

    // Append-only audit entry.
    await db.auditLog.create({
      data: { tenantId, actorId, action: 'patient.create', entity: 'patient', entityId: patient.id },
    });
    return patient;
  }
}
