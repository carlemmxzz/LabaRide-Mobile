BEGIN;

CREATE SEQUENCE customer_reference_seq MAXVALUE 99999999;
CREATE SEQUENCE admin_reference_seq MAXVALUE 99999999;
CREATE SEQUENCE shop_reference_seq MAXVALUE 99999999;
CREATE SEQUENCE rider_reference_seq MAXVALUE 99999999;

CREATE FUNCTION labaride_reference(prefix text, number bigint)
RETURNS text LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT prefix || '-' || substr(lpad(number::text, 8, '0'), 1, 4)
                       || '-' || substr(lpad(number::text, 8, '0'), 5, 4);
$$;

ALTER TABLE "users" ADD COLUMN "customer_reference" TEXT, ADD COLUMN "admin_reference" TEXT;
ALTER TABLE "shops" ADD COLUMN "shop_reference" TEXT;
ALTER TABLE "rider_profiles" ADD COLUMN "rider_reference" TEXT;
ALTER TABLE "transactions" ADD COLUMN "order_reference" TEXT;

WITH numbered AS (
  SELECT u.id, row_number() OVER (ORDER BY u.id) AS number FROM "users" u
  WHERE (NOT u.is_admin AND NOT u.is_rider AND NOT EXISTS (
    SELECT 1 FROM "rider_profiles" r WHERE r.user_id = u.id
  )) OR EXISTS (SELECT 1 FROM "transactions" t WHERE t.user_id = u.id)
)
UPDATE "users" u SET customer_reference = labaride_reference('CUS', numbered.number)
FROM numbered WHERE u.id = numbered.id;

WITH numbered AS (SELECT id, row_number() OVER (ORDER BY id) AS number FROM "users" WHERE is_admin)
UPDATE "users" u SET admin_reference = labaride_reference('ADM', numbered.number)
FROM numbered WHERE u.id = numbered.id;

WITH numbered AS (SELECT id, row_number() OVER (ORDER BY id) AS number FROM "shops")
UPDATE "shops" s SET shop_reference = labaride_reference('SHP', numbered.number)
FROM numbered WHERE s.id = numbered.id;

WITH numbered AS (SELECT user_id, row_number() OVER (ORDER BY user_id) AS number FROM "rider_profiles")
UPDATE "rider_profiles" r SET rider_reference = labaride_reference('RDR', numbered.number)
FROM numbered WHERE r.user_id = numbered.user_id;

SELECT setval('customer_reference_seq', greatest(count(*), 1), count(*) > 0) FROM "users" WHERE customer_reference IS NOT NULL;
SELECT setval('admin_reference_seq', greatest(count(*), 1), count(*) > 0) FROM "users" WHERE admin_reference IS NOT NULL;
SELECT setval('shop_reference_seq', greatest(count(*), 1), count(*) > 0) FROM "shops";
SELECT setval('rider_reference_seq', greatest(count(*), 1), count(*) > 0) FROM "rider_profiles";

CREATE UNIQUE INDEX "users_customer_reference_key" ON "users"("customer_reference");
CREATE UNIQUE INDEX "users_admin_reference_key" ON "users"("admin_reference");
CREATE UNIQUE INDEX "shops_shop_reference_key" ON "shops"("shop_reference");
CREATE UNIQUE INDEX "rider_profiles_rider_reference_key" ON "rider_profiles"("rider_reference");
CREATE UNIQUE INDEX "transactions_order_reference_key" ON "transactions"("order_reference");

ALTER TABLE "shops" ALTER COLUMN "shop_reference" SET NOT NULL,
  ALTER COLUMN "shop_reference" SET DEFAULT labaride_reference('SHP', nextval('shop_reference_seq'));
ALTER TABLE "rider_profiles" ALTER COLUMN "rider_reference" SET NOT NULL,
  ALTER COLUMN "rider_reference" SET DEFAULT labaride_reference('RDR', nextval('rider_reference_seq'));

-- Rider signup creates the user and rider profile in the same transaction.
-- Defer the check so a rider applicant does not receive a customer reference.
CREATE FUNCTION labaride_assign_user_references()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "users" SET admin_reference = labaride_reference('ADM', nextval('admin_reference_seq'))
  WHERE id = NEW.id AND is_admin AND admin_reference IS NULL;
  UPDATE "users" u SET customer_reference = labaride_reference('CUS', nextval('customer_reference_seq'))
  WHERE u.id = NEW.id AND NOT u.is_admin AND NOT u.is_rider AND u.customer_reference IS NULL
    AND NOT EXISTS (SELECT 1 FROM "rider_profiles" r WHERE r.user_id = u.id);
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER labaride_user_references
AFTER INSERT OR UPDATE OF is_admin, is_rider ON "users"
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION labaride_assign_user_references();

-- Serialize attempts at the same candidate while allowing other bookings to proceed.
CREATE FUNCTION labaride_order_reference()
RETURNS text LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  candidate integer;
  reference text;
BEGIN
  LOOP
    candidate := (('x' || substr(gen_random_uuid()::text, 1, 8))::bit(32)::bigint % 100000000)::integer;
    reference := labaride_reference('LR', candidate);
    IF pg_try_advisory_xact_lock(2941129, candidate) AND NOT EXISTS (
      SELECT 1 FROM "transactions" WHERE order_reference = reference
    ) THEN
      RETURN reference;
    END IF;
  END LOOP;
END;
$$;

UPDATE "transactions" SET order_reference = labaride_order_reference();
ALTER TABLE "transactions" ALTER COLUMN "order_reference" SET NOT NULL,
  ALTER COLUMN "order_reference" SET DEFAULT labaride_order_reference();

UPDATE "notifications" n
SET message = regexp_replace(n.message, '^Order #' || t.id || '\y', 'Order ' || t.order_reference)
FROM "transactions" t
WHERE n.transaction_id = t.id AND n.message ~ ('^Order #' || t.id || '\y');

COMMIT;
