export function Portrait() {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className="rounded-full">
      <rect width="100" height="100" fill="#ffdfaa"/>
      <path d="M10 105Q14 80 44 77h12q30 3 34 28" fill="#17877b"/>
      <path d="M23 87v13m52-13v13" stroke="#0b5549" strokeWidth="7"/>
      <path d="M41 69v10q8 11 18 0V68" fill="#db8652"/>
      <g fill="#f3ad77">
        <ellipse cx="50" cy="49" rx="30" ry="28"/>
        <circle cx="21" cy="52" r="7"/><circle cx="79" cy="52" r="7"/>
      </g>
      <path fill="#372d27" d="M20 52Q10 41 17 28q-1-9 10-11 8-13 21-9 12-8 21 5 15 1 15 18 6 10-5 20l-5-12Q61 38 56 26 42 41 24 38Z"/>
      <g fill="#392e2b">
        <ellipse cx="37" cy="49" rx="2.3" ry="3.5"/><ellipse cx="62" cy="49" rx="2.3" ry="3.5"/>
      </g>
      <path d="M43 62q7 7 14-1m-8-9-2 4h4M32 43q5-3 9-1m17 0q5-2 9 1" fill="none" stroke="#643d32" strokeWidth="2" strokeLinecap="round"/>
      <path d="M28 57h6m31 0h6" stroke="#e58861" strokeWidth="5" strokeLinecap="round"/>
      <path d="M20 47C16 0 83 0 80 47" stroke="#254d52" strokeWidth="5" fill="none"/>
      <path d="M17 44v12m66-12v12" stroke="#254d52" strokeWidth="13" strokeLinecap="round"/>
      <path d="M15 44v12m70-12v12" stroke="#67d5b6" strokeWidth="8" strokeLinecap="round"/>
    </svg>
  );
}

export function Landscape() {
  return (
    <svg aria-hidden className="landscape" viewBox="0 0 600 560" fill="none">
      <path fill="#c8eddf" d="M47 246C46 130 166 44 309 49 485 54 579 152 560 316c-17 151-129 199-287 193C113 503 45 416 47 246Z"/>
      <circle cx="446" cy="161" r="74" fill="#ffd28b"/>
      <path fill="#fffdf3" d="M398 196c8-12 20-15 31-11 5-29 54-38 65 0q30-6 38 11ZM72 197q8-14 26-10c3-30 47-28 51-3q23-4 30 13Z"/>
      <path fill="#96d9c2" d="M47 268c39-7 92-1 132 32l162-4c81-12 138-89 219-61 18 198-117 286-287 274C116 498 47 426 47 268Z"/>
      <path fill="#5ab99b" d="M80 403c180-154 295 3 474-51-36 136-191 168-301 156-86-6-143-47-173-105Z"/>
      <g strokeLinecap="round">
        <path stroke="#12675b" strokeWidth="5" d="M166 477Q120 369 53 327m99 114q-3-81-16-121m335 123q60-66 87-160"/>
        <path fill="#16796a" d="M108 381q-69-21-76-73 63 20 76 73Zm43 53q-63-54-127-29 50 46 127 29Zm-1-48q-42-54-12-99 35 34 12 99Zm350 16q-22-62 22-106 20 61-22 106Zm37-63q4-63 47-81 8 44-47 81Z"/>
        <path fill="#0e584e" d="M160 468q-60-44-101-16 34 33 101 16ZM96 372q-38-1-65-25 4 40 65 25Zm428 4q34-46 74-37-23 40-74 37Z"/>
        <path stroke="#097567" strokeDasharray="5 9" strokeWidth="2.8" d="M35 253c-52-61 56-67 55-3-1 46-86-10 34-27M405 67c86-77 111 35 70 14-31-17 36-55 94-3"/>
        <path stroke="#ec9448" strokeWidth="6" d="m101 84 15 15m-33 8 17 8m26-60 6 24"/>
      </g>
      <g fill="#087568">
        <path d="M531 85q0 20 19 20-19 0-19 21 0-21-20-21 20 0 20-20Zm-46 379q0 22 21 22-21 0-21 22 0-22-22-22 22 0 22-22Z"/>
        <circle cx="566" cy="134" r="5"/><circle cx="54" cy="158" r="5"/>
      </g>
    </svg>
  );
}

