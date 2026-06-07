import { Controller, Get } from '@nestjs/common';
import { rawPrisma } from '@hms/db/tenant-prisma';

@Controller('health')
export class HealthController {
  @Get()
  async check() {
    // readiness: confirm the DB answers
    await rawPrisma.$queryRaw`SELECT 1`;
    return { status: 'ok', ts: new Date().toISOString() };
  }
}
