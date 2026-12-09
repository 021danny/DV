ALTER TABLE "BankAccount"
  RENAME COLUMN "cardLastFour" TO "cardNumber";

ALTER TABLE "BankAccount"
  ALTER COLUMN "cardNumber" TYPE VARCHAR(16);