function MiniCode() {
  return (
    <path fill="none" stroke="#153d38" strokeWidth="3" d="M0 0h9v9H0zM16 0h9v9h-9zM0 16h9v9H0zM15 14h4v6h6v6m-11-3v4m11-14v3"/>
  );
}

export function Illustration({ kind }: { kind: "card" | "bag" | "scan" | "send" | "lock" }) {
  return (
    <svg viewBox="0 0 200 140" className="illustration" aria-hidden="true" fill="none">
      <ellipse cx="99" cy="124" rx="68" ry="7" fill="#173b32" opacity=".09" />
      <path fill="#087568" d="M32 20q0 14 13 14-13 0-13 14 0-14-13-14 13 0 13-14ZM174 87q0 10 10 10-10 0-10 10 0-10-10-10 10 0 10-10Z" />
      {kind === "card" && (
        <g transform="rotate(-9 100 75)">
          <rect x="33" y="38" width="132" height="84" rx="14" fill="#147969"/>
          <rect x="33" y="32" width="132" height="84" rx="14" fill="white" stroke="#245049" strokeWidth="2.5"/>
          <svg x="44" y="44" width="44" height="44" viewBox="0 0 44 44"><Portrait /></svg>
          <path stroke="#087568" strokeWidth="6" strokeLinecap="round" d="M100 55h46m-46 15h26M50 98h65"/>
          <g transform="rotate(40 146 77)">
            <rect x="138" y="25" width="17" height="64" rx="5" fill="#ffbe57" stroke="#694b36" strokeWidth="2"/>
            <path d="M138 37h17" stroke="#694b36" strokeWidth="4"/>
            <path fill="#483d32" d="M138 88h17l-9 17Z"/>
          </g>
        </g>
      )}
      {kind === "bag" && (
        <g stroke="#153d38" strokeWidth="3">
          <rect x="83" y="9" width="30" height="34" rx="14"/>
          <rect x="34" y="77" width="132" height="43" rx="14" fill="#0d7365"/>
          <path d="M49 68Q50 21 98 21t52 47v42q0 14-14 14H63q-14 0-14-14Z" fill="#2da893"/>
          <path d="M58 75q-2-43 40-43t42 43"/>
          <rect x="65" y="70" width="69" height="48" rx="10" fill="#ffbd5b"/>
          <path d="M65 84h69m-52 0v11"/>
          <g transform="rotate(11 143 82)">
            <rect x="120" y="59" width="46" height="46" rx="9" fill="white"/>
            <g transform="translate(130 69)"><MiniCode/></g>
          </g>
        </g>
      )}
      {kind === "scan" && (
        <g transform="rotate(9 100 70)">
          <rect x="63" y="10" width="72" height="118" rx="15" fill="#133d39"/>
          <rect x="68" y="15" width="62" height="108" rx="10" fill="white"/>
          <rect x="84" y="19" width="30" height="5" rx="3" fill="#133d39"/>
          <g transform="translate(82 46) scale(1.35)"><MiniCode/></g>
          <path stroke="#30bf97" strokeWidth="4" strokeLinecap="round" d="M52 66h96"/>
          <rect x="75" y="95" width="48" height="18" rx="9" fill="#0b7568"/>
          <circle cx="138" cy="37" r="22" fill="#ffca78"/>
          <path d="m127 37 7 7 14-15" stroke="#173d38" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
        </g>
      )}
      {kind === "send" && (
        <>
          <path d="M13 111q55 12 42-14c-15-25-50 29 42 11" stroke="#087568" strokeWidth="3" strokeDasharray="5 6"/>
          <path d="m37 66 134-48-29 103-55-39Z" fill="#23968a" stroke="#114f47" strokeWidth="3" strokeLinejoin="round"/>
          <path d="m87 82 70-52-57 61-13 25Z" fill="#fff"/>
          <path d="m87 116 13-25 14 10Z" fill="#0d5b52"/>
        </>
      )}
      {kind === "lock" && (
        <>
          <path d="M69 74V49a31 31 0 0 1 62 0v25" stroke="#1a544c" strokeWidth="14"/>
          <rect x="48" y="54" width="104" height="70" rx="19" fill="#ffca76" stroke="#193f3a" strokeWidth="3"/>
          <path d="M100 108 81 89C69 76 89 63 100 78c11-15 31-2 19 11Z" fill="#146f60"/>
        </>
      )}
    </svg>
  );
}
