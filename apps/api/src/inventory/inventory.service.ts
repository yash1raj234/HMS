import { Injectable, BadRequestException } from '@nestjs/common';

type Db = any;

@Injectable()
export class InventoryService {
  async getItems(db: Db) {
    return db.inventoryItem.findMany({
      include: {
        batches: true
      },
      orderBy: { name: 'asc' }
    });
  }

  async addItem(db: Db, data: { name: string; type: string; unit: string }) {
    return db.inventoryItem.create({ data });
  }

  async addBatch(db: Db, data: { itemId: string; batchNumber: string; expiryDate: Date; quantity: number; unitPrice: number }) {
    return db.$transaction(async (tx: Db) => {
      const batch = await tx.inventoryBatch.create({
        data: {
          itemId: data.itemId,
          batchNumber: data.batchNumber,
          expiryDate: new Date(data.expiryDate),
          quantity: data.quantity,
          unitPrice: data.unitPrice
        }
      });

      await tx.inventoryTransaction.create({
        data: {
          itemId: data.itemId,
          batchId: batch.id,
          type: 'IN',
          quantity: data.quantity,
          reason: 'Initial Stock'
        }
      });

      return batch;
    });
  }

  async dispense(db: Db, data: { itemId: string; quantity: number; reason?: string }) {
    return db.$transaction(async (tx: Db) => {
      // Find oldest valid batch first (FEFO: First Expire First Out)
      const batches = await tx.inventoryBatch.findMany({
        where: {
          itemId: data.itemId,
          quantity: { gt: 0 },
          expiryDate: { gt: new Date() }
        },
        orderBy: { expiryDate: 'asc' }
      });

      let remaining = data.quantity;
      for (const batch of batches) {
        if (remaining <= 0) break;
        
        const deduct = Math.min(batch.quantity, remaining);
        remaining -= deduct;

        await tx.inventoryBatch.update({
          where: { id: batch.id },
          data: { quantity: { decrement: deduct } }
        });

        await tx.inventoryTransaction.create({
          data: {
            itemId: data.itemId,
            batchId: batch.id,
            type: 'OUT',
            quantity: deduct,
            reason: data.reason || 'Dispensed'
          }
        });
      }

      if (remaining > 0) {
        throw new BadRequestException(`Insufficient stock. Short by ${remaining}`);
      }

      return { success: true };
    });
  }
}
