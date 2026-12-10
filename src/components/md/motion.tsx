"use client";

import { motion, type Variants } from "motion/react";

const container: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.045, delayChildren: 0.02 } } };
const item: Variants = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.2, 0, 0, 1] } } };

/** Staggered entrance for a group of blocks; children should be <StaggerItem>. */
export function Stagger({ children, className, as = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "ul" | "ol" }) {
  const C = as === "ul" ? motion.ul : as === "ol" ? motion.ol : motion.div;
  return (
    <C variants={container} initial="hidden" animate="show" className={className}>
      {children}
    </C>
  );
}

export function StaggerItem({ children, className, as = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "li" | "section" }) {
  const C = as === "li" ? motion.li : as === "section" ? motion.section : motion.div;
  return (
    <C variants={item} className={className}>
      {children}
    </C>
  );
}
