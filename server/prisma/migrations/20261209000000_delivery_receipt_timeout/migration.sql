ALTER TABLE "transactions"
  ADD COLUMN "receipt_confirmation_due_at" TIMESTAMPTZ(3),
  ADD COLUMN "receipt_confirmation_paused_at" TIMESTAMPTZ(3),
  ADD COLUMN "receipt_reminder_sent_at" TIMESTAMPTZ(3);

ALTER TABLE "order_events" ALTER COLUMN "actor_id" DROP NOT NULL;
