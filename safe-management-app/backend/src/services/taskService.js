const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const protocolKitService = require('./protocolKitService');
const { ethers } = require('ethers');

/**
 * Task Service - Business logic for managing payment tasks
 */

/**
 * Create multiple tasks in a single transaction
 * @param {string} sessionId - Safe session ID
 * @param {Date|string} month - Month for grouping tasks
 * @param {Array} tasks - Array of task objects
 * @returns {Promise<Array>} Created tasks
 */
async function createTasks(sessionId, month, tasks) {
  try {
    console.log('[TaskService] Creating tasks:', {
      sessionId,
      month,
      taskCount: tasks.length
    });

    // Validate session exists
    const session = await prisma.safeSession.findUnique({
      where: { id: sessionId }
    });

    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    // Convert month to Date object if it's a string
    const monthDate = typeof month === 'string' ? new Date(month) : month;

    // Validate and prepare tasks with vendors
    const tasksToCreate = [];
    
    for (const task of tasks) {
      if (!task.vendorAddress) {
        throw new Error('vendorAddress is required for each task');
      }
      if (!task.amount) {
        throw new Error('amount is required for each task');
      }

      // Find or create vendor
      let vendor = await prisma.vendor.findFirst({
        where: {
          sessionId,
          address: task.vendorAddress
        }
      });

      if (!vendor) {
        // Create new vendor if it doesn't exist
        vendor = await prisma.vendor.create({
          data: {
            sessionId,
            name: task.vendorName || 'Unknown Vendor',
            address: task.vendorAddress,
            category: task.category || 'contractor',
            description: task.description || null
          }
        });
        console.log('[TaskService] Created new vendor:', vendor.name);
      }

      tasksToCreate.push({
        sessionId,
        vendorId: vendor.id,
        amount: task.amount,
        token: task.token || 'USDS',
        description: task.description || null,
        month: monthDate,
        status: 'needs_invoice',
        hasInvoice: false
      });
    }

    // Create all tasks in a transaction
    const createdTasks = await prisma.$transaction(
      tasksToCreate.map(task =>
        prisma.task.create({ 
          data: task,
          include: {
            vendor: true,
            session: true
          }
        })
      )
    );

    console.log('[TaskService] Created tasks:', createdTasks.length);
    return createdTasks;
  } catch (error) {
    console.error('[TaskService] Error creating tasks:', error);
    throw new Error(`Failed to create tasks: ${error.message}`);
  }
}

/**
 * Get tasks with filtering options
 * @param {string} sessionId - Safe session ID
 * @param {Object} filters - Filter options
 * @returns {Promise<Array>} Tasks
 */
async function getTasks(sessionId, filters = {}) {
  try {
    console.log('[TaskService] Getting tasks:', { sessionId, filters });

    const where = { sessionId };

    // Filter by month
    if (filters.month) {
      const monthDate = new Date(filters.month);
      const startOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
      const endOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 23, 59, 59);

      where.month = {
        gte: startOfMonth,
        lte: endOfMonth
      };
    }

    // Filter by status
    if (filters.status) {
      where.status = filters.status;
    }

    // Build query
    const query = {
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        vendor: true, // Include vendor details
        batch: true,
        session: {
          select: {
            id: true,
            name: true,
            safeAddress: true,
            chainId: true
          }
        }
      }
    };

    // Add pagination if provided
    if (filters.limit) {
      query.take = parseInt(filters.limit);
    }
    if (filters.offset) {
      query.skip = parseInt(filters.offset);
    }

    const tasks = await prisma.task.findMany(query);

    console.log('[TaskService] Found tasks:', tasks.length);
    return tasks;
  } catch (error) {
    console.error('[TaskService] Error getting tasks:', error);
    throw new Error(`Failed to get tasks: ${error.message}`);
  }
}

/**
 * Update a task
 * @param {string} taskId - Task ID
 * @param {Object} updates - Fields to update
 * @returns {Promise<Object>} Updated task
 */
