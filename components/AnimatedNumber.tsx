"use client";

import { useMotionValueEvent, useSpring } from "framer-motion";
import { useEffect, useState } from "react";
import { wholeNumber } from "@/lib/format";

type AnimatedNumberProps = {
  value: number;
};

export function AnimatedNumber({ value }: AnimatedNumberProps) {
  const spring = useSpring(value, {
    damping: 34,
    stiffness: 140,
    mass: 0.8,
  });
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  useMotionValueEvent(spring, "change", (latest) => {
    setDisplayValue(Math.round(latest));
  });

  return (
    <span className="tabular-nums bg-gradient-to-br from-white via-pink-100 to-pink-300 bg-clip-text text-transparent">
      {wholeNumber.format(displayValue)}
    </span>
  );
}
