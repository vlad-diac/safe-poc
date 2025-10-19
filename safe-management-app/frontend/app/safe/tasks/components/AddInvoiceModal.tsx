'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { updateTask, type Task } from '@/lib/services/taskService';

interface AddInvoiceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task;
  onSuccess?: () => void;
}

export function AddInvoiceModal({ open, onOpenChange, task, onSuccess }: AddInvoiceModalProps) {
  const [invoiceUrl, setInvoiceUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!invoiceUrl.trim()) {
      toast.error('Please enter an invoice URL');
      return;
    }

    // Validate URL format
    try {
      new URL(invoiceUrl);
    } catch {
      toast.error('Please enter a valid URL');
      return;
    }

    try {
      setIsSubmitting(true);
      console.log('[AddInvoiceModal] Updating task with invoice:', task.id);

      await updateTask(task.id, {
        hasInvoice: true,
        invoiceUrl: invoiceUrl.trim(),
        // Backend will auto-update status to ready_to_post
      });

      toast.success('Invoice added successfully');
      setInvoiceUrl('');
      onSuccess?.();
    } catch (error) {
      console.error('[AddInvoiceModal] Error updating task:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to add invoice');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setInvoiceUrl('');
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Add Invoice</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="invoiceUrl">
                Invoice URL <span className="text-red-500">*</span>
              </Label>
              <Input
                id="invoiceUrl"
                type="url"
                placeholder="https://example.com/invoice.pdf"
                value={invoiceUrl}
                onChange={(e) => setInvoiceUrl(e.target.value)}
                required
                disabled={isSubmitting}
              />
              <p className="text-sm text-muted-foreground">
                Enter the URL where the invoice is hosted
              </p>
            </div>

            <div className="bg-muted p-3 rounded-lg">
              <p className="text-sm font-medium">Task Details:</p>
              <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                <p>Vendor: {task.vendor.name}</p>
                <p>Amount: {task.amount} {task.token}</p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Adding...' : 'Add Invoice'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

