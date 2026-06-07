import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';

type Db = any;

@Injectable()
export class InsuranceService {
  async getProviders(db: Db) {
    return db.insuranceProvider.findMany({ orderBy: { name: 'asc' } });
  }

  async addProvider(db: Db, data: { name: string; contact?: string }) {
    return db.insuranceProvider.create({ data });
  }

  async addPatientPolicy(db: Db, data: { patientId: string; providerId: string; policyNumber: string; coverageDetails?: string }) {
    return db.patientInsurance.create({ data });
  }

  async getPatientPolicies(db: Db, patientId: string) {
    return db.patientInsurance.findMany({
      where: { patientId },
      include: { provider: true }
    });
  }

  async getClaims(db: Db) {
    return db.insuranceClaim.findMany({
      include: { bill: true, provider: true },
      orderBy: { createdAt: 'desc' }
    });
  }

  async createClaim(db: Db, data: { billId: string; providerId: string; claimAmount: number; notes?: string }) {
    return db.$transaction(async (tx: Db) => {
      const bill = await tx.bill.findUnique({ where: { id: data.billId } });
      if (!bill) throw new NotFoundException('Bill not found');

      return tx.insuranceClaim.create({
        data: {
          billId: data.billId,
          providerId: data.providerId,
          claimAmount: data.claimAmount,
          notes: data.notes,
          status: 'PENDING'
        }
      });
    });
  }

  async updateClaimStatus(db: Db, claimId: string, status: string, approvedAmount?: number) {
    return db.$transaction(async (tx: Db) => {
      const claim = await tx.insuranceClaim.update({
        where: { id: claimId },
        data: { status, approvedAmount }
      });

      if (status === 'APPROVED' && approvedAmount) {
        // Automatically add a payment to the bill from INSURANCE
        await tx.payment.create({
          data: {
            billId: claim.billId,
            amount: approvedAmount,
            method: 'INSURANCE',
            transactionId: claim.id,
            notes: 'Insurance claim approved'
          }
        });

        // Recalculate bill status
        const bill = await tx.bill.findUnique({
          where: { id: claim.billId },
          include: { payments: true }
        });
        
        const paid = bill.payments.reduce((sum: number, p: any) => sum + p.amount, 0);
        await tx.bill.update({
          where: { id: claim.billId },
          data: { status: paid >= bill.netAmount ? 'PAID' : 'PARTIAL' }
        });
      }

      return claim;
    });
  }
}
