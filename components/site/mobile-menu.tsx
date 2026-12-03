"use client";

import { ArrowRight02Icon, Menu01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/ui/icon";
import Link from "next/link";
import { useState } from "react";

import { BrandLogo } from "@/components/brand/brand-logo";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export function MobileMenu({ items }: { items: ReadonlyArray<{ href: string; label: string }> }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Open menu"
          className="inline-flex size-10 items-center justify-center rounded-lg text-ink hover:bg-n-100 active:scale-95 md:hidden"
        >
          <Icon icon={Menu01Icon} className="size-5" />
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[min(20rem,88vw)] bg-canvas p-0">
        <SheetHeader className="border-b border-n-200 px-5 py-4">
          <SheetTitle asChild>
            <div>
              <BrandLogo size={24} />
            </div>
          </SheetTitle>
          <SheetDescription className="sr-only">Site navigation</SheetDescription>
        </SheetHeader>
        <nav aria-label="Mobile" className="px-3 py-3">
          <ul className="flex flex-col">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-12 items-center justify-between rounded-lg px-3 text-h3 font-semibold text-ink hover:bg-n-100"
                >
                  {item.label}
                  <Icon icon={ArrowRight02Icon} className="size-4 text-n-400" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
