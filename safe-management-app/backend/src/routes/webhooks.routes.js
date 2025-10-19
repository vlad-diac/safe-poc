const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

/**
 * Webhook endpoint to receive events from safe-events-service
 * 
 * This endpoint receives real-time events from the Safe blockchain
 * and updates task statuses when payment batches are executed.
 */
router.post('/safe-events', async (req, res) => {
  // IMPORTANT: Respond immediately with 202 (safe-events-service requirement)
  res.status(202).send();

  // Process event asynchronously
  setImmediate(async () => {
    try {
      const event = req.body;
      console.log('📨 Received Safe event:', event.type, event);

      // Process based on event type
      switch (event.type) {
        case 'EXECUTED_MULTISIG_TRANSACTION':
          await handleExecutedTransaction(event);
          break;

        case 'PENDING_MULTISIG_TRANSACTION':
          await handlePendingTransaction(event);
          break;

        case 'NEW_CONFIRMATION':
          await handleNewConfirmation(event);
          break;

        case 'INCOMING_ETHER':
        case 'INCOMING_TOKEN':
          await handleIncomingPayment(event);
          break;

        case 'DELETED_MULTISIG_TRANSACTION':
          await handleDeletedTransaction(event);
          break;

        default:
          console.log('ℹ️  Unhandled event type:', event.type);
      }
    } catch (error) {
      console.error('❌ Error processing webhook event:', error);
      // Don't throw - we already responded with 202
    }
  });
});

/**
 * Handle executed multisig transaction
 * Updates task batch status and individual task statuses
 */
async function handleExecutedTransaction(event) {
  const { safeTxHash, failed, txHash, chainId } = event;

  console.log(`✅ Processing executed transaction: ${safeTxHash}`);

  // Update transaction in database
  await prisma.transaction.updateMany({
    where: { safeTxHash },
    data: {
      isExecuted: true,
      isSuccessful: !failed,
      transactionHash: txHash,
      executionDate: new Date(),
    },
  });

  // Broadcast generic transaction executed event to SSE
  if (global.sseClients) {
    const genericEvent = {
      type: 'EXECUTED_MULTISIG_TRANSACTION',
      safeTxHash,
      txHash,
      failed,
      chainId,
      timestamp: new Date().toISOString(),
    };
    
    global.sseClients.forEach(client => {
      try {
        client.res.write(`data: ${JSON.stringify(genericEvent)}\n\n`);
        console.log(`📢 Broadcasted EXECUTED_MULTISIG_TRANSACTION to session: ${client.sessionId}`);
      } catch (error) {
        console.error('Failed to send SSE event:', error);
      }
    });
  }

  // Check if this is a task batch
  const taskBatch = await prisma.taskBatch.findUnique({
    where: { safeTxHash },
    include: {
      tasks: true,
      session: true,
    },
  });

  if (taskBatch) {
    if (failed === 'true' || failed === true) {
      // Transaction failed - mark batch as failed
      await prisma.taskBatch.update({
        where: { id: taskBatch.id },
        data: {
          status: 'failed',
        },
      });

      console.log(`❌ Task batch ${taskBatch.id} failed`);
    } else {
      // Transaction succeeded - mark batch and tasks as completed
      await prisma.taskBatch.update({
        where: { id: taskBatch.id },
        data: {
          status: 'executed',
          executedAt: new Date(),
        },
      });

      // Update all tasks in the batch to "paid" status
      await prisma.task.updateMany({
        where: { batchId: taskBatch.id },
        data: { status: 'paid' },
      });

      console.log(`✅ Task batch ${taskBatch.id} executed successfully!`);
      console.log(`   - ${taskBatch.tasks.length} tasks marked as paid`);
      console.log(`   - Safe: ${taskBatch.session.safeAddress}`);

      // Broadcast event via SSE (we'll implement this next)
      broadcastTaskBatchCompleted(taskBatch);
    }
  }
}

/**
 * Handle pending multisig transaction
 * Updates transaction status when newly proposed
 */
async function handlePendingTransaction(event) {
  const { safeTxHash, to, data, chainId } = event;

  console.log(`⏳ Pending transaction detected: ${safeTxHash}`);

  // Check if this matches a draft transaction
  const draft = await prisma.draftTransaction.findUnique({
    where: { safeTxHash },
  });

  if (draft) {
    await prisma.draftTransaction.update({
      where: { safeTxHash },
      data: { status: 'proposed' },
    });
    console.log(`   - Draft transaction ${draft.id} marked as proposed`);
  }
}

/**
 * Handle new confirmation/signature
 * Updates confirmation count in UI
 */
async function handleNewConfirmation(event) {
  const { safeTxHash, owner, chainId } = event;

  console.log(`✍️  New signature from ${owner} on ${safeTxHash}`);

  // Update transaction confirmations
  const transaction = await prisma.transaction.findUnique({
    where: { safeTxHash },
  });

  if (transaction) {
    // Broadcast new signature event
    broadcastNewSignature(safeTxHash, owner);
  }
}

/**
 * Handle incoming payments
 * Could be used to auto-match to invoices
 */
async function handleIncomingPayment(event) {
  const { type, value, tokenAddress, txHash, chainId } = event;

  console.log(`💰 Incoming payment: ${value} ${type.includes('ETHER') ? 'ETH' : 'tokens'}`);

  // Could implement auto-invoice matching here
  // For now, just log it
}

/**
 * Handle deleted transaction
 * Update status to cancelled
 */
async function handleDeletedTransaction(event) {
  const { safeTxHash, chainId } = event;

  console.log(`🗑️  Transaction deleted: ${safeTxHash}`);

  await prisma.transaction.updateMany({
    where: { safeTxHash },
    data: { isExecuted: false },
  });
}

/**
 * Broadcast task batch completion via SSE
 * This will be used by the frontend to show notifications
 */
function broadcastTaskBatchCompleted(taskBatch) {
  // We'll implement SSE broadcasting in the next file
  // For now, just store in memory for SSE clients
  if (global.sseClients) {
    const event = {
      type: 'TASK_BATCH_COMPLETED',
      batchId: taskBatch.id,
      sessionId: taskBatch.sessionId,
      taskCount: taskBatch.tasks.length,
      timestamp: new Date().toISOString(),
    };

    global.sseClients.forEach(client => {
      if (client.sessionId === taskBatch.sessionId) {
        client.res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    });
  }
}

/**
 * Broadcast new signature event
 */
function broadcastNewSignature(safeTxHash, owner) {
  if (global.sseClients) {
    const event = {
      type: 'NEW_SIGNATURE',
      safeTxHash,
      owner,
      timestamp: new Date().toISOString(),
    };

    global.sseClients.forEach(client => {
      client.res.write(`data: ${JSON.stringify(event)}\n\n`);
    });
  }
}

module.exports = router;

