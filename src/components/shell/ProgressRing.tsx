import React from 'react';

interface ProgressRingProps {
  percent: number;
  inverted?: boolean;
  strokeColor?: string;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  percent,
  inverted = false,
  strokeColor = '#5B6CF9',
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-12 w-12 items-center justify-center shrink-0">
      <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke={inverted ? 'rgba(255,255,255,0.28)' : 'currentColor'}
          className={inverted ? '' : 'text-[#ECEEFF] dark:text-[#28324A]'}
          strokeWidth="3.5"
        />
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke={inverted ? '#FFFFFF' : strokeColor}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500"
        />
      </svg>
      <span
        className={`absolute text-[10px] font-bold tabular-nums ${
          inverted ? 'text-white' : 'text-[#1F2430] dark:text-white'
        }`}
      >
        {clamped}%
      </span>
    </div>
  );
};
