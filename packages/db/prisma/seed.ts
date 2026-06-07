// HMS SaaS — seed (SYNTHETIC DATA ONLY — never real patient data, never a production tenant)
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const PERMISSIONS = [
  'patient.read', 'patient.write',
  'appointment.read', 'appointment.write',
  'encounter.read', 'encounter.write',
  'prescription.read', 'prescription.write',
  'vitals.write',
  'diagnosis.write',
  'consultation.read', 'consultation.write',
  'schedule.read', 'schedule.write',
  'bill.read', 'bill.write', 'bill.refund',
  'tenant.manage', 'staff.manage',
];

const ROLE_PERMS: Record<string, string[]> = {
  HOSPITAL_ADMIN: [
    'patient.read','patient.write','appointment.read','appointment.write',
    'encounter.read','encounter.write','consultation.read',
    'prescription.read','schedule.read','schedule.write',
    'bill.read','bill.write','staff.manage',
  ],
  RECEPTION: [
    'patient.read','patient.write','appointment.read','appointment.write',
    'encounter.read','schedule.read','bill.read','bill.write',
  ],
  DOCTOR: [
    'patient.read','encounter.read','encounter.write',
    'consultation.read','consultation.write',
    'prescription.read','prescription.write',
    'vitals.write','diagnosis.write',
    'appointment.read','schedule.read','schedule.write',
  ],
  NURSE: [
    'patient.read','encounter.read','vitals.write','consultation.read',
  ],
  ACCOUNTANT: ['bill.read','bill.write','bill.refund'],
};

