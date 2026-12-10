import { motion } from "motion/react";

export function AnimatedBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Subtle architectural coordinate dot matrix */}
      <div
        className="absolute inset-0 opacity-[0.35] dark:opacity-[0.22]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
          backgroundSize: "28px 28px",
          maskImage:
            "radial-gradient(ellipse 85% 75% at 50% 28%, black 35%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 85% 75% at 50% 28%, black 35%, transparent 100%)",
        }}
      />

      {/* Top atmospheric zenith sheen */}
      <div
        className="absolute inset-x-0 top-0 h-[420px] opacity-60 dark:opacity-45"
        style={{
          background:
            "radial-gradient(ellipse 70% 60% at 50% -10%, rgba(59,130,246,0.18), transparent 75%)",
        }}
      />

      {/* Luminous Ambient Field 1 — Cobalt Zenith */}
      <motion.div
        className="nexus-motion-el absolute -top-40 -left-32 h-[540px] w-[540px] rounded-full blur-[110px]"
        style={{
          background:
            "radial-gradient(circle, rgba(59,130,246,0.28) 0%, rgba(37,99,235,0.08) 55%, transparent 75%)",
        }}
        animate={{
          x: [0, 60, -20, 0],
          y: [0, 35, 65, 0],
          scale: [1, 1.08, 0.96, 1],
          opacity: [0.68, 0.92, 0.72, 0.68],
        }}
        transition={{
          duration: 22,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Luminous Ambient Field 2 — Cyan Orbital Mist */}
      <motion.div
        className="nexus-motion-el absolute top-1/4 -right-40 h-[620px] w-[620px] rounded-full blur-[125px]"
        style={{
          background:
            "radial-gradient(circle, rgba(14,165,233,0.22) 0%, rgba(56,189,248,0.06) 55%, transparent 75%)",
        }}
        animate={{
          x: [0, -65, 25, 0],
          y: [0, 55, -35, 0],
          scale: [1, 0.94, 1.07, 1],
          opacity: [0.6, 0.88, 0.65, 0.6],
        }}
        transition={{
          duration: 26,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Luminous Ambient Field 3 — Indigo Horizon */}
      <motion.div
        className="nexus-motion-el absolute -bottom-48 left-1/3 h-[500px] w-[580px] rounded-full blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, rgba(99,102,241,0.20) 0%, rgba(79,70,229,0.05) 55%, transparent 75%)",
        }}
        animate={{
          x: [0, -45, 45, 0],
          y: [0, -35, 18, 0],
          scale: [1, 1.06, 0.95, 1],
        }}
        transition={{
          duration: 24,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Kinetic Orbital Vector Mesh */}
      <svg
        className="nexus-motion-el absolute inset-0 h-full w-full opacity-[0.18] dark:opacity-[0.22]"
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="nexus-arc-1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="nexus-arc-2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#818CF8" stopOpacity="0" />
            <stop offset="50%" stopColor="#3B82F6" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
          </linearGradient>
        </defs>

        <motion.path
          d="M -120 260 Q 420 40 860 280 T 1560 190"
          stroke="url(#nexus-arc-1)"
          strokeWidth="1.25"
          strokeDasharray="10 14"
          animate={{ strokeDashoffset: [0, -192] }}
          transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
        />

        <motion.path
          d="M -100 660 Q 520 440 960 650 T 1580 540"
          stroke="url(#nexus-arc-2)"
          strokeWidth="1.15"
          strokeDasharray="8 16"
          animate={{ strokeDashoffset: [0, 192] }}
          transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
        />

        <motion.g
          style={{ transformOrigin: "1180px 180px" }}
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 75, repeat: Infinity, ease: "linear" }}
        >
          <circle
            cx="1180"
            cy="180"
            r="210"
            stroke="url(#nexus-arc-1)"
            strokeWidth="0.9"
            strokeDasharray="4 10"
          />
          <circle
            cx="1180"
            cy="180"
            r="320"
            stroke="url(#nexus-arc-2)"
            strokeWidth="0.75"
            strokeDasharray="2 12"
          />
        </motion.g>

        <motion.g
          style={{ transformOrigin: "240px 720px" }}
          animate={{ rotate: [360, 0] }}
          transition={{ duration: 90, repeat: Infinity, ease: "linear" }}
        >
          <circle
            cx="240"
            cy="720"
            r="165"
            stroke="url(#nexus-arc-2)"
            strokeWidth="0.8"
            strokeDasharray="3 11"
          />
        </motion.g>
      </svg>
    </div>
  );
}
