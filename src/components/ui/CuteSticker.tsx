import React from 'react';
import { motion } from 'motion/react';

interface CuteStickerProps {
  type: 'rabbit' | 'fox' | 'cow' | 'dog' | 'star' | 'bow' | 'planet' | 'rocket';
  className?: string;
  delay?: number;
  size?: 'sm' | 'md' | 'lg';
}

export const CuteSticker: React.FC<CuteStickerProps> = ({
  type,
  className = '',
  delay = 0,
  size = 'md',
}) => {
  const getStickerContent = () => {
    switch (type) {
      case 'rabbit':
        return {
          emoji: '🐇',
          bgColor: 'bg-rose-100 border-rose-300 dark:bg-rose-950/60 dark:border-rose-900',
          label: 'Bunny',
          glow: 'shadow-[0_0_15px_rgba(244,63,94,0.35)]',
        };
      case 'fox':
        return {
          emoji: '🦊',
          bgColor: 'bg-orange-100 border-orange-300 dark:bg-orange-950/60 dark:border-orange-900',
          label: 'Foxy',
          glow: 'shadow-[0_0_15px_rgba(249,115,22,0.35)]',
        };
      case 'cow':
        return {
          emoji: '🐮',
          bgColor: 'bg-neutral-100 border-zinc-300 dark:bg-zinc-900/60 dark:border-zinc-850',
          label: 'MooMoo',
          glow: 'shadow-[0_0_15px_rgba(120,113,108,0.25)]',
        };
      case 'dog':
        return {
          emoji: '🐶',
          bgColor: 'bg-amber-100 border-amber-300 dark:bg-amber-950/60 dark:border-amber-900',
          label: 'Puppy',
          glow: 'shadow-[0_0_15px_rgba(245,158,11,0.35)]',
        };
      case 'star':
        return {
          emoji: '⭐',
          bgColor: 'bg-yellow-100 border-yellow-300 dark:bg-yellow-950/60 dark:border-yellow-900',
          label: 'Sparkle',
          glow: 'shadow-[0_0_18px_rgba(234,179,8,0.45)]',
        };
      case 'bow':
        return {
          emoji: '🎀',
          bgColor: 'bg-pink-100 border-pink-300 dark:bg-pink-950/60 dark:border-pink-905',
          label: 'Cute Ribbon',
          glow: 'shadow-[0_0_15px_rgba(244,63,94,0.35)]',
        };
      case 'planet':
        return {
          emoji: '🪐',
          bgColor: 'bg-indigo-100 border-indigo-300 dark:bg-indigo-950/60 dark:border-indigo-900',
          label: 'Cosmos',
          glow: 'shadow-[0_0_15px_rgba(99,102,241,0.35)]',
        };
      case 'rocket':
        return {
          emoji: '🚀',
          bgColor: 'bg-sky-100 border-sky-300 dark:bg-sky-950/60 dark:border-sky-900',
          label: 'Orbit',
          glow: 'shadow-[0_0_15px_rgba(14,165,233,0.35)]',
        };
    }
  };

  const info = getStickerContent();

  const sizeClasses = {
    sm: 'w-8 h-8 text-base',
    md: 'w-11 h-11 text-xl',
    lg: 'w-16 h-16 text-3xl',
  };

  return (
    <motion.div
      initial={{ scale: 0, opacity: 0 }}
      animate={{ 
        scale: 1, 
        opacity: 1,
        y: [0, -6, 0],
        rotate: [0, 2, -2, 0]
      }}
      transition={{
        scale: { type: 'spring', stiffness: 200, damping: 15, delay },
        opacity: { duration: 0.3, delay },
        y: {
          duration: 3 + Math.random() * 2,
          repeat: Infinity,
          ease: 'easeInOut',
        },
        rotate: {
          duration: 4 + Math.random() * 2,
          repeat: Infinity,
          ease: 'easeInOut',
        }
      }}
      className={`
        inline-flex items-center justify-center rounded-full border-2 
        ${info.bgColor} ${sizeClasses[size]} ${info.glow}
        hover:scale-125 hover:rotate-12 active:scale-95 transition-all cursor-pointer select-none
        ${className}
      `}
      title={info.label}
    >
      <span>{info.emoji}</span>
    </motion.div>
  );
};
