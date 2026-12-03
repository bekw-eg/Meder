import type { ReactNode } from "react";
import type { CommunicatorItem } from "@/lib/communicator";

/**
 * Пиктограммы коммуникатора — свои, в стиле иконок Meder (контур, круглые
 * концы, сетка 24×24). Без мелких деталей: их показывают с расстояния.
 */
const PATHS: Record<CommunicatorItem, ReactNode> = {
  // Больно: лицо с зажмуренными глазами, грустный рот, «вспышка» боли.
  pain: (
    <>
      <circle cx="11" cy="13.5" r="7.5" />
      <path d="m7.5 11 2 1.2-2 1.2M14.5 11l-2 1.2 2 1.2" />
      <path d="M8.5 18q2.5-2.2 5 0" />
      <path d="M18.5 4.5 20 3M20 7.5h2M16.5 3V1.5" />
    </>
  ),
  // Хочу пить: стакан с водой и трубочкой.
  drink: (
    <>
      <path d="M6 5h12l-1.5 15a2 2 0 0 1-2 1.8h-5a2 2 0 0 1-2-1.8z" />
      <path d="M6.8 11h10.4" />
      <path d="m15 1.5-1.5 7" />
    </>
  ),
  // Туалет: унитаз сбоку.
  toilet: (
    <>
      <rect x="5" y="2.5" width="5" height="8" rx="1" />
      <path d="M4 10.5h15a1 1 0 0 1 1 1 6.5 6.5 0 0 1-6.5 6.5h-3A6.5 6.5 0 0 1 4 11.5z" />
      <path d="m9 18-.5 3.5h6L14 18" />
    </>
  ),
  // Домой: дом с дверью.
  home: (
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v10.5h13V10" />
      <path d="M10 20.5V15h4v5.5" />
    </>
  ),
  // Мама / папа: взрослый и ребёнок.
  parent: (
    <>
      <circle cx="8.5" cy="5.5" r="2.5" />
      <path d="M4.5 21v-6.5a4 4 0 0 1 8 0V21" />
      <circle cx="17" cy="10.5" r="2" />
      <path d="M14.5 21v-3.5a2.5 2.5 0 0 1 5 0V21" />
    </>
  ),
  // Слишком шумно: динамик с волнами.
  loud: (
    <>
      <path d="M3.5 9.5h3l5-4v13l-5-4h-3z" />
      <path d="M15 9.5a3.5 3.5 0 0 1 0 5" />
      <path d="M17.8 7a7 7 0 0 1 0 10" />
      <path d="M20.5 4.5a10.5 10.5 0 0 1 0 15" />
    </>
  ),
  // Хочу выйти: дверь и стрелка наружу.
  exit: (
    <>
      <path d="M11 21H4V3h7v4M11 17v4M9 12h12m-4-4 4 4-4 4" />
    </>
  ),
  // Страшно: широко открытые глаза и рот.
  scared: (
    <>
      <circle cx="12" cy="12.5" r="8.5" />
      <circle cx="9" cy="11" r="1.3" />
      <circle cx="15" cy="11" r="1.3" />
      <path d="m7 7.5 2.5-1M17 7.5l-2.5-1" />
      <ellipse cx="12" cy="16.5" rx="1.8" ry="2.2" />
    </>
  ),
  // Устал: закрытые глаза и «z».
  tired: (
    <>
      <circle cx="11" cy="13.5" r="7.5" />
      <path d="M7.5 12q1.5 1.2 3 0M12.5 12q1.5 1.2 3 0" />
      <path d="M9.5 17h3" />
      <path d="M17.5 2h3.5l-3.5 4h3.5" />
    </>
  ),
  yes: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m7.8 12.4 2.8 2.8 5.6-6" />
    </>
  ),
  no: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m9 9 6 6M15 9l-6 6" />
    </>
  ),
  // Подожди: песочные часы.
  wait: (
    <>
      <path d="M6.5 2.5h11M6.5 21.5h11" />
      <path d="M8 2.5V5a4 4 0 0 0 1.5 3.1L12 12l2.5-3.9A4 4 0 0 0 16 5V2.5" />
      <path d="M8 21.5V19a4 4 0 0 1 1.5-3.1L12 12l2.5 3.9A4 4 0 0 1 16 19v2.5" />
    </>
  ),
  // Помогите: спасательный круг.
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
      <path d="m5.6 5.6 3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6" />
    </>
  ),
};

export function CommunicatorIcon({ item, className = "size-12" }: { item: CommunicatorItem; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {PATHS[item]}
    </svg>
  );
}
