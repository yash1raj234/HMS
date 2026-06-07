# Hospital Management System (HMS) - SaaS Platform

## Overview
We are building a multi-tenant Hospital Management System (SaaS) that provides a comprehensive platform for managing hospital operations, from patient registration and clinical encounters to complex inventory, labs, and insurance billing.

The system is designed to serve multiple hospitals (tenants) from a single platform deployment, with strong Data Isolation (via Row Level Security in Postgres) and centralized Super Admin management.

## Project Structure
- **Monorepo**: Uses `pnpm` workspaces.
- **Frontend (`apps/web`)**: Next.js (App Router), React, Tailwind CSS. Implements role-based dynamic dashboards.
- **Backend (`apps/api`)**: NestJS backend providing REST APIs. Secure routes with tenant-level context and permissions extraction.
- **Database (`packages/db`)**: Prisma ORM with PostgreSQL. Row Level Security (RLS) ensures that hospital data remains isolated per tenant.
- **Authentication**: Firebase Authentication is used to verify users. User RBAC (Role-Based Access Control) and platform membership reside in the Postgres database.

---

## Phased Implementation Plan

The project was broken down into 6 main phases to manage its massive scope.

### Phase 1: Database Expansion (✅ Completed)
- **What we did:** Expanded `schema.prisma` to include foundational models for all modules.
- **Models added:** IPD (`Ward`, `Bed`, `Admission`), Lab (`LabTestCatalog`, `LabOrder`, `LabResult`), Inventory (`InventoryItem`, `InventoryBatch`, `InventoryTransaction`), Insurance (`InsuranceProvider`, `PatientInsurance`, `InsuranceClaim`).

### Phase 2: Real Authentication & RBAC (✅ Completed)
- **What we did:** Replaced the mock login with a production-ready Firebase email/password flow.
- **Backend:** `TenantContextMiddleware` now rigorously enforces valid Firebase tokens and resolves tenant contexts via headers (`X-Tenant-Id`) or platform status (`isPlatform: true`).
- **RBAC UI:** Added staff management APIs and UI (`/staff` endpoints and `StaffController`) to invite and assign roles to users.

### Phase 3: IPD & Ward Management (✅ Completed)
- **What we did:** Built the Inpatient Department (IPD) systems.
- **API & UI:** Created `ipd.controller.ts` and `ipd.service.ts`. Built the IPD Dashboard for viewing ward layouts, bed availability, patient admissions, and discharges.

### Phase 4: Lab & Diagnostics (✅ Completed)
- **What we did:** Integrated Laboratory systems.
- **API & UI:** Created `lab.controller.ts` and `lab.service.ts`. Built a "Laboratory Dashboard" for technicians to view pending orders, input test results, and finalize reports. Doctors can now order tests from the consultation view.

### Phase 5: Inventory & Pharmacy Upgrades (✅ Completed)
- **What we did:** Built a comprehensive inventory tracker.
- **API & UI:** Built the "Inventory Manager" UI to manage incoming stock, track batches, and monitor expiry dates. Added APIs for tracking inventory transactions.

### Phase 6: Insurance & TPA (✅ Completed)
- **What we did:** Implemented claims management and insurance tracking.
- **API & UI:** Added the `getClaims` method to `InsuranceService` and built a "Claims Dashboard" allowing billers to track patient share versus insurance claims for TPA approvals.

---

## Current Status & Next Steps
All primary foundational phases (1 through 6) have been implemented and pushed to the repository. The application features a robust auth system with Firebase and complex modules for IPD, Labs, Inventory, and Insurance.

### Next Actions for Developers:
1. **End-to-End Testing**: We need to perform full manual and automated E2E tests traversing the entire patient lifecycle: Registration → IPD Admission → Lab Ordering → Pharmacy Dispense (Inventory deduction) → Insurance Split Billing.
2. **UI Verification**: Ensure the mobile responsiveness and edge-case handling on the newly added Lab, Inventory, and Insurance dashboards.
3. **Data Seeding & Demos**: Populate test data across all tables to present realistic scenarios to potential clients.

## How to Update this Document
Whenever you introduce a new Module or complete a significant architectural change (e.g., integrating a Payment Gateway, adding Telemedicine), add a **"Phase 7+"** section above and update the `Current Status` block accordingly. Maintain the checkbox markers (`✅ Completed`, `🔄 In Progress`, `⏳ Pending`) to accurately reflect the development state.
