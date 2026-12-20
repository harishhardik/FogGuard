import { motion, useReducedMotion } from "framer-motion";

interface AnimatedNumberProps {
  value: number | null;
  format: (value: number | null) => string;
}

export function AnimatedNumber({ value, format }: AnimatedNumberProps) {
  const reducedMotion = useReducedMotion();
  const label = format(value);
  return (
    <motion.span
      key={label}
      initial={reducedMotion ? false : { opacity: 0.5 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
    >
      {label}
    </motion.span>
  );
}
