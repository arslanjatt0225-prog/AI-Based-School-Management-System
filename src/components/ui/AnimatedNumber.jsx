'use client';

import { useEffect, useRef, useState } from "react";
function parseMetric(raw) {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return null;
    const str = String(raw);
    const dotIdx2 = str.indexOf(".");
    return {
      prefix: "",
      target: raw,
      decimals: dotIdx2 >= 0 ? str.length - dotIdx2 - 1 : 0,
      suffix: "",
      useGrouping: Math.abs(raw) >= 1e3
    };
  }
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^([^\d\-+]*)([\-+]?[\d,]+(?:\.\d+)?)(.*)$/);
  if (!match) return null;
  const [, prefix, numPart, suffix] = match;
  if (suffix.startsWith("/") || suffix.startsWith("-") || prefix.endsWith("-")) {
    return null;
  }
  const normalized = numPart.replace(/,/g, "");
  const numeric = Number(normalized);
  if (!Number.isFinite(numeric)) return null;
  const dotIdx = normalized.indexOf(".");
  return {
    prefix,
    target: numeric,
    decimals: dotIdx >= 0 ? normalized.length - dotIdx - 1 : 0,
    suffix,
    useGrouping: numPart.includes(",")
  };
}
function formatMetric(current, parsed) {
  const fixed = parsed.decimals > 0 ? current.toFixed(parsed.decimals) : Math.round(current).toString();
  if (!parsed.useGrouping) {
    return `${parsed.prefix}${fixed}${parsed.suffix}`;
  }
  const [intPart, decPart] = fixed.split(".");
  const formattedInt = Number(intPart).toLocaleString("en-US");
  return `${parsed.prefix}${formattedInt}${decPart ? `.${decPart}` : ""}${parsed.suffix}`;
}
const AnimatedNumber = ({
  value,
  duration = 420,
  className
}) => {
  const parsed = parseMetric(value);
  const [display, setDisplay] = useState(() => String(value));
  const prevTargetRef = useRef(null);
  const rafRef = useRef(null);
  useEffect(() => {
    if (!parsed) {
      setDisplay(String(value));
      return;
    }
    const prefersReducedMotion = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    let startTime = null;
    const step = (timestamp) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (endValue - startValue) * eased;
      if (progress < 1) {
        setDisplay(formatMetric(current, parsed));
        rafRef.current = requestAnimationFrame(step);
      } else {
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
export {
  AnimatedNumber
};
