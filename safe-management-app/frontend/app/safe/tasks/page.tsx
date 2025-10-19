'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Calendar, CirclePlus, CircleCheckBig, RefreshCw, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSafe } from '@/app/providers/SafeProvider';
import { getTasks, batchAndProposeTasks, type Task } from '@/lib/services/taskService';
import { toast } from 'sonner';
import { TaskWalletCard, MonthPicker } from './components';
import { PaymentTaskModal } from '@/components/PaymentTaskModal';

export default function TasksPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session } = useSafe();
  
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    // Get month from URL or default to current month
    const urlMonth = searchParams.get('month');
    if (urlMonth) return urlMonth;
    
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  // Fetch tasks when session or month changes
  useEffect(() => {
    if (!session?.id) return;
    
    fetchTasks();
  }, [session?.id, selectedMonth]);

  const fetchTasks = async () => {
    if (!session?.id) {
      toast.error('No active session');
      return;
    }

    try {
      setLoading(true);
      console.log('[TasksPage] Fetching tasks for month:', selectedMonth);
      
      const fetchedTasks = await getTasks(session.id, { month: selectedMonth });
      console.log('[TasksPage] Fetched tasks:', fetchedTasks?.length || 0);
      
      // Ensure we always set an array, even if the response is null/undefined
      setTasks(Array.isArray(fetchedTasks) ? fetchedTasks : []);
    } catch (error) {
      console.error('[TasksPage] Error fetching tasks:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to fetch tasks');
      setTasks([]); // Set empty array on error
    } finally {
      setLoading(false);
    }
  };

  const handleMonthChange = (month: string) => {
    setSelectedMonth(month);
    router.push(`/safe/tasks?month=${month}`);
  };

  const handleTaskSelect = (taskId: string, selected: boolean) => {
    const newSelection = new Set(selectedTaskIds);
    if (selected) {
      newSelection.add(taskId);
    } else {
      newSelection.delete(taskId);
    }
    setSelectedTaskIds(newSelection);
  };

  const handleBatchAction = async (taskIds: string[]) => {
    if (!session?.id || !window.ethereum) {
      toast.error('No wallet connected');
      return;
    }

    if (taskIds.length === 0) {
      toast.error('No tasks selected');
      return;
    }

    try {
      console.log('[TasksPage] Starting batch and propose flow...', { taskIds });
      
      // Get connected wallet address
      const accounts = await window.ethereum.request({ 
        method: 'eth_requestAccounts' 
      }) as string[];
      
      if (!accounts || accounts.length === 0) {
        toast.error('No wallet connected');
        return;
      }

      const senderAddress = accounts[0];
      console.log('[TasksPage] Sender address:', senderAddress);

      toast.loading('Creating batch transaction...', { id: 'batch-propose' });

      // Execute batch and propose flow
      await batchAndProposeTasks(session.id, senderAddress, taskIds);

      toast.success('Batch proposed to Safe!', { id: 'batch-propose' });
      
      // Clear selection and refresh
      setSelectedTaskIds(new Set());
      await fetchTasks();
      
    } catch (error) {
      console.error('[TasksPage] Batch proposal error:', error);
      toast.error(
        error instanceof Error ? error.message : 'Failed to propose batch',
        { id: 'batch-propose' }
      );
    }
  };

  const groupTasksBySession = (tasks: Task[]) => {
    // Safety check: ensure tasks is an array
    if (!Array.isArray(tasks)) {
      console.warn('[TasksPage] groupTasksBySession received non-array:', tasks);
      return [];
    }

    const grouped = new Map<string, Task[]>();
    
    tasks.forEach(task => {
      const existing = grouped.get(task.sessionId) || [];
      grouped.set(task.sessionId, [...existing, task]);
    });
    
    return Array.from(grouped.entries()).map(([sessionId, tasks]) => ({
      sessionId,
      tasks,
    }));
  };

  const walletGroups = groupTasksBySession(tasks);

  return (
    <div className="flex flex-col h-full">
      {/* Breadcrumb */}
      <div className="flex items-center justify-center px-16 py-9 pb-6">
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-normal text-[#292524]">Tasks</span>
        </div>
      </div>

      {/* Page Header */}
      <div className="flex items-center justify-between px-6 pb-8">
        <div className="flex items-center gap-4">
          {/* Date Picker */}
          <MonthPicker
            selectedMonth={selectedMonth}
            onMonthChange={handleMonthChange}
          />
        </div>

        {/* New Payment Task Button */}
        <Button
          onClick={() => setIsModalOpen(true)}
          className="h-9 gap-2 px-4 py-2 bg-gradient-to-r from-[#EA580C] via-[#C2410C] to-[#0C0A09] text-white shadow-xs rounded-lg border border-white/20"
        >
          <CirclePlus className="h-4 w-4" />
          <span className="text-sm font-medium">New payment task</span>
        </Button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 pb-6 flex flex-col gap-4">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#292524]" />
          </div>
        ) : tasks.length === 0 ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-4 rounded-[10px]">
            <div className="flex items-center justify-center w-12 h-12 bg-white rounded-lg shadow-xs">
              <CircleCheckBig className="h-6 w-6 text-[#65A30D]" />
            </div>
            <div className="flex flex-col items-center gap-2">
              <h3 className="text-xl font-semibold text-[#292524]">All done</h3>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={fetchTasks}
                className="gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                <span className="text-sm font-medium">Refresh page</span>
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Wallet Groups */}
            {walletGroups.map((group) => (
              <TaskWalletCard
                key={group.sessionId}
                sessionId={group.sessionId}
                tasks={group.tasks}
                selectedTaskIds={selectedTaskIds}
                onTaskSelect={handleTaskSelect}
                onBatchAction={handleBatchAction}
                onRefresh={fetchTasks}
              />
            ))}

            {/* End of List */}
            <div className="flex flex-col items-center gap-2.5 px-6 py-4 pb-20">
              <div className="flex flex-col items-center gap-2">
                <h3 className="text-base font-semibold text-[#78716C]">That's it for this list</h3>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="gap-2"
                >
                  <ArrowUp className="h-4 w-4 text-[#78716C]" />
                  <span className="text-sm font-medium text-[#78716C]">Go back up</span>
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Payment Task Modal */}
      <PaymentTaskModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        onSuccess={fetchTasks}
      />
    </div>
  );
}

