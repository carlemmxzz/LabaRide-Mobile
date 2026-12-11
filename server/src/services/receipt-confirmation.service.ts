import prisma from '../config/database';
import { changeState, lockOrder, recordEvent } from './dispatch.service';
import { orderNotificationCopy } from '../utils/order-notification-copy';

const REMINDER_LEAD_MS = 60 * 60 * 1000;

export async function processReceiptConfirmations(now = new Date(), onChange?: () => void) {
  let changed = false;
  const due = await prisma.transaction.findMany({ where: { workflowStatus: 'Delivered', receiptConfirmationDueAt: { lte: now }, receiptConfirmationPausedAt: null }, select: { id: true }, orderBy: { id: 'asc' }, take: 100 });
  for (const { id } of due) {
    const completed = await prisma.$transaction(async tx => {
      const order = await lockOrder(tx, id);
      if (order.workflowStatus !== 'Delivered' || !order.receiptConfirmationDueAt || order.receiptConfirmationDueAt > now || order.receiptConfirmationPausedAt) return false;
      const latestIssue = await tx.orderEvent.findFirst({ where: { transactionId: id, action: { in: ['IssueReported', 'issue', 'resolveIssue', 'IssueResolved'] } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { action: true } });
      if (latestIssue && ['IssueReported', 'issue'].includes(latestIssue.action)) {
        await tx.transaction.update({ where: { id }, data: { receiptConfirmationPausedAt: now } });
        return false;
      }
      await tx.transaction.update({ where: { id }, data: { receiptConfirmationDueAt: null, receiptConfirmationPausedAt: null } });
      await changeState(tx, order, null, 'ReceiptAutoConfirmed', 'Completed', 'Automatically confirmed 24 hours after rider delivery; no customer issue was reported.');
      return true;
    });
    changed ||= completed;
  }

  const reminderCutoff = new Date(now.getTime() + REMINDER_LEAD_MS);
  const reminders = await prisma.transaction.findMany({ where: { workflowStatus: 'Delivered', receiptConfirmationDueAt: { gt: now, lte: reminderCutoff }, receiptConfirmationPausedAt: null, receiptReminderSentAt: null }, select: { id: true, userId: true, orderReference: true }, orderBy: [{ receiptConfirmationDueAt: 'asc' }, { id: 'asc' }], take: 100 });
  for (const order of reminders) {
    const sent = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM transactions WHERE id = ${order.id} FOR UPDATE`;
      const current = await tx.transaction.findUnique({ where: { id: order.id }, select: { workflowStatus: true, receiptConfirmationDueAt: true, receiptConfirmationPausedAt: true, receiptReminderSentAt: true } });
      if (!current || current.workflowStatus !== 'Delivered' || !current.receiptConfirmationDueAt || current.receiptConfirmationDueAt <= now || current.receiptConfirmationDueAt > reminderCutoff || current.receiptConfirmationPausedAt || current.receiptReminderSentAt) return false;
      await tx.transaction.update({ where: { id: order.id }, data: { receiptReminderSentAt: now } });
      const copy = orderNotificationCopy({ audience: 'customer', orderId: order.id, orderReference: order.orderReference, action: 'ReceiptConfirmationReminder', status: 'Delivered' });
      await tx.notification.create({ data: { userId: order.userId, transactionId: order.id, audience: 'customer', shopMode: false,
        title: 'Please confirm your laundry delivery', message: `${copy.message} It will be automatically confirmed in about one hour unless you report an issue.` } });
      return true;
    });
    changed ||= sent;
  }
  if (changed) onChange?.();
  return { processed: due.length, reminders: reminders.length };
}

