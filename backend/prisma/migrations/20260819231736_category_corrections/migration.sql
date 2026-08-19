-- CreateTable
CREATE TABLE "category_corrections" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "merchant" VARCHAR(255),
    "from_category_id" TEXT,
    "to_category_id" TEXT,
    "corrected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "category_corrections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "category_corrections_user_id_merchant_idx" ON "category_corrections"("user_id", "merchant");

-- AddForeignKey
ALTER TABLE "category_corrections" ADD CONSTRAINT "category_corrections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category_corrections" ADD CONSTRAINT "category_corrections_from_category_id_fkey" FOREIGN KEY ("from_category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category_corrections" ADD CONSTRAINT "category_corrections_to_category_id_fkey" FOREIGN KEY ("to_category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
