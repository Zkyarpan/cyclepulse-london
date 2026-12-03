"use client"

/**
 * Magic UI Number Ticker, adapted for CyclePulse:
 *  - Server-renders the real value (no "0" flash, correct for no-JS and screen readers).
 *  - `countOnView` opts into a count-up when scrolled into view (decorative stats only).
 *  - Otherwise animates only *changes* between values (e.g. live refreshes).
 *  - Honours prefers-reduced-motion; en-GB number formatting; tabular figures.
 */
import { useEffect, useRef, type ComponentPropsWithoutRef } from "react"
import { useInView, useMotionValue, useReducedMotion, useSpring } from "motion/react"

import { cn } from "@/lib/utils"

interface NumberTickerProps extends ComponentPropsWithoutRef<"span"> {
  value: number
  decimalPlaces?: number
  /** Count up from `startValue` the first time the number scrolls into view. */
  countOnView?: boolean
  startValue?: number
  delay?: number
}

export function NumberTicker({
  value,
  startValue = 0,
  delay = 0,
  className,
  decimalPlaces = 0,
  countOnView = false,
  ...props
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  const format = (n: number) =>
    new Intl.NumberFormat("en-GB", {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces,
    }).format(Number(n.toFixed(decimalPlaces)))

  const motionValue = useMotionValue(value)
  const spring = useSpring(motionValue, { damping: 40, stiffness: 140 })
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" })
  const counted = useRef(false)

  // Optional one-off count-up when first visible.
  useEffect(() => {
    if (!countOnView || reduce || counted.current || !inView) return
    counted.current = true
    spring.jump(startValue)
    const t = setTimeout(() => motionValue.set(value), delay * 1000)
    return () => clearTimeout(t)
  }, [countOnView, reduce, inView, spring, motionValue, startValue, value, delay])

  // Animate between successive values.
  useEffect(() => {
    if (reduce) {
      spring.jump(value)
      motionValue.jump(value)
      if (ref.current) ref.current.textContent = format(value)
      return
    }
    motionValue.set(value)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduce])

  useEffect(
    () =>
      spring.on("change", (latest) => {
        if (ref.current) ref.current.textContent = format(latest)
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spring, decimalPlaces]
  )

  return (
    <span className={cn("inline-block num", className)} {...props}>
      {/* Animated digits are hidden from assistive tech; the final value is announced instead. */}
      <span ref={ref} aria-hidden>
        {format(value)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </span>
  )
}
