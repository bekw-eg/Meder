import { ImageResponse } from "next/og";

export const alt = "Meder — QR-карточка экстренной помощи";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const COPY = {
  ru: {
    badge: "ЭКСТРЕННАЯ КАРТОЧКА",
    title: "Meder",
    headline: "QR-карточка, которая говорит за человека, когда он не может",
    subtitle: "Инструкция помощи, звонок родителю и ПИН для медика — без установки приложения.",
    pills: ["Без слежки", "RU · KK · EN", "103 / 112"],
    cardName: "Арман · 2017",
    cardHint: "Аутизм · спокойный голос",
    cardCta: "Позвонить маме",
  },
  latin: {
    badge: "EMERGENCY CARD",
    title: "Meder",
    headline: "A QR card that speaks when a person cannot",
    subtitle: "Help instructions, parent call and medic PIN — no app installation needed.",
    pills: ["No tracking", "RU · KK · EN", "103 / 112"],
    cardName: "Arman · 2017",
    cardHint: "Autism · calm voice",
    cardCta: "Call mom",
  },
} as const;

async function loadOnestFont(weight: 500 | 700, text: string): Promise<ArrayBuffer | null> {
  try {
    const url = `https://fonts.googleapis.com/css2?family=Onest:wght@${weight}&text=${encodeURIComponent(text)}`;
    const cssRes = await fetch(url, {
      headers: {
        // Older UA instructs Google Fonts to return TrueType (.ttf) compatible with Satori.
        "User-Agent": "Mozilla/5.0 (compatible; Satori/0.10)",
      },
      cache: "force-cache",
    });
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = css.match(/src:\s*url\(([^)]+)\)\s*format\(['"]?(?:truetype|opentype)['"]?\)/i);
    const fontUrl = match?.[1]?.replace(/^['"]|['"]$/g, "");
    if (!fontUrl) return null;
    const fontRes = await fetch(fontUrl, { cache: "force-cache" });
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

export default async function OpenGraphImage() {
  const allRuText = [
    COPY.ru.badge,
    COPY.ru.title,
    COPY.ru.headline,
    COPY.ru.subtitle,
    ...COPY.ru.pills,
    COPY.ru.cardName,
    COPY.ru.cardHint,
    COPY.ru.cardCta,
  ].join("");

  const [regularFont, boldFont] = await Promise.all([
    loadOnestFont(500, allRuText),
    loadOnestFont(700, allRuText),
  ]);

  const hasCyrillicFont = Boolean(regularFont && boldFont);
  const text = hasCyrillicFont ? COPY.ru : COPY.latin;
  const fontFamily = hasCyrillicFont ? '"Onest"' : "sans-serif";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          background: "#F8F6F1",
          color: "#13222B",
          padding: "56px 64px",
          fontFamily,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "650px",
            gap: "24px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                background: "#165B75",
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 700,
              }}
            >
              +
            </div>
            <span style={{ fontSize: "34px", fontWeight: 700, letterSpacing: "-0.02em" }}>
              {text.title}
            </span>
          </div>

          <div
            style={{
              fontSize: "46px",
              fontWeight: 700,
              lineHeight: 1.15,
              letterSpacing: "-0.02em",
              color: "#13222B",
            }}
          >
            {text.headline}
          </div>

          <div
            style={{
              fontSize: "24px",
              fontWeight: 500,
              lineHeight: 1.4,
              color: "#43535E",
            }}
          >
            {text.subtitle}
          </div>

          <div style={{ display: "flex", gap: "12px", marginTop: "8px" }}>
            {text.pills.map((pill) => (
              <div
                key={pill}
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "10px 18px",
                  borderRadius: "999px",
                  background: "#E2F4EB",
                  border: "1.5px solid #B7DEC9",
                  color: "#13222B",
                  fontSize: "20px",
                  fontWeight: 700,
                }}
              >
                {pill}
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "360px",
            background: "#FFFFFF",
            borderRadius: "24px",
            border: "2px solid #D8DFE4",
            padding: "28px",
            gap: "18px",
            boxShadow: "0 18px 40px rgba(19, 34, 43, 0.08)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              alignSelf: "flex-start",
              padding: "6px 14px",
              borderRadius: "999px",
              background: "#FDECEC",
              color: "#B42318",
              fontSize: "14px",
              fontWeight: 700,
            }}
          >
            {text.badge}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <div style={{ fontSize: "30px", fontWeight: 700, color: "#13222B" }}>
              {text.cardName}
            </div>
            <div style={{ fontSize: "20px", fontWeight: 500, color: "#43535E" }}>
              {text.cardHint}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#F8F6F1",
              borderRadius: "16px",
              border: "1.5px solid #D8DFE4",
              padding: "20px",
            }}
          >
            <svg width="132" height="132" viewBox="0 0 120 120" fill="#13222B">
              <rect x="6" y="6" width="36" height="36" rx="5" fill="none" stroke="#13222B" strokeWidth="7" />
              <rect x="17" y="17" width="14" height="14" rx="2" />
              <rect x="78" y="6" width="36" height="36" rx="5" fill="none" stroke="#13222B" strokeWidth="7" />
              <rect x="89" y="17" width="14" height="14" rx="2" />
              <rect x="6" y="78" width="36" height="36" rx="5" fill="none" stroke="#13222B" strokeWidth="7" />
              <rect x="17" y="89" width="14" height="14" rx="2" />
              <rect x="52" y="10" width="10" height="10" rx="2" />
              <rect x="52" y="28" width="16" height="10" rx="2" />
              <rect x="10" y="52" width="14" height="10" rx="2" />
              <rect x="34" y="52" width="10" height="14" rx="2" />
              <rect x="52" y="48" width="16" height="16" rx="3" fill="#165B75" />
              <rect x="78" y="52" width="12" height="10" rx="2" />
              <rect x="98" y="52" width="14" height="16" rx="2" />
              <rect x="52" y="74" width="10" height="14" rx="2" />
              <rect x="70" y="74" width="16" height="10" rx="2" />
              <rect x="96" y="78" width="16" height="14" rx="2" />
              <rect x="52" y="96" width="18" height="14" rx="2" />
              <rect x="78" y="96" width="12" height="14" rx="2" />
              <rect x="98" y="100" width="14" height="10" rx="2" />
            </svg>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "14px 20px",
              borderRadius: "999px",
              background: "#C42828",
              color: "#FFFFFF",
              fontSize: "20px",
              fontWeight: 700,
            }}
          >
            {text.cardCta}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts:
        regularFont && boldFont
          ? [
              { name: "Onest", data: regularFont, weight: 500, style: "normal" },
              { name: "Onest", data: boldFont, weight: 700, style: "normal" },
            ]
          : undefined,
    },
  );
}
