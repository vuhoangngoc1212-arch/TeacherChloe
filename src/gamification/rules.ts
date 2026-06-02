/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Badge } from '../types/database';

// Standard gamification level threshold
// Each level requires 200 XP multiplied by current level (e.g. Level 1: 0-200, Level 2: 201-600, Level 3: 601-1200)
export function calculateLevel(xp: number): number {
  if (xp <= 0) return 1;
  // Simple linear level progression: Level = Math.floor(xp / 200) + 1
  return Math.floor(xp / 250) + 1;
}

export function getXpRequiredForNextLevel(level: number): number {
  return level * 250;
}

export const PLATFORM_BADGES: Badge[] = [
  {
    id: 'vocab_rookie',
    name: 'Vocabulary Rookie',
    description: 'Unlocked by gathering 100 total XP',
    icon: '🌱',
    xpRequired: 100
  },
  {
    id: 'vocab_knight',
    name: 'Vocabulary Knight',
    description: 'Unlocked by gathering 500 total XP',
    icon: '🛡️',
    xpRequired: 500
  },
  {
    id: 'lexicon_master',
    name: 'Lexicon Master',
    description: 'Superb dedication! Gather 1000 total XP',
    icon: '👑',
    xpRequired: 1000
  },
  {
    id: 'streak_star',
    name: 'Streak Star',
    description: 'Maintain a learning streak of 3 days or more',
    icon: '🔥',
    xpRequired: 0 // Checked dynamically via streak
  },
  {
    id: 'speech_champion',
    name: 'Pronunciation Champion',
    description: 'Successfully complete a pronunciation exercise',
    icon: '🗣️',
    xpRequired: 0 // Checked dynamically
  }
];

export interface GamificationReward {
  xpEarned: number;
  badgesUnlocked: string[]; // Badge ID array
  newLevel: number;
}

/**
 * Calculates current status and triggers unlocks based on student updates
 */
export function checkRewards(
  currentXp: number,
  earnedXp: number,
  currentStreak: number,
  unlockedBadgeIds: string[],
  speechSuccessful: boolean = false
): GamificationReward {
  const totalXp = currentXp + earnedXp;
  const newLevel = calculateLevel(totalXp);
  const newUnlocks: string[] = [];

  // Check XP-based badges
  PLATFORM_BADGES.forEach((badge) => {
    if (badge.xpRequired > 0 && totalXp >= badge.xpRequired) {
      if (!unlockedBadgeIds.includes(badge.id)) {
        newUnlocks.push(badge.id);
      }
    }
  });

  // Check special badges
  if (currentStreak >= 3 && !unlockedBadgeIds.includes('streak_star') && !newUnlocks.includes('streak_star')) {
    newUnlocks.push('streak_star');
  }

  if (speechSuccessful && !unlockedBadgeIds.includes('speech_champion') && !newUnlocks.includes('speech_champion')) {
    newUnlocks.push('speech_champion');
  }

  return {
    xpEarned: earnedXp,
    badgesUnlocked: newUnlocks,
    newLevel
  };
}
