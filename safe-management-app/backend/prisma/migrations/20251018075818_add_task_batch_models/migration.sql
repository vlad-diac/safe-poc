-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "vendorName" TEXT NOT NULL,
    "vendorAddress" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "token" TEXT NOT NULL DEFAULT 'USDS',
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'needs_invoice',
    "hasInvoice" BOOLEAN NOT NULL DEFAULT false,
    "invoiceUrl" TEXT,
    "month" TIMESTAMP(3) NOT NULL,
    "batchId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskBatch" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "safeTxHash" TEXT NOT NULL,
    "transactionData" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'proposed',
    "senderAddress" TEXT,
    "senderSignature" TEXT,
    "proposedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "executedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskBatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Task_sessionId_status_month_idx" ON "Task"("sessionId", "status", "month");

-- CreateIndex
CREATE INDEX "Task_month_idx" ON "Task"("month");

-- CreateIndex
CREATE INDEX "Task_batchId_idx" ON "Task"("batchId");

-- CreateIndex
CREATE UNIQUE INDEX "TaskBatch_safeTxHash_key" ON "TaskBatch"("safeTxHash");

-- CreateIndex
CREATE INDEX "TaskBatch_sessionId_idx" ON "TaskBatch"("sessionId");

-- CreateIndex
CREATE INDEX "TaskBatch_status_idx" ON "TaskBatch"("status");

-- CreateIndex
CREATE INDEX "TaskBatch_safeTxHash_idx" ON "TaskBatch"("safeTxHash");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "SafeSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "TaskBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskBatch" ADD CONSTRAINT "TaskBatch_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "SafeSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
