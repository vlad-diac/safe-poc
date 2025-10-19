'use client';

import { useState } from 'react';
import { ChevronDown, Download, PenLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { type Task } from '@/lib/services/taskService';
import { TaskRow } from './TaskRow';
import { useSafe } from '@/app/providers/SafeProvider';

interface TaskWalletCardProps {
  sessionId: string;
  tasks: Task[];
  selectedTaskIds: Set<string>;
  onTaskSelect: (taskId: string, selected: boolean) => void;
  onBatchAction: (taskIds: string[]) => void;
  onRefresh: () => void;
}

export function TaskWalletCard({
  sessionId,
  tasks,
  selectedTaskIds,
  onTaskSelect,
  onBatchAction,
  onRefresh,
}: TaskWalletCardProps) {
  const { session } = useSafe();
  const [isExpanded, setIsExpanded] = useState(true);

  // Calculate metrics
  const totalUSDSAmount = tasks.reduce((sum, task) => {
    return sum + parseFloat(task.amount || '0');
  }, 0);

  const vendorCount = new Set(tasks.map(t => t.vendor.address)).size;

  // Get tasks that can be selected (ready_to_post status)
  const readyTasks = tasks.filter(t => t.status === 'ready_to_post');
  const selectedReadyTasks = readyTasks.filter(t => selectedTaskIds.has(t.id));
  
  // Master checkbox states
  const allReadySelected = readyTasks.length > 0 && selectedReadyTasks.length === readyTasks.length;
  const someReadySelected = selectedReadyTasks.length > 0 && selectedReadyTasks.length < readyTasks.length;
  const canSelectAny = readyTasks.length > 0;

  const handleMasterCheckboxChange = (checked: boolean) => {
    readyTasks.forEach(task => {
      onTaskSelect(task.id, checked);
    });
  };

  const truncateAddress = (address: string) => {
    if (!address) return '';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const formatAmount = (amount: string | number) => {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  return (
    <div className="flex flex-col gap-4 p-4 bg-gradient-to-l from-[#FAFAF9] via-white/10 to-white/20 bg-white border border-black/5 rounded-2xl h-[512px]">
      {/* Card Header */}
      <div className="flex items-center px-2">
        {/* Master Checkbox */}
        <div className="flex items-center justify-center w-8 h-8 p-4">
          <Checkbox
            checked={allReadySelected}
            indeterminate={someReadySelected}
            disabled={!canSelectAny}
            onCheckedChange={handleMasterCheckboxChange}
            className="h-4 w-4 shadow-xs"
          />
        </div>

        {/* Wallet Info */}
        <div className="flex items-center w-[348px]">
          {/* Avatar with Badge */}
          <div className="relative w-12 h-12">
            <Avatar className="w-12 h-12">
              <div className="w-full h-full bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center text-white text-lg font-semibold">
                {session?.name?.charAt(0) || 'S'}
              </div>
            </Avatar>
            {/* ETH Badge */}
            <div className="absolute bottom-0 right-0 flex items-center gap-1 px-0.5 py-0.5 bg-white rounded-lg">
              <div className="flex items-center justify-center w-3 h-3">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M6 0L5.875 0.425V8.2L6 8.325L9.5 6.125L6 0Z" fill="#78716C"/>
                  <path d="M6 0L2.5 6.125L6 8.325V4.475V0Z" fill="#78716C"/>
                  <path d="M6 9.05L5.9375 9.125V11.7L6 11.875L9.5 6.85L6 9.05Z" fill="#78716C"/>
                  <path d="M6 11.875V9.05L2.5 6.85L6 11.875Z" fill="#78716C"/>
                </svg>
              </div>
            </div>
          </div>

          {/* Title and Address */}
          <div className="flex flex-col px-2 py-0.5">
            <span className="text-xl font-semibold text-[#292524]">
              {session?.name || 'Wallet'}
            </span>
            <div className="flex items-center gap-1">
              <Badge variant="ghost" className="h-5 px-0 gap-1 text-xs">
                {truncateAddress(session?.safeAddress || '')}
              </Badge>
            </div>
          </div>
        </div>

        {/* Metrics */}
        <div className="flex items-center ml-auto">
          <div className="flex flex-col items-center justify-center px-2 h-12">
            <span className="text-xl font-semibold text-[#292524]">
              {formatAmount(totalUSDSAmount)}
            </span>
            <div className="flex items-center justify-center gap-2">
              <span className="text-xs text-[#78716C]">TOTAL USDS</span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center px-2 h-12">
            <span className="text-xl font-semibold text-[#292524]">{vendorCount}</span>
            <div className="flex items-center justify-center gap-2">
              <span className="text-xs text-[#78716C]">Vendors</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 px-24 py-1.5">
          <Button
            variant="ghost"
            size="icon"
            disabled
            className="h-9 w-9 opacity-50"
          >
            <Avatar className="h-4 w-4">
              <div className="w-full h-full bg-gray-300" />
            </Avatar>
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
          >
            <Download className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
          >
            <PenLine className="h-4 w-4" />
          </Button>
        </div>

        {/* Collapse Button */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsExpanded(!isExpanded)}
          className="h-9 w-9"
        >
          <ChevronDown
            className={cn(
              "h-4 w-4 transition-transform",
              !isExpanded && "rotate-180"
            )}
          />
        </Button>
      </div>

      {/* Task List */}
      {isExpanded && (
        <div className="flex-1 flex flex-col gap-1 overflow-y-auto">
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              checked={selectedTaskIds.has(task.id)}
              onCheck={(checked) => onTaskSelect(task.id, checked)}
              onRefresh={onRefresh}
            />
          ))}
        </div>
      )}
    </div>
  );
}