async function updateTask(taskId, updates) {
  try {
    console.log('[TaskService] Updating task:', { taskId, updates });

    // Validate task exists
    const existingTask = await prisma.task.findUnique({
      where: { id: taskId }
    });

    if (!existingTask) {
      throw new Error(`Task not found: ${taskId}`);
    }

    // Prevent status change if task is already batched
    if (existingTask.batchId && updates.status && updates.status !== existingTask.status) {
      throw new Error('Cannot change status of a task that is already in a batch');
    }

    // Auto-update status to "ready_to_post" when invoice is added
    const updateData = { ...updates };
    if (updates.hasInvoice === true || updates.invoiceUrl) {
      updateData.hasInvoice = true;
      if (existingTask.status === 'needs_invoice') {
        updateData.status = 'ready_to_post';
      }
    }

    const updatedTask = await prisma.task.update({
      where: { id: taskId },
      data: updateData,
      include: {
        batch: true,
        session: true
      }
    });

    console.log('[TaskService] Task updated:', updatedTask.id);
    return updatedTask;
  } catch (error) {
    console.error('[TaskService] Error updating task:', error);
    throw new Error(`Failed to update task: ${error.message}`);
  }
}

/**
 * Batch multiple tasks into a Safe transaction
 * @param {string} sessionId - Safe session ID
 * @param {Array<string>} taskIds - Array of task IDs to batch
 * @returns {Promise<Object>} Batch transaction data
 */
async function batchTasks(sessionId, taskIds) {
  try {
    console.log('[TaskService] Batching tasks:', { sessionId, taskIds });

    // Validate session exists
    const session = await prisma.safeSession.findUnique({
      where: { id: sessionId }
    });

    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    // Validate all tasks exist and are eligible for batching
    const tasks = await prisma.task.findMany({
      where: {
        id: { in: taskIds },
        sessionId
      },
      include: {
        vendor: true
      }
    });

    if (tasks.length !== taskIds.length) {
      throw new Error('Some tasks were not found or do not belong to this session');
    }

    // Validate all tasks have status "ready_to_post"
    const invalidTasks = tasks.filter(t => t.status !== 'ready_to_post');
    if (invalidTasks.length > 0) {
      throw new Error(`Some tasks are not ready to post. All tasks must have status "ready_to_post". Invalid task IDs: ${invalidTasks.map(t => t.id).join(', ')}`);
    }

    // Validate no task is already in a batch
    const batchedTasks = tasks.filter(t => t.batchId !== null);
    if (batchedTasks.length > 0) {
      throw new Error(`Some tasks are already in a batch. Task IDs: ${batchedTasks.map(t => t.id).join(', ')}`);
    }

    // Convert tasks to Safe transaction recipients
    const recipients = tasks.map(task => ({
      address: task.vendor.address, // Use vendor's address
      // Convert amount from USDS to wei (assuming 18 decimals)
      // If the amount is already in wei, we should use it directly
      // For now, assuming it's in USDS units and needs conversion
      amount: ethers.parseUnits(task.amount, 18).toString(),
      data: '0x',
      operation: 0 // CALL
    }));

    console.log('[TaskService] Creating batch transaction with recipients:', recipients.length);

    // Create Safe batch transaction using ProtocolKit
    const { safeTransaction, safeTxHash, transactionData } = 
      await protocolKitService.createBatchTransaction(session, recipients);

    console.log('[TaskService] Batch transaction created:', safeTxHash);

    // Store batch and update tasks in a database transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create TaskBatch record
      const batch = await tx.taskBatch.create({
        data: {
          sessionId,
          safeTxHash,
          transactionData: JSON.stringify(transactionData),
          status: 'proposed'
        }
      });

      console.log('[TaskService] TaskBatch created:', batch.id);

      // Update all tasks to reference this batch and change status
      await tx.task.updateMany({
        where: {
          id: { in: taskIds }
        },
        data: {
          batchId: batch.id,
          status: 'batched'
        }
      });

      console.log('[TaskService] Tasks updated to batched status');

      return {
        batchId: batch.id,
        safeTxHash,
        transactionData,
        taskCount: tasks.length
      };
    });

    console.log('[TaskService] Batch complete:', result.batchId);
    return result;
  } catch (error) {
    console.error('[TaskService] Error batching tasks:', error);
    throw new Error(`Failed to batch tasks: ${error.message}`);
  }
}

