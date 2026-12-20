const paths = {
  refresh: "M20 5v5h-5m-11 9v-5h5M20 10a8 8 0 0 0-15-2m-1 6a8 8 0 0 0 15 2",
  jacket: "M9 3h6l1 2 4 3 2 11-4 1-2-9v10H8V11L6 20l-4-1L4 8l4-3 1-2ZM8 5l4 4 4-4m-4 4v12",
  tag: "M3 4a1 1 0 0 1 1-1h8l9 9-9 9-9-9zM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
  band: "M7 7l1-5h8l1 5m0 10-1 5H8l-1-5M5 10q0-3 3-3h8q3 0 3 3v4q0 3-3 3H8q-3 0-3-3zM9 12h6m-3-3v6",
  bag: "M9 5V4a3 2 0 0 1 6 0v1M4 12a8 7 0 0 1 16 0v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 21v-6a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6M10 9h4",
  speaker: "M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v6m4-6v6",
  chat: "M6 18H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-6 4ZM7 9h10M7 13h6",
  home: "m2 11 10-9 10 9M5 9v12h14V9m-10 12v-7h6v7",
  globe: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20Z",
  check: "m5 12 4 4L19 6",
  down: "m6 9 6 6 6-6",
  right: "M4 12h16m-7-7 7 7-7 7",
  close: "m6 6 12 12M6 18 18 6",
  plus: "M5 12h14M12 5v14",
  heart: "M12 21 3.7 12A5.6 5.6 0 1 1 12 4.8 5.6 5.6 0 1 1 20.3 12Z",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  person: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0",
  qr: "M3 3h7v7H3zM3 14h7v7H3zM14 3h7v7h-7zM14 14h3v3h4m-7 4h3m4 0h.1M21 14h.1",
  pencil: "m4 16 12-12a3 3 0 0 1 4 4L8 20l-5 1Zm10-10 4 4",
  send: "M21 3 2 10l8 4 4 8 7-19ZM10 14 21 3",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  eye: "M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  exit: "M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5",
  shield: "M12 2 3 6v5q0 7 9 11 9-4 9-11V6Zm-4 10 3 3 5-6",
};
export function Icon({ name, className = "size-5" }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
