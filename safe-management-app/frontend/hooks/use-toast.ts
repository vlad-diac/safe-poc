import { useCallback } from 'react';
import { toast as sonnerToast } from 'sonner';

export interface ToastProps {
  title?: string;
  description?: string;
  variant?: 'default' | 'destructive';
  duration?: number;
}

export function useToast() {
  const toast = useCallback(({ title, description, variant = 'default', duration = 4000 }: ToastProps) => {
    const message = title || description || '';
    const desc = title && description ? description : undefined;

    if (variant === 'destructive') {
      sonnerToast.error(message, {
        description: desc,
        duration,
      });
    } else {
      sonnerToast.success(message, {
        description: desc,
        duration,
      });
    }
  }, []); // Empty dependency array means this function is created once and never changes

  return { toast };
}

