"use client";

import { motion } from "motion/react";

/** Re-mounts on every navigation: a short rise-and-fade between pages. */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}>
      {children}
    </motion.div>
  );
}
