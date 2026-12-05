import React, { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: string | number;
  duration?: number;
  className?: string;
}

interface ParsedMetric {
  prefix: string;
  target: number;
  decimals: number;
  suffix: string;
  useGrouping: boolean;
}

function parseMetric(raw: string | number): ParsedMetric | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    const str = String(raw);
    const dotIdx = str.indexOf('.');
    return {
      prefix: '',
      target: raw,
      decimals: dotIdx >= 0 ? str.length - dotIdx - 1 : 0,
      suffix: '',
      useGrouping: Math.abs(raw) >= 1000,
    };
  }

  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Match optional prefix (e.g. "Rs. ", "+", "$"), number with optional commas & decimals, and suffix (e.g. "%", "/100")
  const match = trimmed.match(/^([^\d\-+]*)([\-+]?[\d,]+(?:\.\d+)?)(.*)$/);
  if (!match) return null;

  const [, prefix, numPart, suffix] = match;
  // Do not animate identifiers like dates/phone numbers/slash-separated ratios if prefix or suffix suggests ID/ratio
  if (suffix.startsWith('/') || suffix.startsWith('-') || prefix.endsWith('-')) {
    return null;
  }

  const normalized = numPart.replace(/,/g, '');
  const numeric = Number(normalized);
  if (!Number.isFinite(numeric)) return null;

  const dotIdx = normalized.indexOf('.');
  return {
    prefix,
    target: numeric,
    decimals: dotIdx >= 0 ? normalized.length - dotIdx - 1 : 0,
    suffix,
    useGrouping: numPart.includes(','),
  };
}

function formatMetric(current: number, parsed: ParsedMetric): string {
  const fixed =
    parsed.decimals > 0
      ? current.toFixed(parsed.decimals)
      : Math.round(current).toString();

  if (!parsed.useGrouping) {
    return `${parsed.prefix}${fixed}${parsed.suffix}`;
  }

  const [intPart, decPart] = fixed.split('.');
  const formattedInt = Number(intPart).toLocaleString('en-US');
  return `${parsed.prefix}${formattedInt}${decPart ? `.${decPart}` : ''}${parsed.suffix}`;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  duration = 420,
  className,
}) => {
  const parsed = parseMetric(value);
  const [display, setDisplay] = useState<string>(() => String(value));
  const prevTargetRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!parsed) {
      setDisplay(String(value));
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || duration <= 0) {
      prevTargetRef.current = parsed.target;
      setDisplay(String(value));
      return;
    }

    const startValue = prevTargetRef.current ?? 0;
    const endValue = parsed.target;
    prevTargetRef.current = endValue;

    if (startValue === endValue) {
      setDisplay(String(value));
      return;
    }

    let startTime: number | null = null;

    const step = (timestamp: number) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (endValue - startValue) * eased;

      if (progress < 1) {
        setDisplay(formatMetric(current, parsed));
        rafRef.current = requestAnimationFrame(step);
      } else {
        // Always finish on exact original string
        setDisplay(String(value));
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [value, duration]);

  return <span className={className}>{display}</span>;
};
