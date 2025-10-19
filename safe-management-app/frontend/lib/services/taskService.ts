/**
 * Task Service
 * 
 * Handles task-based payment workflow:
 * 1. Create tasks (needs_invoice)
 * 2. Add invoices (ready_to_post)
 * 3. Batch tasks
 * 4. Propose batch to Safe
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export interface Vendor {
  id: string;
  sessionId: string;
  name: string;
  address: string;
  description?: string;
  category?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Task {
  id: string;
  sessionId: string;
  vendorId: string;
  vendor: Vendor; // Populated vendor object
  amount: string;
  token: string;
  description?: string;
  status: 'needs_invoice' | 'ready_to_post' | 'batched' | 'proposed';
  hasInvoice: boolean;
  invoiceUrl?: string;
  month: Date;
  createdAt: Date;
  batchId?: string;
}

export interface TaskBatch {
  id: string;
  sessionId: string;
  tasks: Task[];
  safeTxHash: string;
  transactionData: string;
  status: 'proposed' | 'executed';
  proposedAt: Date;
  executedAt?: Date;
  senderAddress?: string;
  senderSignature?: string;
}

export interface CreateTaskInput {
  vendorName: string;
  vendorAddress: string;
  amount: string;
  token?: string;
  description?: string;
  hasInvoice?: boolean;
  invoiceUrl?: string;
}

export interface UpdateTaskInput {
  hasInvoice?: boolean;
  invoiceUrl?: string;
  status?: Task['status'];
}

export interface GetTasksParams {
  month?: string; // YYYY-MM format
  status?: Task['status'];
  limit?: number;
  offset?: number;
}

/**
 * Create new payment tasks
 */
export async function createTasks(
  sessionId: string,
  month: string, // YYYY-MM format
  tasks: CreateTaskInput[]
): Promise<Task[]> {
  console.log('[TaskService] Creating tasks...', { sessionId, month, count: tasks.length });

  const response = await fetch(`${API_URL}/api/tasks/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ sessionId, month, tasks })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || error.message || 'Failed to create tasks');
  }

  const data = await response.json();
  const createdTasks = data.tasks || [];
  console.log('[TaskService] Tasks created:', createdTasks.length);
  
  return createdTasks;
}

/**
 * Get tasks for a session with optional filters
 */
export async function getTasks(
  sessionId: string,
  params?: GetTasksParams
): Promise<Task[]> {
  console.log('[TaskService] Fetching tasks...', { sessionId, params });

  const queryParams = new URLSearchParams();
  if (params?.month) queryParams.append('month', params.month);
  if (params?.status) queryParams.append('status', params.status);
  if (params?.limit) queryParams.append('limit', params.limit.toString());
  if (params?.offset) queryParams.append('offset', params.offset.toString());

  const url = `${API_URL}/api/tasks/${sessionId}${queryParams.toString() ? '?' + queryParams.toString() : ''}`;
  
  const response = await fetch(url, {
    credentials: 'include'
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to fetch tasks' }));
    throw new Error(error.message || error.error || 'Failed to fetch tasks');
  }

  const data = await response.json();
  
  // Backend returns { success, tasks, aggregated, count }
  // Extract the tasks array from the response
  const tasks = data.tasks || [];
  console.log('[TaskService] Tasks retrieved:', tasks.length);
  
  return tasks;
}

/**
 * Update a task (e.g., add invoice, change status)
 */
export async function updateTask(
  taskId: string,
  updates: UpdateTaskInput
): Promise<Task> {
  console.log('[TaskService] Updating task...', { taskId, updates });

  const response = await fetch(`${API_URL}/api/tasks/${taskId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(updates)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || error.message || 'Failed to update task');
  }

  const data = await response.json();
  const updatedTask = data.task || data;
  console.log('[TaskService] Task updated:', updatedTask);
  
  return updatedTask;
}

/**
 * Batch multiple tasks into a Safe transaction
 */
export async function batchTasks(
  sessionId: string,
  taskIds: string[]
): Promise<TaskBatch> {
  console.log('[TaskService] Batching tasks...', { sessionId, taskIds });

  const response = await fetch(`${API_URL}/api/tasks/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ sessionId, taskIds })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || error.message || 'Failed to batch tasks');
  }

  const data = await response.json();
  const batch = data.batch || data;
  console.log('[TaskService] Tasks batched:', batch);
  
  return batch;
}

/**
 * Propose a batch to Safe Transaction Service
 */
export async function proposeBatch(
  batchId: string,
  senderAddress: string,
  senderSignature: string
): Promise<void> {
  console.log('[TaskService] Proposing batch...', { batchId, senderAddress });

  const response = await fetch(`${API_URL}/api/tasks/propose-batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ batchId, senderAddress, senderSignature })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || error.message || 'Failed to propose batch');
  }

  const data = await response.json();
  console.log('[TaskService] Batch proposed successfully:', data);
}

/**
 * Complete flow: Batch tasks → Sign → Propose
 */
export async function batchAndProposeTasks(
  sessionId: string,
  senderAddress: string,
  taskIds: string[]
): Promise<void> {
  console.log('[TaskService] Starting batch and propose flow...');

  // Step 1: Batch tasks
  console.log('1️⃣ Batching tasks...');
  const batch = await batchTasks(sessionId, taskIds);

  // Step 2: Sign safeTxHash with wallet
  console.log('2️⃣ Signing transaction hash...');
  if (!window.ethereum) {
    throw new Error('No wallet provider found');
  }

  const signature = await window.ethereum.request({
    method: 'personal_sign',
    params: [batch.safeTxHash, senderAddress]
  }) as string;

  // Adjust signature for Safe (same as in batch transaction flow)
  const adjustedSignature = adjustPersonalSignatureForSafe(signature);

  // Step 3: Propose batch
  console.log('3️⃣ Proposing batch to Safe...');
  await proposeBatch(batch.id, senderAddress, adjustedSignature);

  console.log('✅ Batch and propose flow complete!');
}

/**
 * Adjust personal_sign signature for Safe Transaction Service
 * Safe needs v value adjusted to indicate eth_signed_message format
 */
function adjustPersonalSignatureForSafe(signature: string): string {
  const r = signature.slice(0, 66); // 0x + 64 chars
  const s = '0x' + signature.slice(66, 130); // 64 chars
  let v = parseInt(signature.slice(130, 132), 16); // last 2 chars

  // Adjust v value for personal_sign
  if (v < 27) {
    v += 27;
  }
  v += 4; // Add 4 to indicate personal_sign / eth_signed_message format

  const adjustedV = v.toString(16).padStart(2, '0');
  return r + s.slice(2) + adjustedV;
}

