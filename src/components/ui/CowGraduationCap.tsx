import React from 'react';

interface CowGraduationCapProps {
  className?: string;
  size?: number;
}

export const CowGraduationCap: React.FC<CowGraduationCapProps> = ({
  className = '',
  size = 48,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none drop-shadow-md hover:scale-105 transition-transform duration-300 ${className}`}
    >
      <defs>
        {/* Cow print patterns - white background with randomized organic black splatters */}
        <pattern id="cowPrint" x="0" y="0" width="60" height="60" patternUnits="userSpaceOnUse">
          {/* Base Cream/Milk White */}
          <rect width="60" height="60" fill="#FFFDF9" />
          
          {/* Cow splatters in deep black-charcoal */}
          <path d="M 5,8 C 12,2 25,6 20,18 C 15,22 10,15 5,8 Z" fill="#1C1917" />
          <path d="M 35,4 C 42,-1 54,8 52,15 C 48,22 40,15 35,4 Z" fill="#1C1917" />
          <path d="M 8,32 C 16,30 24,35 22,48 C 18,52 8,46 8,32 Z" fill="#1C1917" />
          <path d="M 40,35 C 48,28 58,40 54,50 C 48,55 35,48 40,35 Z" fill="#1C1917" />
          <path d="M 24,20 C 30,15 35,25 32,28 C 28,32 20,28 24,20 Z" fill="#1C1917" />
          <path d="M 12,50 C 14,48 18,54 15,56 C 12,58 10,54 12,50 Z" fill="#1C1917" />
        </pattern>
        
        {/* Soft shadow for the mortarboard */}
        <filter id="capShadow" x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#78716C" floodOpacity="0.15" />
        </filter>
      </defs>

      {/* Graduation Cap Beanie/Skull base */}
      <path
        d="M 30,50 Q 50,46 70,50 Q 75,68 50,72 Q 25,68 30,50 Z"
        fill="url(#cowPrint)"
        stroke="#1C1917"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M 32,56 Q 50,54 68,56"
        stroke="#E7E5E4"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Under-beanie shadow line */}
      <path
        d="M 30,50 Q 50,46 70,50"
        stroke="#1C1917"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Graduation Cap Mortarboard (Diamond top) */}
      <polygon
        points="50,15 92,36 50,57 8,36"
        fill="url(#cowPrint)"
        stroke="#1C1917"
        strokeWidth="3.5"
        strokeLinejoin="round"
        filter="url(#capShadow)"
      />

      {/* The golden Tassel & Button */}
      {/* Tassel string */}
      <path
        d="M 50,34 Q 30,36 22,46"
        stroke="#F59E0B"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Tassel band/ring */}
      <circle cx="21" cy="48" r="4.5" fill="#D97706" stroke="#1C1917" strokeWidth="1.5" />

      {/* Hanging tassel brush */}
      <path
        d="M 21,50 L 17,72 Q 21,75 25,72 L 21,50 Z"
        fill="#F59E0B"
        stroke="#1C1917"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Cute little pink decorative bow attached to the tassel brush! */}
      <g transform="translate(14, 45) scale(0.6)">
        {/* Left wing of ribbon */}
        <path
          d="M 12,12 C 4,5 2,16 11,15 Z"
          fill="#FB7185"
          stroke="#1C1917"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Right wing of ribbon */}
        <path
          d="M 14,12 C 22,5 24,16 15,15 Z"
          fill="#FB7185"
          stroke="#1C1917"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Bow knot */}
        <circle cx="13" cy="13.5" r="3" fill="#FFE4E6" stroke="#1C1917" strokeWidth="2" />
        {/* Bow tails */}
        <path d="M 11,16 C 8,22 4,24 6,26" stroke="#1C1917" strokeWidth="2" strokeLinecap="round" />
        <path d="M 15,16 C 18,22 22,24 20,26" stroke="#1C1917" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Cap Center Button */}
      <ellipse cx="50" cy="34" rx="7" ry="5.5" fill="#F59E0B" stroke="#1C1917" strokeWidth="3" />
      <ellipse cx="50" cy="34" rx="3.5" ry="2.5" fill="#FEF3C7" />

      {/* Sparkles / Stars beside the hat for extra charm */}
      <path
        d="M 85,20 L 86,24 L 90,25 L 86,26 L 85,30 L 84,26 L 80,25 L 84,24 Z"
        fill="#F59E0B"
      />
      <path
        d="M 15,25 L 15.5,27.5 L 18,28 L 15.5,28.5 L 15,31 L 14.5,28.5 L 12,28 L 14.5,27.5 Z"
        fill="#FB7185"
      />
    </svg>
  );
};
