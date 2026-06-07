// HMS SaaS — Doctor Schedule service. Manages weekly availability and available slots.
import { Injectable, NotFoundException } from '@nestjs/common';

type Db = any;

export interface SetScheduleInput {
  dayOfWeek: number;   // 0=Sun ... 6=Sat
  startTime: string;   // "09:00"
  endTime: string;     // "17:00"
  slotMins?: number;   // default 15
  maxPatients?: number;
}

@Injectable()
export class ScheduleService {
  /** Get a provider's weekly schedule. */
  async getSchedule(db: Db, providerId: string) {
    return db.doctorSchedule.findMany({
      where: { providerId },
      orderBy: { dayOfWeek: 'asc' },
    });
  }

  /** Set or update a schedule slot for a specific day. Upsert by [providerId, dayOfWeek]. */
  async setSchedule(db: Db, tenantId: string, providerId: string, input: SetScheduleInput) {
    // Verify provider exists
    const provider = await db.provider.findUnique({ where: { id: providerId } });
    if (!provider) throw new NotFoundException('Provider not found');

    return db.doctorSchedule.upsert({
      where: { providerId_dayOfWeek: { providerId, dayOfWeek: input.dayOfWeek } },
      update: {
        startTime: input.startTime,
        endTime: input.endTime,
        slotMins: input.slotMins ?? 15,
        maxPatients: input.maxPatients ?? null,
      },
      create: {
        tenantId,
        providerId,
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime,
        slotMins: input.slotMins ?? 15,
        maxPatients: input.maxPatients ?? null,
      },
    });
  }

  /** Delete a schedule entry (doctor not available on that day). */
  async deleteSchedule(db: Db, providerId: string, dayOfWeek: number) {
    return db.doctorSchedule.delete({
      where: { providerId_dayOfWeek: { providerId, dayOfWeek } },
    }).catch(() => { throw new NotFoundException('Schedule entry not found'); });
  }

  /** List all providers (doctors) with their schedules for a tenant. */
  async listProviders(db: Db) {
    return db.provider.findMany({
      where: { type: 'DOCTOR' },
      include: {
        user: { select: { fullName: true, email: true } },
        department: { select: { name: true } },
        schedules: { orderBy: { dayOfWeek: 'asc' } },
      },
      orderBy: { user: { fullName: 'asc' } },
    });
  }

  /** Available time slots for a provider on a given date. */
  async availableSlots(db: Db, providerId: string, date: string) {
    const d = new Date(date);
    const dayOfWeek = d.getDay(); // 0=Sun
    const schedule = await db.doctorSchedule.findUnique({
      where: { providerId_dayOfWeek: { providerId, dayOfWeek } },
    });
    if (!schedule) return []; // not available on this day

    // Find existing appointments for this provider on this date
    const startOfDay = new Date(d); startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(d); endOfDay.setHours(23, 59, 59, 999);
    const booked = await db.encounter.findMany({
      where: {
        providerId,
        scheduledAt: { gte: startOfDay, lte: endOfDay },
        status: { not: 'CANCELLED' },
      },
      select: { scheduledAt: true },
    });
    const bookedTimes = new Set(booked.map((e: any) => e.scheduledAt?.toISOString()));

    // Generate slots
    const slots: { time: string; available: boolean }[] = [];
    const [startH, startM] = schedule.startTime.split(':').map(Number);
    const [endH, endM] = schedule.endTime.split(':').map(Number);
    const startMins = startH * 60 + startM;
    const endMins = endH * 60 + endM;

    for (let m = startMins; m < endMins; m += schedule.slotMins) {
      const slotDate = new Date(d);
      slotDate.setHours(Math.floor(m / 60), m % 60, 0, 0);
      const iso = slotDate.toISOString();
      slots.push({ time: iso, available: !bookedTimes.has(iso) });
    }
    return slots;
  }
}
