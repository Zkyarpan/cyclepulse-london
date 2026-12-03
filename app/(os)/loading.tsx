import { BrandLoader } from "@/components/brand/brand-logo";

export default function Loading() {
  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <BrandLoader label="Loading" />
    </div>
  );
}