async function main() {
  // Plans (money in minor units)
  const plans = [
    { code: 'STARTER', name: 'Starter', priceInr: 499900, priceUsd: 5900, interval: 'MONTH', userLimit: 10, modules: ['PATIENT','OPD','BILLING'] },
    { code: 'GROWTH', name: 'Growth', priceInr: 1499900, priceUsd: 17900, interval: 'MONTH', userLimit: 50, modules: ['PATIENT','OPD','BILLING','PHARMACY','LAB'] },
    { code: 'PROFESSIONAL', name: 'Professional', priceInr: 3999900, priceUsd: 44900, interval: 'MONTH', userLimit: 200, modules: ['PATIENT','OPD','IPD','BILLING','PHARMACY','LAB','RADIOLOGY','ANALYTICS'] },
    { code: 'ENTERPRISE', name: 'Enterprise', priceInr: 0, priceUsd: 0, interval: 'YEAR', userLimit: null as any, modules: ['ALL'] },
  ];
  for (const p of plans) await prisma.plan.upsert({ where: { code: p.code }, update: {}, create: p });

  for (const key of PERMISSIONS)
    await prisma.permission.upsert({ where: { key }, update: {}, create: { key } });

  // NOTE: seed runs as the privileged/owner role (pre-RLS bootstrap), so tenant scoping is set
  // explicitly here rather than via forTenant(). App runtime must NEVER write this way.
  const starter = await prisma.plan.findUniqueOrThrow({ where: { code: 'STARTER' } });
  const tenant = await prisma.tenant.create({
    data: { name: 'Demo Clinic (synthetic)', slug: 'demo-clinic', status: 'ACTIVE', tier: 'POOL' },
  });
  const sub = await prisma.subscription.create({
    data: {
      tenantId: tenant.id, planId: starter.id, status: 'TRIALING',
      currentPeriodEnd: new Date(Date.now() + 14 * 864e5),
    },
  });
  await prisma.moduleEntitlement.createMany({
    data: starter.modules.map((m) => ({ tenantId: tenant.id, subscriptionId: sub.id, moduleCode: m })),
  });

  // Roles + permissions for this tenant
  const roleMap: Record<string, string> = {};
  for (const [code, perms] of Object.entries(ROLE_PERMS)) {
    const role = await prisma.role.create({ data: { tenantId: tenant.id, code, name: code } });
    roleMap[code] = role.id;
    const permRows = await prisma.permission.findMany({ where: { key: { in: perms } } });
    await prisma.rolePermission.createMany({ data: permRows.map((p) => ({ roleId: role.id, permissionId: p.id })) });
  }

  // Synthetic patients — fictional names, no real identifiers
  const patients = await Promise.all([
    prisma.patient.create({ data: { tenantId: tenant.id, mrn: 'MRN0001', fullName: 'Asha Test', sex: 'F', phone: '+910000000001' } }),
    prisma.patient.create({ data: { tenantId: tenant.id, mrn: 'MRN0002', fullName: 'Ravi Sample', sex: 'M', phone: '+910000000002' } }),
    prisma.patient.create({ data: { tenantId: tenant.id, mrn: 'MRN0003', fullName: 'Priya Demo', sex: 'F', phone: '+910000000003' } }),
  ]);

  // Dev Super Admin so AUTH_MODE=dev logs straight in (matches DevAuthMiddleware's fixed UID).
  await prisma.user.upsert({
    where: { id: '00000000-0000-0000-0000-0000000000de' },
    update: {},
    create: { id: '00000000-0000-0000-0000-0000000000de', firebaseUid: 'dev-platform', email: 'dev@hms.local', fullName: 'Dev Admin', isPlatform: true },
  });

  // ── Demo Doctor ──
  const docUser = await prisma.user.create({
    data: { firebaseUid: 'dev-doctor', email: 'doctor@demo.local', fullName: 'Dr. Sharma (Demo)', isPlatform: false },
  });
  const docMembership = await prisma.tenantUser.create({
    data: { tenantId: tenant.id, userId: docUser.id },
  });
  await prisma.userRole.create({
    data: { tenantUserId: docMembership.id, roleId: roleMap['DOCTOR'] },
  });
  // Create a facility + department for the doctor
  const facility = await prisma.facility.create({
    data: { tenantId: tenant.id, name: 'Main Building' },
  });
  const dept = await prisma.department.create({
    data: { tenantId: tenant.id, facilityId: facility.id, name: 'General Medicine' },
  });
  const provider = await prisma.provider.create({
    data: { tenantId: tenant.id, userId: docUser.id, departmentId: dept.id, type: 'DOCTOR', regNumber: 'MCI-DEMO-1234' },
  });

  // Doctor schedule: Mon-Fri 9:00-17:00, 15-min slots
  for (let day = 1; day <= 5; day++) {
    await prisma.doctorSchedule.create({
      data: { tenantId: tenant.id, providerId: provider.id, dayOfWeek: day, startTime: '09:00', endTime: '17:00', slotMins: 15 },
    });
  }

  // ── Demo Receptionist ──
  const recUser = await prisma.user.create({
    data: { firebaseUid: 'dev-reception', email: 'reception@demo.local', fullName: 'Meera Reception (Demo)', isPlatform: false },
  });
  const recMembership = await prisma.tenantUser.create({
    data: { tenantId: tenant.id, userId: recUser.id },
  });
  await prisma.userRole.create({
    data: { tenantUserId: recMembership.id, roleId: roleMap['RECEPTION'] },
  });

  // ── A couple of OPD encounters with vitals so the doctor dashboard has data ──
  const enc1 = await prisma.encounter.create({
    data: {
      tenantId: tenant.id, patientId: patients[0].id, providerId: provider.id,
      type: 'OPD', status: 'WAITING', tokenNumber: 1, chiefComplaint: 'Fever and headache for 3 days',
    },
  });
  const enc2 = await prisma.encounter.create({
    data: {
      tenantId: tenant.id, patientId: patients[1].id, providerId: provider.id,
      type: 'OPD', status: 'WAITING', tokenNumber: 2, chiefComplaint: 'Follow-up for diabetes',
    },
  });

  // ── Service Catalog (Billing Phase 3) ──
  const catalog = await Promise.all([
    prisma.serviceCatalog.create({ data: { tenantId: tenant.id, code: 'CONSULT-GEN', name: 'General Consultation', type: 'CONSULTATION', price: 50000 } }),
    prisma.serviceCatalog.create({ data: { tenantId: tenant.id, code: 'LAB-CBC', name: 'Complete Blood Count (CBC)', type: 'LAB_TEST', price: 35000 } }),
    prisma.serviceCatalog.create({ data: { tenantId: tenant.id, code: 'RAD-CHEST', name: 'X-Ray Chest PA', type: 'PROCEDURE', price: 80000 } }),
  ]);

  // ── Sample Bills ──
  // Bill 1: Unpaid bill for enc1
  await prisma.bill.create({
    data: {
      tenantId: tenant.id, patientId: patients[0].id, encounterId: enc1.id,
      totalAmount: 50000, discount: 0, netAmount: 50000, status: 'UNPAID', notes: 'Consultation fee',
      items: {
        create: [{ tenantId: tenant.id, catalogId: catalog[0].id, name: catalog[0].name, quantity: 1, unitPrice: 50000, total: 50000 }]
      }
    }
  });

  // Bill 2: Fully paid bill for an earlier walk-in
  const paidBill = await prisma.bill.create({
    data: {
      tenantId: tenant.id, patientId: patients[2].id,
      totalAmount: 85000, discount: 5000, netAmount: 80000, status: 'PAID', notes: 'Walk-in tests',
      items: {
        create: [
          { tenantId: tenant.id, catalogId: catalog[0].id, name: catalog[0].name, quantity: 1, unitPrice: 50000, total: 50000 },
          { tenantId: tenant.id, catalogId: catalog[1].id, name: catalog[1].name, quantity: 1, unitPrice: 35000, total: 35000 }
        ]
      }
    }
  });
  await prisma.payment.create({
    data: { tenantId: tenant.id, billId: paidBill.id, amount: 80000, method: 'UPI', transactionId: 'UPI-DEMO-123', collectedById: recUser.id }
  });

  console.log(`Seeded synthetic tenant ${tenant.slug} (${tenant.id})`);
  console.log(`  Doctor: ${docUser.email} (provider ${provider.id})`);
  console.log(`  Receptionist: ${recUser.email}`);
  console.log(`  Patients: ${patients.map(p => p.mrn).join(', ')}`);
  console.log(`  OPD Queue: 2 encounters waiting`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
