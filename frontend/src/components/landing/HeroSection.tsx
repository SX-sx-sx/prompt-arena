"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { GAME_ROUTES, PROMPT_EXAMPLES, ROUTES } from "@/lib/constants";

export function HeroSection() {
  const router = useRouter();
  const [promptIndex, setPromptIndex] = useState(0);
  const [displayedPrompt, setDisplayedPrompt] = useState("");

  function goToRandomGame() {
    const path = GAME_ROUTES[Math.floor(Math.random() * GAME_ROUTES.length)];
    router.push(path);
  }

  useEffect(() => {
    const target = PROMPT_EXAMPLES[promptIndex];
    let i = 0;
    setDisplayedPrompt("");
    const typeInterval = setInterval(() => {
      if (i <= target.length) {
        setDisplayedPrompt(target.slice(0, i));
        i++;
      } else {
        clearInterval(typeInterval);
        const holdTimeout = setTimeout(() => {
          setPromptIndex((prev) => (prev + 1) % PROMPT_EXAMPLES.length);
        }, 2000);
        return () => clearTimeout(holdTimeout);
      }
    }, 50);
    return () => clearInterval(typeInterval);
  }, [promptIndex]);

  return (
    <section className="relative flex min-h-[90vh] flex-col items-center justify-center px-4 pt-24">
      <motion.h1
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="font-heading text-4xl font-black tracking-[0.2em] text-[var(--color-primary)] sm:text-5xl md:text-6xl"
        style={{ textShadow: "0 0 30px rgba(15, 240, 252, 0.4)" }}
      >
        PROMPT ARENA
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="mt-4 text-2xl font-medium text-[var(--color-text)]"
      >
        Master AI by Playing
      </motion.p>

      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.5 }}
        className="mt-2 max-w-2xl text-center text-[var(--color-text-muted)]"
      >
        Learn prompt engineering, debugging, and AI workflows through interactive
        games.
      </motion.p>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.7 }}
        className="mt-8 flex flex-col gap-4 sm:flex-row"
      >
        <button
          type="button"
          onClick={goToRandomGame}
          className="cursor-pointer rounded-lg bg-[var(--color-primary)] px-8 py-3 text-center font-semibold text-[var(--color-bg)] transition-all hover:shadow-[0_0_25px_rgba(15,240,252,0.5)]"
        >
          Start Playing
        </button>
        <Link
          href={ROUTES.GAMES}
          className="rounded-lg border border-[var(--color-primary)] px-8 py-3 text-center font-semibold text-[var(--color-primary)] transition-all hover:bg-[var(--color-primary)] hover:text-[var(--color-bg)]"
        >
          Explore Games
        </Link>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        className="mt-12 flex flex-col items-center gap-2"
      >
        <p className="text-sm text-[var(--color-text-muted)]">
          Example prompts:
        </p>
        <p className="font-mono text-lg text-[var(--color-primary)]">
          &quot;{displayedPrompt}
          <span className="animate-pulse">|</span>&quot;
        </p>
      </motion.div>
    </section>
  );
}
