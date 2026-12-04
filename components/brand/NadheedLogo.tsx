"use client";

import Image from "next/image";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { cn } from "@/lib/utils";

export type NadheedLogoVariant = "sidebar" | "login" | "compact";

export interface NadheedLogoProps {
  variant?: NadheedLogoVariant;
  className?: string;
}

const LOGO_INTRINSIC_WIDTH = 2047;
const LOGO_INTRINSIC_HEIGHT = 758;

const variantStyles: Record<
  NadheedLogoVariant,
  { wrapper: string; image: string }
> = {
  sidebar: {
    wrapper:
      "inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-white via-slate-50 to-slate-100/95 px-2.5 py-1 ring-1 ring-white/80 shadow-[0_2px_10px_rgba(0,0,0,0.3)]",
    image: "h-9 w-auto max-w-[132px] object-contain select-none",
  },
  login: {
    wrapper: "inline-flex shrink-0 items-center justify-center",
    image:
      "h-14 sm:h-16 w-auto max-w-[216px] object-contain select-none drop-shadow-[0_2px_6px_rgba(15,23,42,0.10)]",
  },
  compact: {
    wrapper: "inline-flex shrink-0 items-center justify-center",
    image:
      "h-7 w-auto max-w-[96px] object-contain select-none drop-shadow-[0_1px_2px_rgba(15,23,42,0.08)]",
  },
};

export function NadheedLogo({
  variant = "sidebar",
  className,
}: NadheedLogoProps) {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const src = isAr ? "/brand/nadheed-logo-ar.png" : "/brand/nadheed-logo-en.png";
  const alt = isAr ? "نضيد CRM" : "NadheedCRM";
  const styles = variantStyles[variant];

  return (
    <span className={cn(styles.wrapper, className)}>
      <Image
        src={src}
        alt={alt}
        width={LOGO_INTRINSIC_WIDTH}
        height={LOGO_INTRINSIC_HEIGHT}
        priority={variant !== "compact"}
        unoptimized
        draggable={false}
        className={styles.image}
      />
    </span>
  );
}

export default NadheedLogo;
