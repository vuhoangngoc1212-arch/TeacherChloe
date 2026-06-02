/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { ThemeAccent, getThemeClasses } from './themeHelper';

interface ButtonProps {
  id?: string;
  theme?: ThemeAccent;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  id,
  theme = 'neutral',
  variant = 'primary',
  className = '',
  onClick,
  disabled = false,
  type = 'button',
  children
}) => {
  const c = getThemeClasses(theme as ThemeAccent);

  // Black / White / Milk theme style mappings
  let styleClasses = '';
  
  if (variant === 'primary') {
    if (theme === 'neutral') {
      styleClasses = 'bg-zinc-900 text-white hover:bg-zinc-800 border border-zinc-900 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100 dark:border-white shadow-sm';
    } else {
      styleClasses = `${c.bg} text-white hover:brightness-105 border border-transparent shadow-sm shadow-zinc-100 dark:shadow-none`;
    }
  } else if (variant === 'secondary') {
    styleClasses = `bg-zinc-100 text-zinc-950 hover:bg-zinc-200/80 border border-transparent dark:bg-zinc-900 dark:text-zinc-50 dark:hover:bg-zinc-850`;
  } else if (variant === 'outline') {
    if (theme === 'neutral') {
      styleClasses = 'bg-transparent text-zinc-800 dark:text-zinc-200 border border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900';
    } else {
      styleClasses = `bg-transparent ${c.text} border ${c.border} hover:${c.bgPastel}`;
    }
  } else if (variant === 'ghost') {
    styleClasses = 'bg-transparent text-zinc-750 dark:text-zinc-350 hover:bg-zinc-50 dark:hover:bg-zinc-900 border border-transparent';
  }

  const baseClasses = `
    inline-flex items-center justify-center gap-2
    px-4 py-2.5 rounded-xl font-medium text-sm
    focus:outline-none focus:ring-2 ${c.ring} focus:ring-offset-2
    transition-all duration-200 min-h-[44px] select-none
  `;

  return (
    <motion.button
      id={id}
      type={type}
      disabled={disabled}
      onClick={onClick}
      whileHover={!disabled ? { scale: 1.02 } : undefined}
      whileTap={!disabled ? { scale: 0.98 } : undefined}
      className={`${baseClasses} ${styleClasses} ${disabled ? 'opacity-45 cursor-not-allowed transform-none' : 'cursor-pointer'} ${className}`}
    >
      {children}
    </motion.button>
  );
};
