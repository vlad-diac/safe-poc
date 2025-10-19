'use client';

import { useState } from 'react';
import { Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface MonthPickerProps {
  selectedMonth: string; // YYYY-MM format
  onMonthChange: (month: string) => void;
}

export function MonthPicker({ selectedMonth, onMonthChange }: MonthPickerProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Format month for display (e.g., "Oct 2025")
  const formatMonthDisplay = (monthStr: string) => {
    const [year, month] = monthStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  // Generate list of months (6 months before and after current month)
  const generateMonthOptions = () => {
    const options: { value: string; label: string }[] = [];
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-indexed

    // Generate 6 months before to 6 months after
    for (let offset = -6; offset <= 6; offset++) {
      const date = new Date(currentYear, currentMonth + offset, 1);
      const year = date.getFullYear();
      const month = date.getMonth() + 1; // 1-indexed
      const monthStr = `${year}-${String(month).padStart(2, '0')}`;
      const label = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      
      options.push({ value: monthStr, label });
    }

    return options;
  };

  const monthOptions = generateMonthOptions();

  return (
    <div className="flex flex-col gap-0">
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="flex items-center gap-2 px-1 py-2 bg-white rounded-lg shadow-xs h-9 w-40 hover:bg-gray-50"
          >
            <span className="text-2xl font-semibold text-[#292524]">
              {formatMonthDisplay(selectedMonth)}
            </span>
            <Calendar className="h-4 w-4 ml-auto" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {monthOptions.map((option) => (
            <DropdownMenuItem
              key={option.value}
              onClick={() => {
                onMonthChange(option.value);
                setIsOpen(false);
              }}
              className={
                option.value === selectedMonth
                  ? 'bg-[#FAFAF9] font-medium'
                  : ''
              }
            >
              {option.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="flex items-center justify-center px-1 py-0 h-fit">
        <span className="text-sm text-[#78716C]">This month's overview</span>
      </div>
    </div>
  );
}

