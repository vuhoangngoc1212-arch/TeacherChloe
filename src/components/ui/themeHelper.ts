/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ThemeAccent = 'pink' | 'blue' | 'green' | 'yellow' | 'neutral';

export interface ThemeClasses {
  text: string;
  bg: string;
  bgPastel: string;
  border: string;
  borderFocus: string;
  ring: string;
  progressBg: string;
}

export function getThemeClasses(accent?: ThemeAccent): ThemeClasses {
  const active = accent || 'neutral';
  
  switch (active) {
    case 'pink':
      return {
        text: 'text-pink-600 dark:text-pink-400',
        bg: 'bg-pink-500',
        bgPastel: 'bg-pink-50 dark:bg-pink-950/30',
        border: 'border-pink-250 dark:border-pink-900',
        borderFocus: 'focus:border-pink-450 dark:focus:border-pink-500',
        ring: 'ring-pink-300 dark:ring-pink-800',
        progressBg: 'text-pink-500'
      };
    case 'blue':
      return {
        text: 'text-sky-600 dark:text-sky-450',
        bg: 'bg-sky-500',
        bgPastel: 'bg-sky-50 dark:bg-sky-950/30',
        border: 'border-sky-250 dark:border-sky-900',
        borderFocus: 'focus:border-sky-450 dark:focus:border-sky-500',
        ring: 'ring-sky-300 dark:ring-sky-800',
        progressBg: 'text-sky-500'
      };
    case 'green':
      return {
        text: 'text-emerald-600 dark:text-emerald-400',
        bg: 'bg-emerald-500',
        bgPastel: 'bg-emerald-50 dark:bg-emerald-950/30',
        border: 'border-emerald-250 dark:border-emerald-900',
        borderFocus: 'focus:border-emerald-450 dark:focus:border-emerald-500',
        ring: 'ring-emerald-300 dark:ring-emerald-800',
        progressBg: 'text-emerald-500'
      };
    case 'yellow':
      return {
        text: 'text-amber-600 dark:text-amber-400',
        bg: 'bg-amber-500',
        bgPastel: 'bg-amber-50 dark:bg-amber-950/30',
        border: 'border-amber-250 dark:border-amber-900',
        borderFocus: 'focus:border-amber-450 dark:focus:border-amber-500',
        ring: 'ring-amber-300 dark:ring-amber-800',
        progressBg: 'text-amber-500'
      };
    case 'neutral':
    default:
      return {
        text: 'text-zinc-800 dark:text-zinc-200',
        bg: 'bg-zinc-900 dark:bg-zinc-100',
        bgPastel: 'bg-zinc-50 dark:bg-zinc-900/40',
        border: 'border-zinc-200 dark:border-zinc-800',
        borderFocus: 'focus:border-zinc-400 dark:focus:border-zinc-600',
        ring: 'ring-zinc-400 dark:ring-zinc-700',
        progressBg: 'text-zinc-800 dark:text-zinc-100'
      };
  }
}
