/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { ThemeAccent } from './themeHelper';

interface ProgressRingProps {
  id?: string;
  theme?: ThemeAccent;
  size?: number;
  strokeWidth?: number;
  percentage: number; // 0 to 100
  children?: React.ReactNode; // Content in the center of the circle
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  id,
  theme = 'neutral',
  size = 120,
  strokeWidth = 10,
  percentage = 0,
  children
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const clampedPercentage = Math.min(Math.max(percentage, 0), 100);
  const strokeDashoffset = circumference - (clampedPercentage / 100) * circumference;

  // Resolve stroke color representing the design
  let strokeColor = 'stroke-zinc-900 dark:stroke-zinc-100';
  if (theme === 'pink') strokeColor = 'stroke-pink-500';
  else if (theme === 'blue') strokeColor = 'stroke-sky-500';
  else if (theme === 'green') strokeColor = 'stroke-emerald-500';
  else if (theme === 'yellow') strokeColor = 'stroke-amber-400';

  return (
    <div id={id} className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        {/* Background Grey track circle */}
        <circle
          className="stroke-zinc-100 dark:stroke-zinc-800"
          fill="transparent"
          strokeWidth={strokeWidth}
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        {/* Foreground Animated Progress Circle */}
        <motion.circle
          className={`${strokeColor} transition-all duration-300`}
          fill="transparent"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          strokeLinecap="round"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
      </svg>
      {/* Central label container */}
      {children && (
        <div className="absolute flex flex-col items-center justify-center text-center">
          {children}
        </div>
      )}
    </div>
  );
};
