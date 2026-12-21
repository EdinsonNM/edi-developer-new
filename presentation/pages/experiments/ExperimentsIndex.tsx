"use client";

import Link from "next/link";
import { ArrowRight, FlaskConical } from "lucide-react";
import { useI18n } from "@/presentation/utils/use-i18n";
import { EXPERIMENTS } from "./catalog";

export function ExperimentsIndex() {
  const { language } = useI18n();
  const es = language === "es";

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-16 text-foreground md:px-10">
      <h1 className="text-4xl font-bold tracking-tight text-[#FAFAF9] md:text-5xl">{es ? "Experimentos" : "Experiments"}</h1>
      <p className="mt-3 text-lg text-[#9B9BA1]">
        {es
          ? "Algoritmos, simulaciones y prototipos interactivos para explorar ideas."
          : "Algorithms, simulations and interactive prototypes to explore ideas."}
      </p>

      <div className="mt-12 grid gap-6 sm:grid-cols-2">
        {EXPERIMENTS.map((x) => (
          <Link
            key={x.slug}
            href={x.href}
            className="group rounded-2xl border border-white/[.08] bg-white/[.03] p-6 transition-colors hover:border-white/20 hover:bg-white/[.05]"
          >
            <FlaskConical className="h-8 w-8 text-amber-300" aria-hidden />
            <h2 className="mt-4 text-xl font-semibold text-[#FAFAF9]">{es ? x.title.es : x.title.en}</h2>
            <p className="mt-2 text-sm text-[#9B9BA1]">{es ? x.description.es : x.description.en}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {x.tags.map((tag) => (
                <span key={tag} className="rounded-full border border-white/[.12] px-2.5 py-0.5 text-xs text-[#9B9BA1]">
                  {tag}
                </span>
              ))}
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm text-[#c4d7ff]">
              {es ? "Abrir experimento" : "Open experiment"}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
