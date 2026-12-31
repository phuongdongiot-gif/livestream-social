'use client';

import { AnimatePresence, motion } from 'framer-motion';
import React from 'react';

export function RouteProgressBar({
  active,
  variant = 'contestant',
}: {
  active: boolean;
  variant?: 'contestant' | 'admin';
}) {
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden bg-transparent"
        >
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{
              repeat: Infinity,
              duration: 0.9,
              ease: 'easeInOut',
            }}
            className={
              variant === 'admin'
                ? 'h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-[#111318] to-[#9DA2FF]'
                : 'h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-[#FFA928] to-[#4E1313]'
            }
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
