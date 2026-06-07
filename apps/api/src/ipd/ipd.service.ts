import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Request } from 'express';

type Db = any;

@Injectable()
export class IpdService {
  async getWards(db: Db) {
    return db.ward.findMany({
      include: {
        beds: {
          include: {
            admissions: {
              where: { status: 'ADMITTED' },
              include: { patient: true }
            }
          }
        }
      }
    });
  }

  async addWard(db: Db, data: { name: string; type: string; totalBeds: number }) {
    return db.$transaction(async (tx: Db) => {
      const ward = await tx.ward.create({
        data: { name: data.name, type: data.type }
      });
      
      const beds = Array.from({ length: data.totalBeds }).map((_, i) => ({
        wardId: ward.id,
        bedNumber: `${data.name.substring(0,1).toUpperCase()}-${i+1}`
      }));
      
      await tx.bed.createMany({ data: beds });
      return ward;
    });
  }

  async admitPatient(db: Db, data: { patientId: string; bedId: string; chiefComplaint?: string }) {
    const bed = await db.bed.findUnique({ where: { id: data.bedId } });
    if (!bed || bed.status !== 'AVAILABLE') {
      throw new BadRequestException('Bed is not available');
    }

    return db.$transaction(async (tx: Db) => {
      // 1. Create an IPD Encounter
      const encounter = await tx.encounter.create({
        data: {
          patientId: data.patientId,
          type: 'IPD',
          status: 'IN_PROGRESS',
          chiefComplaint: data.chiefComplaint
        }
      });

      // 2. Create the Admission record
      const admission = await tx.admission.create({
        data: {
          patientId: data.patientId,
          encounterId: encounter.id,
          bedId: data.bedId,
          status: 'ADMITTED'
        }
      });

      // 3. Mark the bed as OCCUPIED
      await tx.bed.update({
        where: { id: data.bedId },
        data: { status: 'OCCUPIED' }
      });

      return admission;
    });
  }

  async dischargePatient(db: Db, admissionId: string) {
    const admission = await db.admission.findUnique({ where: { id: admissionId } });
    if (!admission || admission.status !== 'ADMITTED') {
      throw new BadRequestException('Invalid admission');
    }

    return db.$transaction(async (tx: Db) => {
      // 1. Update Admission
      await tx.admission.update({
        where: { id: admissionId },
        data: { status: 'DISCHARGED', dischargedAt: new Date() }
      });

      // 2. Free up the bed
      await tx.bed.update({
        where: { id: admission.bedId },
        data: { status: 'AVAILABLE' }
      });

      // 3. Complete the Encounter
      await tx.encounter.update({
        where: { id: admission.encounterId },
        data: { status: 'COMPLETED', endedAt: new Date() }
      });

      return { success: true };
    });
  }
}
