import React from 'react';
import { AnimatedNumber } from './AnimatedNumber';

export interface BarDatum {
  label: string;
  value: number;
  displayValue?: string;
  color?: string;
}

export const BarChartWidget: React.FC<{
  data: BarDatum[];
  heightClass?: string;
  defaultColor?: string;
}> = ({ data, heightClass = 'h-36', defaultColor = 'var(--school-primary, #4F46E5)' }) => {
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className={`${heightClass} min-w-[240px] w-full flex items-end gap-2 sm:gap-3 pt-3 px-1 relative`}>
        {data.map((item, idx) => {
          const pct = Math.max(10, Math.round((item.value / maxVal) * 100));
          const barColor = item.color || defaultColor;
          return (
            <div
              key={item.label}
              className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 min-w-0 group"
            >
              <span className="text-[10px] font-mono font-bold text-[#64748B] dark:text-[#94A3B8] group-hover:text-[#14182E] dark:group-hover:text-white group-hover:scale-105 transition-[color,transform] duration-150 tabular-nums truncate max-w-full">
                {item.displayValue ?? item.value}
              </span>
              <div className="w-full flex-1 flex items-end justify-center bg-[#F3F6FC]/70 dark:bg-[#1B2036]/60 rounded-xl p-0.5">
                <div
                  className="w-full max-w-[34px] rounded-lg sp-bar-grow transition-[transform,filter,box-shadow] duration-200 ease-out group-hover:brightness-110 group-hover:scale-y-[1.03] shadow-sm"
                  style={{
                    height: `${pct}%`,
                    background: `linear-gradient(180deg, ${barColor} 0%, color-mix(in srgb, ${barColor} 78%, #0f172a) 100%)`,
                    animationDelay: `${idx * 45}ms`,
                  }}
                  title={`${item.label}: ${item.displayValue ?? item.value}`}
                />
              </div>
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] group-hover:text-[#14182E] dark:group-hover:text-white transition-colors duration-150 truncate max-w-full">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export const DonutChartWidget: React.FC<{
  segments: DonutSegment[];
  centerLabel: string;
  centerValue: string | number;
}> = ({ segments, centerLabel, centerValue }) => {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative w-26 h-26 sm:w-28 sm:h-28 shrink-0 flex items-center justify-center sp-ring-draw">
        <svg className="w-full h-full -rotate-90 drop-shadow-xs" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="transparent"
            className="stroke-[#EEF2FF] dark:stroke-[#232945]"
            strokeWidth="12"
          />
          {segments.map((seg) => {
            const fraction = seg.value / total;
            const dashLength = fraction * circumference;
            const offset = cumulativeOffset;
            cumulativeOffset += dashLength;
            return (
              <circle
                key={seg.label}
                cx="50"
                cy="50"
                r={radius}
                fill="transparent"
                stroke={seg.color}
                strokeWidth="12"
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
                className="transition-[opacity,stroke-width] duration-200 hover:opacity-90"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-base font-extrabold text-[#14182E] dark:text-[#F1F5F9] tabular-nums leading-tight">
            <AnimatedNumber value={centerValue} />
          </span>
          <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
            {centerLabel}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-1 text-[11px] sm:text-xs">
        {segments.map((seg) => {
          const pct = Math.round((seg.value / total) * 100);
          return (
            <div
              key={seg.label}
              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 -mx-1 hover:bg-[#EEF3FC] dark:hover:bg-[#1B2036] transition-colors duration-150"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="text-[#475569] dark:text-[#CBD5E1] font-semibold truncate">
                  {seg.label}
                </span>
              </div>
              <span className="font-mono font-bold text-[#14182E] dark:text-[#F1F5F9] tabular-nums shrink-0">
                {seg.value} <span className="text-[#64748B] dark:text-[#94A3B8] font-medium">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
