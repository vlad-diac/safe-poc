'use client';

import { useState } from 'react';
import { Upload, PenLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { type Task } from '@/lib/services/taskService';
import { AddInvoiceModal } from './AddInvoiceModal';

interface TaskRowProps {
  task: Task;
  checked: boolean;
  onCheck: (checked: boolean) => void;
  onRefresh: () => void;
}

export function TaskRow({ task, checked, onCheck, onRefresh }: TaskRowProps) {
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);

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

  const getVendorInitials = (name: string) => {
    const words = name.trim().split(/\s+/);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const getStatusBadge = () => {
    switch (task.status) {
      case 'needs_invoice':
        return (
          <Badge 
            variant="secondary" 
            className="h-fit px-2 py-0.5 rounded-lg text-xs font-semibold"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.8)', color: '#D97706' }}
          >
            No invoice
          </Badge>
        );
      case 'ready_to_post':
        return (
          <Badge 
            variant="secondary" 
            className="h-fit px-2 py-0.5 rounded-lg text-xs font-semibold"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.8)', color: '#57534E' }}
          >
            Ready to post
          </Badge>
        );
      case 'batched':
        return (
          <Badge 
            variant="secondary" 
            className="h-fit px-2 py-0.5 bg-white/80 text-xs font-semibold"
          >
            Batched
          </Badge>
        );
      case 'proposed':
        return (
          <Badge 
            variant="secondary" 
            className="h-fit px-2 py-0.5 bg-white/80 text-xs font-semibold"
          >
            Proposed
          </Badge>
        );
      default:
        return null;
    }
  };

  const getActionButton = () => {
    if (task.status === 'needs_invoice') {
      return (
        <div className="flex items-center justify-end px-2 py-1.5 w-60">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowInvoiceModal(true)}
            className="gap-2 h-9"
          >
            <Upload className="h-4 w-4" />
            <span className="text-sm">Add invoice</span>
          </Button>
        </div>
      );
    }

    if (task.status === 'ready_to_post') {
      return (
        <div className="flex items-center justify-end px-2 py-1.5 w-60">
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 h-9"
          >
            <PenLine className="h-4 w-4" />
            <span className="text-sm">Add payment link</span>
          </Button>
        </div>
      );
    }

    return <div className="w-60" />;
  };

  // Disabled state for checkbox when status is needs_invoice
  const isCheckboxDisabled = task.status === 'needs_invoice' || task.status === 'batched' || task.status === 'proposed';

  return (
    <>
      <div className="flex items-center px-2 py-2 bg-white hover:bg-[#FAFAF9] transition-colors rounded">
        {/* Checkbox */}
        <div className="flex items-center justify-center w-8 px-2">
          <Checkbox
            checked={checked}
            disabled={isCheckboxDisabled}
            onCheckedChange={onCheck}
            className="h-4 w-4 shadow-xs"
          />
        </div>

        {/* Vendor Info */}
        <div className="flex items-center px-2 flex-1 min-w-0">
          {/* Avatar */}
          <Avatar className="h-10 w-10 flex-shrink-0">
            <div className="w-full h-full bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center text-white text-sm font-semibold">
              {getVendorInitials(task.vendor.name)}
            </div>
          </Avatar>

          {/* Name and Address */}
          <div className="flex flex-col ml-2 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold text-[#292524]">
                {task.vendor.name}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1 px-2 py-0 bg-transparent rounded-lg">
                <span className="text-xs text-[#292524]">
                  {truncateAddress(task.vendor.address)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Amount */}
        <div className="flex items-center px-2">
          <div className="flex items-center gap-1 px-2 py-0.5 bg-transparent rounded-lg">
            <span className="text-sm text-[#292524]">
              {formatAmount(task.amount)} USDS
            </span>
          </div>
        </div>

        {/* Action Button */}
        {getActionButton()}

        {/* Status Badge */}
        <div className="flex items-center justify-end px-2 w-30">
          {getStatusBadge()}
        </div>
      </div>

      {/* Add Invoice Modal */}
      <AddInvoiceModal
        open={showInvoiceModal}
        onOpenChange={setShowInvoiceModal}
        task={task}
        onSuccess={() => {
          setShowInvoiceModal(false);
          onRefresh();
        }}
      />
    </>
  );
}

