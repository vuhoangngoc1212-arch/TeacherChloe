/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { ThemeAccent, getThemeClasses } from './themeHelper';

interface CardProps {
  id?: string;
  theme?: ThemeAccent;
  className?: string;
  onClick?: () => void;
  hoverable?: boolean;
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  id,
  theme = 'neutral',
  className = '',
  onClick,
  hoverable = false,
  children
}) => {
  const c = getThemeClasses(theme as ThemeAccent);
  
  // High-contrast milk/dark glassmorphism containers
  const baseClasses = `
    relative rounded-2xl border ${c.border}
    bg-white/80 dark:bg-zinc-950/60 backdrop-blur-md
    shadow-sm transition-all duration-300
    overflow-hidden p-6
  `;
  
  const cursorClass = hoverable || onClick ? 'cursor-pointer hover:shadow-md hover:border-zinc-300 dark:hover:border-zinc-700' : '';
  
  return (
    <motion.div
      id={id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      whileHover={hoverable || onClick ? { scale: 1.01, y: -2 } : undefined}
      whileTap={onClick ? { scale: 0.99 } : undefined}
      onClick={onClick}
      className={`${baseClasses} ${cursorClass} ${className}`}
    >
      {/* Dynamic light subtle ambient indicator inside the corner */}
      {theme !== 'neutral' && (
        <span className={`absolute top-0 right-0 h-1.5 w-12 rounded-bl-lg ${c.bg}`} />
      )}
      {children}
    </motion.div>
  );
};
