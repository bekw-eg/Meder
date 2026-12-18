import Image from "next/image";
import Link from "next/link";

type LogoProps = {
  variant?: "full" | "icon";
  theme?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  className?: string;
};

const heights = { sm: 24, md: 32, lg: 40 };

export function Logo({ variant = "full", theme = "light", size = "md", className = "" }: LogoProps) {
  const icon = variant === "icon";
  const height = heights[size];
  return (
    <Image
      unoptimized
      loading="eager"
      src={`/logo${icon ? "-icon" : ""}${theme === "dark" ? "-white" : ""}.svg`}
      alt="Meder"
      width={icon ? height : Math.round(height * 260 / 64)}
      height={height}
      className={`shrink-0 object-contain ${className}`}
    />
  );
}

export function Brand({ href = "/", suffix }: { href?: string; suffix?: string }) {
  return (
    <Link href={href} className="brand">
      <Logo className="w-27 sm:w-33" />
      {suffix && <span className="sr-only">{suffix}</span>}
    </Link>
  );
}
