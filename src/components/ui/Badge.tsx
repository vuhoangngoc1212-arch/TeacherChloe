/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { ThemeAccent, getThemeClasses } from './themeHelper';

interface BadgeProps {
  id?: string;
  theme?: ThemeAccent;
  className?: string;
  children: React.ReactNode;
}

export const Badge: React.FC<BadgeProps> = ({
  id,
  theme = 'neutral',
  className = '',
  children
}) => {
  const c = getThemeClasses(theme as ThemeAccent);
  
  // Pastel delicate background badges matching cozy glassmorphism
  const styleClasses = theme === 'neutral'
    ? 'bg-zinc-100 text-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 border border-zinc-200/50 dark:border-zinc-800/40'
    : `${c.bgPastel} ${c.text} border ${c.border}`;

  return (
    <motion.span
      id={id}
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.3 }}
      className={`
        inline-flex items-center justify-center
        px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide
        shadow-2xs select-none ${styleClasses} ${className}
      `}
    >
      {children}
    </motion.span>
  );
};
