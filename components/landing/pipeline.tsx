"use client";

import {
  Analytics01Icon,
  CpuIcon,
  Database01Icon,
  File02Icon,
  ServerStack01Icon,
  Wifi01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { forwardRef, useRef, type ReactNode } from "react";

import { BrandTile } from "@/components/brand/brand-logo";
import { AnimatedBeam } from "@/components/ui/animated-beam";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

interface NodeProps {
  icon?: IconSvgElement;
  visual?: ReactNode;
  title: string;
  detail: string;
  tone?: "live" | "historical" | "app";
  className?: string;
}

const PipelineNode = forwardRef<HTMLDivElement, NodeProps>(function PipelineNode(
  { icon, visual, title, detail, tone = "live", className },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        "relative z-10 flex items-center gap-3 rounded-xl bg-n-0 p-3 pr-4 shadow-md",
        tone === "app" && "flex-col gap-2 p-5 text-center",
        className,
      )}
    >
      {visual ?? (
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-lg ring-1",
            tone === "historical" ? "bg-historical-wash text-historical ring-historical/15" : "bg-green-wash text-green-ink ring-green/15",
          )}
        >
          {icon && <Icon icon={icon} className="size-[18px]" />}
        </span>
      )}
      <div className="min-w-0">
        <p className="text-ui font-semibold text-ink">{title}</p>
        <p className="text-caption text-n-500">{detail}</p>
      </div>
    </div>
  );
});

const LIVE = [
  { icon: Wifi01Icon, title: "TfL BikePoint API", detail: "Every dock, every few minutes" },
  { icon: ServerStack01Icon, title: "Validate & cache", detail: "Next.js server · 60 s shared cache" },
] as const;

const HISTORICAL = [
  { icon: Database01Icon, title: "london-cycles dataset", detail: "15-minute station snapshots" },
  { icon: CpuIcon, title: "Apache Spark", detail: "PySpark aggregation" },
  { icon: File02Icon, title: "JSON exports", detail: "Validated at build time" },
] as const;

export function Pipeline() {
  const container = useRef<HTMLDivElement>(null);
  const live0 = useRef<HTMLDivElement>(null);
  const live1 = useRef<HTMLDivElement>(null);
  const hist0 = useRef<HTMLDivElement>(null);
  const hist1 = useRef<HTMLDivElement>(null);
  const hist2 = useRef<HTMLDivElement>(null);
  const app = useRef<HTMLDivElement>(null);

  const beam = { pathColor: "var(--cp-n-300)", pathOpacity: 0.6, pathWidth: 1.5, duration: 4.5 };

  return (
    <section id="how-it-works" aria-labelledby="pipeline-title" className="py-[var(--cp-section)]">
      <div className="container-page">
        <div className="max-w-2xl">
          <p className="eyebrow text-green-ink">How it works</p>
          <h2 id="pipeline-title" className="mt-3 text-h1 text-ink">
            Two pipelines. One clear picture.
          </h2>
          <p className="mt-4 text-lead text-n-600">
            Live availability streams from TfL through a validating server cache. Historical context comes from a separate
            Spark batch job. The two are never mixed, and the interface always tells you which one you’re looking at.
          </p>
        </div>

        {/* Desktop / tablet: animated beams */}
        <div
          ref={container}
          className="relative mt-14 hidden grid-cols-[1fr_1fr_1fr_auto] grid-rows-2 items-center gap-x-10 gap-y-12 rounded-2xl bg-n-0/60 p-8 ring-1 ring-n-150 md:grid lg:gap-x-16 lg:p-12"
        >
          <PipelineNode ref={live0} {...LIVE[0]} />
          <PipelineNode ref={live1} {...LIVE[1]} className="col-span-2 justify-self-center" />
          <PipelineNode
            ref={app}
            tone="app"
            visual={<BrandTile size={52} decorative />}
            title="CyclePulse"
            detail="Map · search · insights"
            className="row-span-2"
          />
          <PipelineNode ref={hist0} {...HISTORICAL[0]} tone="historical" />
          <PipelineNode ref={hist1} {...HISTORICAL[1]} tone="historical" />
          <PipelineNode ref={hist2} {...HISTORICAL[2]} tone="historical" />

          <AnimatedBeam containerRef={container} fromRef={live0} toRef={live1} {...beam} gradientStartColor="#16A34A" gradientStopColor="#C6F36B" />
          <AnimatedBeam containerRef={container} fromRef={live1} toRef={app} curvature={-30} {...beam} gradientStartColor="#16A34A" gradientStopColor="#C6F36B" delay={0.6} />
          <AnimatedBeam containerRef={container} fromRef={hist0} toRef={hist1} {...beam} gradientStartColor="#5B6B8C" gradientStopColor="#A9B6D1" duration={6} />
          <AnimatedBeam containerRef={container} fromRef={hist1} toRef={hist2} {...beam} gradientStartColor="#5B6B8C" gradientStopColor="#A9B6D1" duration={6} delay={1} />
          <AnimatedBeam containerRef={container} fromRef={hist2} toRef={app} curvature={30} {...beam} gradientStartColor="#5B6B8C" gradientStopColor="#A9B6D1" duration={6} delay={2} />
        </div>

        {/* Mobile: static vertical flow */}
        <ol className="mt-10 flex flex-col gap-8 md:hidden">
          {[
            { label: "Live", tone: "live" as const, steps: LIVE },
            { label: "Historical", tone: "historical" as const, steps: HISTORICAL },
          ].map((lane) => (
            <li key={lane.label}>
              <p className={cn("eyebrow", lane.tone === "live" ? "text-green-ink" : "text-historical")}>{lane.label}</p>
              <ol className="mt-3 flex flex-col">
                {lane.steps.map((s, i) => (
                  <li key={s.title} className="flex flex-col">
                    <PipelineNode {...s} tone={lane.tone} />
                    {i < lane.steps.length - 1 && <span className="ml-7 h-4 w-px bg-n-300" aria-hidden />}
                  </li>
                ))}
                <li className="flex flex-col" aria-hidden>
                  <span className="ml-7 h-4 w-px bg-n-300" />
                </li>
                <li>
                  <PipelineNode tone="app" visual={<BrandTile size={40} decorative />} title="CyclePulse" detail={lane.tone === "live" ? "Map and search" : "Insights"} className="flex-row p-3 text-left" />
                </li>
              </ol>
            </li>
          ))}
        </ol>

        <p className="mt-6 flex items-center gap-2 text-caption text-n-500">
          <Icon icon={Analytics01Icon} className="text-n-400" />
          Full methodology, validation rules and known limitations are documented in the project’s DATA_PIPELINE.md.
        </p>
      </div>
    </section>
  );
}