/**
 * Propose a batch to the Safe Transaction Service
 * @param {string} batchId - TaskBatch ID
 * @param {string} senderAddress - Address of the signer
 * @param {string} senderSignature - Signature from the signer
 * @returns {Promise<Object>} Proposal result
 */
async function proposeBatch(batchId, senderAddress, senderSignature) {
  try {
    console.log('[TaskService] Proposing batch:', { batchId, senderAddress });

    // Validate batch exists
    const batch = await prisma.taskBatch.findUnique({
      where: { id: batchId },
      include: {
        session: true,
        tasks: true
      }
    });

    if (!batch) {
      throw new Error(`Batch not found: ${batchId}`);
    }

    // Validate batch status
    if (batch.status === 'executed') {
      throw new Error('Batch has already been executed');
    }

    // Update batch with sender details
    const updatedBatch = await prisma.$transaction(async (tx) => {
      // Update batch
      const updated = await tx.taskBatch.update({
        where: { id: batchId },
        data: {
          senderAddress,
          senderSignature,
          status: 'proposed'
        }
      });

      // Update all tasks in batch to "proposed" status
      await tx.task.updateMany({
        where: {
          batchId
        },
        data: {
          status: 'proposed'
        }
      });

      return updated;
    });

    console.log('[TaskService] Batch proposed:', {
      batchId: updatedBatch.id,
      safeTxHash: updatedBatch.safeTxHash,
      taskCount: batch.tasks.length
    });

    return {
      success: true,
      safeTxHash: updatedBatch.safeTxHash,
      batchId: updatedBatch.id,
      taskCount: batch.tasks.length
    };
  } catch (error) {
    console.error('[TaskService] Error proposing batch:', error);
    throw new Error(`Failed to propose batch: ${error.message}`);
  }
}

/**
 * Aggregate tasks by wallet (session)
 * Groups tasks and calculates totals per wallet
 * @param {Array} tasks - Array of tasks
 * @returns {Object} Aggregated data by wallet
 */
function aggregateTasksByWallet(tasks) {
  try {
    console.log('[TaskService] Aggregating tasks by wallet');

    const walletMap = new Map();

    tasks.forEach(task => {
      const walletKey = task.sessionId;

      if (!walletMap.has(walletKey)) {
        walletMap.set(walletKey, {
          sessionId: task.sessionId,
          session: task.session,
          tasks: [],
          totalAmount: 0,
          vendorCount: new Set()
        });
      }

      const wallet = walletMap.get(walletKey);
      wallet.tasks.push(task);

      // Add to total amount (assuming amounts are in string format)
      try {
        const amount = parseFloat(task.amount);
        if (!isNaN(amount)) {
          wallet.totalAmount += amount;
        }
      } catch (e) {
        console.warn('[TaskService] Could not parse amount for task:', task.id);
      }

      // Track unique vendors
      wallet.vendorCount.add(task.vendorAddress);
    });

    // Convert Map to array and format
    const aggregated = Array.from(walletMap.values()).map(wallet => ({
      sessionId: wallet.sessionId,
      session: wallet.session,
      tasks: wallet.tasks,
      totalAmount: wallet.totalAmount.toFixed(2),
      vendorCount: wallet.vendorCount.size
    }));

    console.log('[TaskService] Aggregated wallets:', aggregated.length);
    return aggregated;
  } catch (error) {
    console.error('[TaskService] Error aggregating tasks:', error);
    throw new Error(`Failed to aggregate tasks: ${error.message}`);
  }
}

/**
 * Get a single batch by ID
 * @param {string} batchId - TaskBatch ID
 * @returns {Promise<Object>} Batch data
 */
async function getBatch(batchId) {
  try {
    const batch = await prisma.taskBatch.findUnique({
      where: { id: batchId },
      include: {
        session: true,
        tasks: true
      }
    });

    if (!batch) {
      throw new Error(`Batch not found: ${batchId}`);
    }

    return batch;
  } catch (error) {
    console.error('[TaskService] Error getting batch:', error);
    throw new Error(`Failed to get batch: ${error.message}`);
  }
}

module.exports = {
  createTasks,
  getTasks,
  updateTask,
  batchTasks,
  proposeBatch,
  aggregateTasksByWallet,
  getBatch
};

