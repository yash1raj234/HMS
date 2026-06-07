// HMS SaaS — Super Admin (platform) service
// Cross-tenant operations. Reachable ONLY via PlatformGuard-protected routes. Every action audited.
// NOTE: payments are intentionally deferred. Subscription status is set manually here for now;
// a billing provider (Razorpay/Stripe) will later drive status via webhooks — see billingHook().

import { Injectable, NotFoundException } from '@nestjs/common';
import { platformDb } from '@hms/db/tenant-prisma';

@Injectable()
export class SuperAdminService {
  /** Create a tenant + its subscription + module entitlements from the chosen plan. */
  async createTenant(input: { name: string; slug: string; planCode: string; actorId?: string }) {
    const plan = await platformDb.plan.findUniqueOrThrow({ where: { code: input.planCode } });

    const tenant = await platformDb.tenant.create({
      data: { name: input.name, slug: input.slug, status: 'ACTIVE', tier: 'POOL' },
    });
    const sub = await platformDb.subscription.create({
      data: {
        tenantId: tenant.id, planId: plan.id,
        status: 'TRIALING',                 // payments deferred: no provider yet
        providerSubId: null,                 // <-- billing hook fills this later
        currentPeriodEnd: new Date(Date.now() + 14 * 864e5),
      },
    });
    await platformDb.moduleEntitlement.createMany({
      data: plan.modules.map((m) => ({ tenantId: tenant.id, subscriptionId: sub.id, moduleCode: m })),
    });

    await this.audit(tenant.id, input.actorId, 'tenant.create', 'tenant', tenant.id);
    return tenant;
  }

  async suspendTenant(id: string, actorId?: string) {
    const t = await platformDb.tenant.update({ where: { id }, data: { status: 'SUSPENDED' } })
      .catch(() => { throw new NotFoundException('Tenant not found'); });
    await this.audit(id, actorId, 'tenant.suspend', 'tenant', id);
    return t;
  }

  async activateTenant(id: string, actorId?: string) {
    const t = await platformDb.tenant.update({ where: { id }, data: { status: 'ACTIVE' } })
      .catch(() => { throw new NotFoundException('Tenant not found'); });
    await this.audit(id, actorId, 'tenant.activate', 'tenant', id);
    return t;
  }

  /** Enable/disable a module for a tenant. */
  async setModule(tenantId: string, moduleCode: string, enabled: boolean, actorId?: string) {
    const sub = await platformDb.subscription.findUniqueOrThrow({ where: { tenantId } });
    await platformDb.moduleEntitlement.upsert({
      where: { subscriptionId_moduleCode: { subscriptionId: sub.id, moduleCode } },
      update: { enabled },
      create: { tenantId, subscriptionId: sub.id, moduleCode, enabled },
    });
    await this.audit(tenantId, actorId, enabled ? 'module.enable' : 'module.disable', 'module_entitlement', moduleCode);
  }

  listTenants() {
    return platformDb.tenant.findMany({ include: { subscription: { include: { plan: true } } } });
  }

  /**
   * PAYMENTS DEFERRED — placeholder for the future billing webhook.
   * When Razorpay/Stripe is added, their webhook handler will call this to flip subscription
   * status (ACTIVE / PAST_DUE / CANCELED) and store providerSubId. Do not implement live charges yet.
   */
  async billingHook(_event: unknown): Promise<void> {
    throw new Error('Billing not implemented yet — payments are deferred to a later phase.');
  }

  private async audit(tenantId: string, actorId: string | undefined, action: string, entity: string, entityId?: string) {
    await platformDb.auditLog.create({ data: { tenantId, actorId: actorId ?? null, action, entity, entityId } });
  }
}
