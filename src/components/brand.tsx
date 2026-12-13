import Link from "next/link";

export function Mark({ className = "size-8" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className={`shrink-0 ${className}`}>
      <path fill="#087568" d="M14 4Q20-2 26 4L36 14Q42 20 36 26L26 36Q20 42 14 36L4 26Q-2 20 4 14Z" />
      <path fill="#aff2ce" d="M16 18V12a4 4 0 0 1 8 0v6h5a3 3 0 0 1 0 6H11a3 3 0 0 1 0-6Z"/>
      <path fill="white" d="M20 31 10 21c-5-6 3-14 9-8l1 1 1-1c6-6 14 2 9 8Z"/>
      <path d="M20 17v8m-4-4h8" stroke="#087568" strokeWidth="2.8" strokeLinecap="round"/>
    </svg>
  );
}

export function Brand({ href = "/", suffix }: { href?: string; suffix?: string }) {
  return (
    <Link href={href} className="brand font-display">
      <Mark className="size-8 sm:size-10" />Meder{suffix && <span className="sr-only">{suffix}</span>}
    </Link>
  );
}
