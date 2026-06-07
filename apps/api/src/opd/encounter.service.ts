// HMS SaaS — OPD / Encounter service. Tenant-scoped via req.ctx.db (RLS enforced).
// An OPD visit is an Encounter(type=OPD). Walk-ins enter the queue immediately with a token;
// booked appointments start as SCHEDULED and get a token at check-in.
import { Injectable } from '@nestjs/common';

type Db = any;

export interface CreateVisitInput {
  patientId: string;
  providerId?: string;
  chiefComplaint?: string;
  scheduledAt?: string; // ISO; present => booked appointment, absent => walk-in
}

@Injectable()
export class EncounterService {
  private startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }

  // Next OPD token for today (max + 1).
  private async nextToken(db: Db): Promise<number> {
    const agg = await db.encounter.aggregate({
      _max: { tokenNumber: true },
      where: { type: 'OPD', tokenNumber: { not: null }, startedAt: { gte: this.startOfToday() } },
    });
    return (agg._max.tokenNumber ?? 0) + 1;
  }

  async create(db: Db, tenantId: string, actorId: string, input: CreateVisitInput) {
    const isWalkIn = !input.scheduledAt;
    const tokenNumber = isWalkIn ? await this.nextToken(db) : null;
    const enc = await db.encounter.create({
      data: {
        tenantId, patientId: input.patientId, providerId: input.providerId ?? null,
        type: 'OPD',
        status: isWalkIn ? 'WAITING' : 'SCHEDULED',
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        chiefComplaint: input.chiefComplaint?.trim() || null,
        tokenNumber,
      },
      include: { patient: true },
    });
    await db.auditLog.create({ data: { tenantId, actorId, action: 'encounter.create', entity: 'encounter', entityId: enc.id } });
    return enc;
  }

  // Move a SCHEDULED appointment into the live queue with a token.
  async checkin(db: Db, tenantId: string, actorId: string, id: string) {
    const token = await this.nextToken(db);
    const enc = await db.encounter.update({ where: { id }, data: { status: 'WAITING', tokenNumber: token } });
    await db.auditLog.create({ data: { tenantId, actorId, action: 'encounter.checkin', entity: 'encounter', entityId: id } });
    return enc;
  }

  async cancel(db: Db, tenantId: string, actorId: string, id: string) {
    const enc = await db.encounter.update({ where: { id }, data: { status: 'CANCELLED' } });
    await db.auditLog.create({ data: { tenantId, actorId, action: 'encounter.cancel', entity: 'encounter', entityId: id } });
    return enc;
  }

  // Live OPD queue, ordered by token.
  queue(db: Db) {
    return db.encounter.findMany({
      where: { type: 'OPD', status: 'WAITING' },
      orderBy: { tokenNumber: 'asc' },
      include: { patient: true },
    });
  }

  // Everything for today (any status).
  today(db: Db) {
    return db.encounter.findMany({
      where: { type: 'OPD', startedAt: { gte: this.startOfToday() } },
      orderBy: { startedAt: 'desc' },
      include: { patient: true },
    });
  }
}
