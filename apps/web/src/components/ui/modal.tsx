'use client';

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/utils/cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  maxWidthClass = 'max-w-lg',
  children,
}: ModalProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className={cn(maxWidthClass)}>
        {title ? (
          <DialogTitle>{title}</DialogTitle>
        ) : (
          <DialogTitle className="sr-only">Chi tiết</DialogTitle>
        )}
        {description && <DialogDescription>{description}</DialogDescription>}
        <div className="mt-4">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
