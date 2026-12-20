"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { markNotificationsSeen } from "@/lib/actions";

interface Notification {
  id: number;
  kind: string;
  title: string;
  body: string;
}

const KIND_COLOR: Record<string, string> = {
  NOTIFICATION: "var(--sys-blue)",
  QUEST_COMPLETE: "var(--sys-blue)",
  RANK_UP: "var(--sys-bright)",
  ACHIEVEMENT: "var(--sys-bright)",
  GATE: "var(--gate)",
  PENALTY: "var(--penalty)",
};

/**
 * Center-screen System modal queue (§9). Rank-up and boss-clear get the
 * full ceremony treatment — 800ms max, per the motion restraint rules.
 */
export function SystemNotifications({ unseen }: { unseen: Notification[] }) {
  const [queue, setQueue] = useState<Notification[]>(unseen);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (unseen.length > 0) markNotificationsSeen();
  }, [unseen.length]);

  const current = queue[0];
  if (!current) return null;

  const color = KIND_COLOR[current.kind] ?? "var(--sys-blue)";
  const isCeremony =
    current.kind === "RANK_UP" || current.title.includes("BOSS BATTLE CLEARED");
  const dismiss = () => setQueue((q) => q.slice(1));

  return (
    <AnimatePresence>
      <motion.div
        key={current.id}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.2 }}
        onClick={dismiss}
      >
        {isCeremony && !reduceMotion && (
          <>
            {/* Expanding edge flash — the System asserting itself */}
            <motion.div
              className="absolute pointer-events-none"
              style={{ border: `1px solid ${color}` }}
              initial={{ width: 0, height: 0, opacity: 0.9 }}
              animate={{ width: "90vw", height: "90vh", opacity: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
            />
            <motion.div
              className="absolute pointer-events-none"
              style={{ border: `1px solid ${color}` }}
              initial={{ width: 0, height: 0, opacity: 0.6 }}
              animate={{ width: "60vw", height: "60vh", opacity: 0 }}
              transition={{ duration: 0.8, delay: 0.12, ease: "easeOut" }}
            />
          </>
        )}

        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { scale: 0.98, opacity: 0 }}
          transition={{
            duration: reduceMotion ? 0 : isCeremony ? 0.45 : 0.24,
            ease: "easeOut",
          }}
          className={`panel panel-active p-8 max-w-md w-full mx-4 text-center relative ${
            isCeremony ? "py-12" : ""
          }`}
          style={{ borderColor: color }}
          onClick={(e) => e.stopPropagation()}
        >
          <motion.div
            className="sys-label text-sm mb-4 tracking-[0.2em]"
            style={{ color }}
            initial={reduceMotion ? {} : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduceMotion ? 0 : 0.1, duration: 0.2 }}
          >
            [ {current.kind.replace(/_/g, " ")} ]
          </motion.div>

          <motion.div
            className={`font-system font-bold text-hi mb-2 ${isCeremony ? "text-4xl" : "text-2xl"}`}
            initial={reduceMotion ? {} : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduceMotion ? 0 : 0.2, duration: 0.3, ease: "easeOut" }}
          >
            {current.title}
          </motion.div>

          {current.body && (
            <motion.p
              className="text-mid text-sm"
              initial={reduceMotion ? {} : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: reduceMotion ? 0 : 0.35, duration: 0.25 }}
            >
              {current.body}
            </motion.p>
          )}

          <motion.button
            className={`btn-sys mt-6 ${isCeremony ? "btn-sys-confirm px-8" : ""}`}
            onClick={dismiss}
            initial={reduceMotion ? {} : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduceMotion ? 0 : 0.5, duration: 0.2 }}
          >
            {queue.length > 1 ? `Next (${queue.length - 1})` : "Acknowledge"}
          </motion.button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
