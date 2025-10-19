const express = require('express');
const router = express.Router();
const taskService = require('../services/taskService');
const apiKitService = require('../services/apiKitService');

/**
 * Task Routes - API endpoints for managing payment tasks
 */

/**
 * POST /api/tasks/create
 * Create multiple tasks
 */
router.post('/create', async (req, res) => {
  try {
    const { sessionId, month, tasks } = req.body;

    console.log('[Tasks API] POST /create', {
      sessionId,
      month,
      taskCount: tasks?.length
    });

    // Validate required fields
    if (!sessionId) {
      return res.status(400).json({
        success: false,
        error: 'sessionId is required'
      });
    }

    if (!tasks || !Array.isArray(tasks) || tasks.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'tasks array is required and must not be empty'
      });
    }

    // Validate each task has required fields
    for (const task of tasks) {
      if (!task.vendorAddress) {
        return res.status(400).json({
          success: false,
          error: 'vendorAddress is required for each task'
        });
      }
      if (!task.amount) {
        return res.status(400).json({
          success: false,
          error: 'amount is required for each task'
        });
      }
    }

    // Use provided month or default to current month
    const taskMonth = month ? new Date(month) : new Date();

    // Create tasks
    const createdTasks = await taskService.createTasks(sessionId, taskMonth, tasks);

    // Broadcast TASK_CREATED event for each task via SSE
    if (global.sseClients && createdTasks.length > 0) {
      createdTasks.forEach(task => {
        const event = {
          type: 'TASK_CREATED',
          taskId: task.id,
          sessionId: task.sessionId,
          creatorWallet: task.session?.safeAddress || 'Unknown',
          vendorAddress: task.vendor?.address,
          vendorName: task.vendor?.name,
          amount: task.amount,
          token: task.token,
          description: task.description,
          month: task.month,
          status: task.status,
          timestamp: new Date().toISOString(),
        };

        // Broadcast to all clients of this session
        global.sseClients.forEach(client => {
          if (client.sessionId === sessionId) {
            try {
              client.res.write(`data: ${JSON.stringify(event)}\n\n`);
            } catch (error) {
              console.error('Failed to send SSE event:', error);
            }
          }
        });

        console.log(`📢 Task created event broadcasted for task ${task.id}`);
      });
    }

    res.status(201).json({
      success: true,
      tasks: createdTasks,
      count: createdTasks.length
    });
  } catch (error) {
    console.error('[Tasks API] Error creating tasks:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/tasks/:sessionId
 * Get tasks for a session with optional filtering
 */
router.get('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { month, status, limit, offset } = req.query;

    console.log('[Tasks API] GET /:sessionId', {
      sessionId,
      filters: { month, status, limit, offset }
    });

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        error: 'sessionId is required'
      });
    }

    // Build filters
    const filters = {};
    if (month) filters.month = month;
    if (status) filters.status = status;
    if (limit) filters.limit = limit;
    if (offset) filters.offset = offset;

    // Get tasks
    const tasks = await taskService.getTasks(sessionId, filters);

    // Aggregate by wallet
    const aggregated = taskService.aggregateTasksByWallet(tasks);

    res.status(200).json({
      success: true,
      tasks,
      aggregated,
      count: tasks.length
    });
  } catch (error) {
    console.error('[Tasks API] Error getting tasks:', error);
    
    if (error.message.includes('not found')) {
      return res.status(404).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * PATCH /api/tasks/:taskId
 * Update a task
 */
router.patch('/:taskId', async (req, res) => {
  try {
    const { taskId } = req.params;
    const updates = req.body;

    console.log('[Tasks API] PATCH /:taskId', {
      taskId,
      updates
    });

    if (!taskId) {
      return res.status(400).json({
        success: false,
        error: 'taskId is required'
      });
    }

    // Only allow certain fields to be updated
    const allowedFields = ['hasInvoice', 'invoiceUrl', 'status', 'description', 'vendorName'];
    const updateData = {};
    
    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        updateData[field] = updates[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No valid fields to update'
      });
    }

    // Update task
    const updatedTask = await taskService.updateTask(taskId, updateData);

    res.status(200).json({
      success: true,
      task: updatedTask
    });
  } catch (error) {
    console.error('[Tasks API] Error updating task:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({
        success: false,
        error: error.message
      });
    }

    if (error.message.includes('Cannot change status')) {
      return res.status(400).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/tasks/batch
 * Batch multiple tasks into a Safe transaction
 */
router.post('/batch', async (req, res) => {
  try {
    const { sessionId, taskIds } = req.body;

    console.log('[Tasks API] POST /batch', {
      sessionId,
      taskIds
    });

    // Validate required fields
    if (!sessionId) {
      return res.status(400).json({
        success: false,
        error: 'sessionId is required'
      });
    }

    if (!taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'taskIds array is required and must not be empty'
      });
    }

    // Batch tasks
    const result = await taskService.batchTasks(sessionId, taskIds);

    res.status(201).json({
      success: true,
      batchId: result.batchId,
      safeTxHash: result.safeTxHash,
      transactionData: result.transactionData,
      taskCount: result.taskCount
    });
  } catch (error) {
    console.error('[Tasks API] Error batching tasks:', error);

    if (error.message.includes('not found') || 
        error.message.includes('not ready to post') || 
        error.message.includes('already in a batch')) {
      return res.status(400).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/tasks/propose-batch
 * Propose a batch to the Safe Transaction Service
 */
router.post('/propose-batch', async (req, res) => {
  try {
    const { batchId, senderAddress, senderSignature } = req.body;

    console.log('[Tasks API] POST /propose-batch', {
      batchId,
      senderAddress
    });

    // Validate required fields
    if (!batchId) {
      return res.status(400).json({
        success: false,
        error: 'batchId is required'
      });
    }

    if (!senderAddress) {
      return res.status(400).json({
        success: false,
        error: 'senderAddress is required'
      });
    }

    if (!senderSignature) {
      return res.status(400).json({
        success: false,
        error: 'senderSignature is required'
      });
    }

    // Get batch details
    const batch = await taskService.getBatch(batchId);

    // Propose to Safe Transaction Service using ApiKit
    const transactionData = JSON.parse(batch.transactionData);
    
    await apiKitService.proposeTransaction(batch.session, {
      safeTxHash: batch.safeTxHash,
      safeTransactionData: transactionData,
      senderAddress,
      senderSignature
    });

    // Update batch with sender details
    const result = await taskService.proposeBatch(batchId, senderAddress, senderSignature);

    res.status(200).json({
      success: true,
      safeTxHash: result.safeTxHash,
      batchId: result.batchId,
      taskCount: result.taskCount,
      message: 'Batch proposed to Safe Transaction Service'
    });
  } catch (error) {
    console.error('[Tasks API] Error proposing batch:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({
        success: false,
        error: error.message
      });
    }

    if (error.message.includes('already been executed')) {
      return res.status(400).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/tasks/batch/:batchId
 * Get batch details
 */
router.get('/batch/:batchId', async (req, res) => {
  try {
    const { batchId } = req.params;

    console.log('[Tasks API] GET /batch/:batchId', { batchId });

    if (!batchId) {
      return res.status(400).json({
        success: false,
        error: 'batchId is required'
      });
    }

    const batch = await taskService.getBatch(batchId);

    res.status(200).json({
      success: true,
      batch
    });
  } catch (error) {
    console.error('[Tasks API] Error getting batch:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;

