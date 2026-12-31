'use client';

import * as TabsPrimitive from '@radix-ui/react-tabs';
import { motion } from 'framer-motion';
import * as React from 'react';
import { cn } from '@/utils/cn';

interface TabsMotionContextValue {
  activeValue?: string;
  layoutId: string;
}

const TabsMotionContext = React.createContext<TabsMotionContextValue | null>(
  null,
);

export type TabsProps = React.ComponentPropsWithoutRef<typeof TabsPrimitive.Root>;

export const Tabs = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Root>,
  TabsProps
>(({ value, defaultValue, onValueChange, ...props }, ref) => {
  const layoutId = React.useId();
  const [internalValue, setInternalValue] = React.useState<string | undefined>(
    value ?? defaultValue,
  );

  const activeValue = value !== undefined ? value : internalValue;

  const handleValueChange = React.useCallback(
    (next: string) => {
      if (value === undefined) {
        setInternalValue(next);
      }
      onValueChange?.(next);
    },
    [value, onValueChange],
  );

  return (
    <TabsMotionContext.Provider value={{ activeValue, layoutId }}>
      <TabsPrimitive.Root
        ref={ref}
        value={value}
        defaultValue={defaultValue}
        onValueChange={handleValueChange}
        {...props}
      />
    </TabsMotionContext.Provider>
  );
});
Tabs.displayName = TabsPrimitive.Root.displayName;

export const TabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'inline-flex items-center rounded-2xl sm:rounded-full border border-white/75 bg-white/55 p-1 backdrop-blur-md',
      className,
    )}
    {...props}
  />
));
TabsList.displayName = TabsPrimitive.List.displayName;

export interface TabsTriggerProps
  extends React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> {
  indicatorClassName?: string;
}

export const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  TabsTriggerProps
>(({ className, indicatorClassName, children, value, ...props }, ref) => {
  const ctx = React.useContext(TabsMotionContext);
  const isActive = ctx?.activeValue === value;

  return (
    <TabsPrimitive.Trigger
      ref={ref}
      value={value}
      className={cn(
        'relative inline-flex min-h-[38px] items-center justify-center whitespace-nowrap rounded-xl sm:rounded-full px-3 sm:px-4 py-2 text-xs font-bold text-slate-600 transition-colors duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F05A28] data-[state=active]:text-slate-950',
        !ctx && 'data-[state=active]:bg-white data-[state=active]:shadow-xs',
        className,
      )}
      {...props}
    >
      {ctx && isActive && (
        <motion.span
          layoutId={`tabs-pill-${ctx.layoutId}`}
          transition={{
            type: 'spring',
            stiffness: 520,
            damping: 36,
            mass: 0.65,
          }}
          className={cn(
            'absolute inset-0 rounded-xl sm:rounded-full bg-white shadow-xs',
            indicatorClassName,
          )}
        />
      )}
      <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
        {children}
      </span>
    </TabsPrimitive.Trigger>
  );
});
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

export const TabsContent = TabsPrimitive.Content;
