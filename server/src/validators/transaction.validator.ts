import { z } from 'zod';
import { addressSchema } from './address.validator';

export const createTransactionSchema = z.object({
  body: z.object({
    deliveryQuoteId: z.string().uuid().optional(),
    shopId: z.number().int().positive(),
    serviceName: z.string().min(1),
    serviceIds: z.array(z.number().int().positive()).min(1).refine(
      (ids) => new Set(ids).size === ids.length, 'Select each service only once',
    ).optional(),
    kiloAmount: z.number().finite().positive().refine(
      (value) => Number(value.toFixed(2)) === value,
      'Enter a weight with up to two decimal places',
    ),
    // Kept for existing clients; the server calculates all prices from the shop.
    subtotal: z.number().optional(),
    deliveryFee: z.number().optional(),
    voucherDiscount: z.number().optional(),
    totalAmount: z.number().optional(),
    deliveryType: z.enum(['Deliver', 'Pickup']),
    collectionMethod: z.enum(['Dropoff', 'ShopPickup']).default('Dropoff'),
    collectionAddress: addressSchema.optional(),
    ...addressSchema.shape,
    requestedPickupAt: z.string().datetime({ offset: true }).nullish(),
    scheduledDate: z.string().nullish(),
    scheduledTime: z.string().nullish(),
    paymentMethod: z.string().default('Cash on Delivery'),
    notes: z.string().optional(),
    items: z.array(z.object({
      itemName: z.string(),
      quantity: z.number().int().positive()
    })).optional()
  }).superRefine((data, ctx) => {
    if (data.collectionMethod === 'ShopPickup' && !data.collectionAddress) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Choose a collection address for shop pickup.', path: ['collectionAddress'] });
    }
    if (data.collectionMethod === 'ShopPickup' && (!data.requestedPickupAt || Date.parse(data.requestedPickupAt) <= Date.now())) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Choose a future requested laundry pickup time.', path: ['requestedPickupAt'] });
    }
  }).transform(data => ({
    ...data,
    collectionAddress: data.collectionMethod === 'ShopPickup' ? data.collectionAddress : undefined,
    requestedPickupAt: data.collectionMethod === 'ShopPickup' ? data.requestedPickupAt : null,
    scheduledDate: null,
    scheduledTime: null,
  }))
});

export const updateStatusSchema = z.object({
  body: z.object({
    status: z.enum(['Pending', 'Accepted', 'Queued', 'Processing', 'Ready', 'Completed', 'Cancelled']),
    notes: z.string().optional(),
    estimatedReadyAt: z.string().datetime({ offset: true }).optional(),
    estimateReason: z.string().trim().max(500).optional(),
    confirmPickup: z.boolean().optional(),
    receiveAndStart: z.literal(true).optional(),
    acceptanceExplanation: z.string().trim().min(1, 'Enter an acceptance explanation').max(500).optional(),
  })
});

export const cancelTransactionSchema = z.object({
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z.object({
    reason: z.string({ required_error: 'Choose a cancellation reason' }).trim().min(1, 'Choose a cancellation reason').max(500),
  }),
});

export const startProcessingTimerSchema = z.object({
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z.object({ phase: z.enum(['washing', 'drying']) }).strict(),
});
