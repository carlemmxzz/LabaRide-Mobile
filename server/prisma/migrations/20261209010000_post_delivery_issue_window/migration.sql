ALTER TABLE "transactions"
  ADD COLUMN "delivery_issue_deadline_at" TIMESTAMPTZ(3);

WITH delivered_events AS (
  SELECT transaction_id, MAX(created_at) AS delivered_at
  FROM "order_events"
  WHERE to_status = 'Delivered' AND action IN ('TripCompleted', 'delivered')
  GROUP BY transaction_id
), delivery_times AS (
  SELECT t.id, COALESCE(e.delivered_at, t.updated_at) AS delivered_at
  FROM "transactions" AS t
  LEFT JOIN delivered_events AS e ON e.transaction_id = t.id
  WHERE t.workflow_status IN ('Delivered', 'Completed')
)
UPDATE "transactions" AS t
SET "delivery_issue_deadline_at" = d.delivered_at + INTERVAL '48 hours',
    "receipt_confirmation_due_at" = CASE WHEN t.workflow_status = 'Delivered'
      THEN COALESCE(t."receipt_confirmation_due_at", d.delivered_at + INTERVAL '24 hours')
      ELSE t."receipt_confirmation_due_at" END
FROM delivery_times AS d
WHERE t.id = d.id;
