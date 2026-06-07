import { Injectable, BadRequestException, ConflictException } from '@nestjs/common';
import { rawPrisma, forTenant } from '@hms/db/tenant-prisma';
import { createFirebaseUser } from '../auth/firebase';
import { UserRole } from '@prisma/client';

@Injectable()
export class StaffService {
  async getStaff(tenantId: string) {
    const db = forTenant(tenantId);
    return db.tenantUser.findMany({
      where: { tenantId },
      include: {
        user: { select: { id: true, email: true, fullName: true, isPlatform: true } },
      },
    });
  }

  async inviteStaff(tenantId: string, email: string, fullName: string, password: string, roles: UserRole[]) {
    if (!email || !password || !fullName) throw new BadRequestException('Missing required fields');
    if (!roles || roles.length === 0) throw new BadRequestException('At least one role is required');

    // Check if user already exists in Postgres
    let user = await rawPrisma.user.findUnique({ where: { email } });
    
    if (!user) {
      // Create user in Firebase
      try {
        const firebaseUser = await createFirebaseUser(email, password);
        // Create user in Postgres
        user = await rawPrisma.user.create({
          data: {
            firebaseUid: firebaseUser.uid,
            email,
            fullName,
            isPlatform: false,
          },
        });
      } catch (err: any) {
        if (err.code === 'auth/email-already-exists') {
          throw new ConflictException('User already exists in Authentication but not in database. Contact support.');
        }
        throw err;
      }
    }

    // Check if already a member of this tenant
    const existingMembership = await rawPrisma.tenantUser.findUnique({
      where: { tenantId_userId: { tenantId, userId: user.id } },
    });

    if (existingMembership) {
      throw new ConflictException('User is already staff in this hospital');
    }

    // Add membership and roles
    const membership = await rawPrisma.tenantUser.create({
      data: {
        tenantId,
        userId: user.id,
        active: true,
        roles: roles,
      },
      include: {
        user: { select: { id: true, email: true, fullName: true } },
      },
    });

    return membership;
  }
}
