/**
 * Shared pieces of the share cards (Open Graph and X images): colors, the logo, Inter and the brand row.
 * Used by the agent card (app/(app)/agents/[id]/opengraph-image.tsx) and the terminal card
 * (app/(app)/trade/[market]/opengraph-image.tsx). Design: assets/brand/share-mockup.html.
 */

export const COLORS = {
  bg: "#121116",
  text: "#f6f7f4",
  muted: "rgba(246, 247, 244, 0.6)",
  faint: "rgba(246, 247, 244, 0.45)",
  gain: "#2fcf78",
  loss: "#ff7a45",
  purple: "#9a91ff",
  hold: "#77757f",
};

export const BACKGROUND =
  "radial-gradient(70% 90% at 100% 100%, rgba(128, 117, 255, 0.45) 0%, rgba(128, 117, 255, 0) 70%), radial-gradient(50% 60% at 0% 0%, rgba(152, 150, 255, 0.18) 0%, rgba(152, 150, 255, 0) 70%)";

/** public/icon.svg, inlined so the card needs no request back to the site. */
export const LOGO = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjI1LjA3IDI1LjgyIDk1MC4zNiA5NTAuMzYiPgo8ZGVmcz4KPGxpbmVhckdyYWRpZW50IGlkPSJnIiB4MT0iMCIgeTE9IjAiIHgyPSIxIiB5Mj0iMSI+PHN0b3Agb2Zmc2V0PSIwIiBzdG9wLWNvbG9yPSIjMTUxMDNhIi8+PHN0b3Agb2Zmc2V0PSIwLjUiIHN0b3AtY29sb3I9IiMyZTI0OTAiLz48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiM2YTVlZjUiLz48L2xpbmVhckdyYWRpZW50Pgo8cmFkaWFsR3JhZGllbnQgaWQ9Imdsb3ciIGN4PSIxIiBjeT0iMSIgcj0iMS4yIj48c3RvcCBvZmZzZXQ9IjAiIHN0b3AtY29sb3I9IiM5ODk2ZmYiLz48c3RvcCBvZmZzZXQ9IjAuNDUiIHN0b3AtY29sb3I9IiM5ODk2ZmYiIHN0b3Atb3BhY2l0eT0iMCIvPjwvcmFkaWFsR3JhZGllbnQ+CjwvZGVmcz4KPHJlY3QgeD0iMjUuMDciIHk9IjI1LjgyIiB3aWR0aD0iOTUwLjM2IiBoZWlnaHQ9Ijk1MC4zNiIgcng9IjIwOS4wOCIgZmlsbD0idXJsKCNnKSIvPgo8cmVjdCB4PSIyNS4wNyIgeT0iMjUuODIiIHdpZHRoPSI5NTAuMzYiIGhlaWdodD0iOTUwLjM2IiByeD0iMjA5LjA4IiBmaWxsPSJ1cmwoI2dsb3cpIi8+CjxwYXRoIGQ9Ik04MDEuMzc2IDM3MS4zNzNMNzE4LjM3NiAyODguMzczQzcxMi4zNzQgMjgyLjM3MSA3MDQuMjM1IDI3OSA2OTUuNzQ4IDI3OUgzMDguMjU4QzI5OS43NzEgMjc5IDI5MS42MzIgMjgyLjM3MSAyODUuNjMgMjg4LjM3M0wyMDEuMTMgMzcyLjg3M0MxODguNjM0IDM4NS4zNjkgMTg4LjYzNCA0MDUuNjMxIDIwMS4xMyA0MTguMTI3TDI1OS4zNzYgNDc2LjM3M0MyNzEuODcyIDQ4OC44NjkgMjcxLjg3MiA1MDkuMTMxIDI1OS4zNzYgNTIxLjYyN0wxOTkuMTMgNTgxLjg3M0MxODYuNjM0IDU5NC4zNjkgMTg2LjYzNCA2MTQuNjMxIDE5OS4xMyA2MjcuMTI3TDI4NS42MyA3MTMuNjI3QzI5MS42MzIgNzE5LjYyOSAyOTkuNzcxIDcyMyAzMDguMjU4IDcyM0g2OTQuNzQ4QzcwMy4yMzUgNzIzIDcxMS4zNzQgNzE5LjYyOSA3MTcuMzc2IDcxMy42MjdMODAxLjM3NiA2MjkuNjI3QzgxMy44NzIgNjE3LjEzMSA4MTMuODcyIDU5Ni44NjkgODAxLjM3NiA1ODQuMzczTDc0MC4xMyA1MjMuMTI3QzcyNy42MzQgNTEwLjYzMSA3MjcuNjM0IDQ5MC4zNjkgNzQwLjEzIDQ3Ny44NzNMODAxLjM3NiA0MTYuNjI3QzgxMy44NzIgNDA0LjEzMSA4MTMuODcyIDM4My44NjkgODAxLjM3NiAzNzEuMzczWiBNMzA2LjMxNyAzMTEuNjg2TDI1NC4wNzQgMzYzLjkyOUMyNDcuNzc0IDM3MC4yMjkgMjUyLjIzNiAzODEgMjYxLjE0NSAzODFINDAyLjM3NkM0MTYuNjMgMzgxIDQyMy43NjkgMzk4LjIzNCA0MTMuNjg5IDQwOC4zMTRMMjMwLjk3IDU5MS4wMzNDMjI0LjQ3MiA1OTcuNTMxIDIyNC43NyA2MDguMTU0IDIzMS42MjMgNjE0LjI3N0wzMDEuNzI0IDY3Ni45MjFDMzA4LjA1MyA2ODIuNTc3IDMxNy42OTcgNjgyLjMwNiAzMjMuNjk5IDY3Ni4zMDRMNjY1LjY4OSAzMzQuMzE0QzY3NS43NjkgMzI0LjIzNCA2NjguNjMgMzA3IDY1NC4zNzYgMzA3SDMxNy42M0MzMTMuMzg3IDMwNyAzMDkuMzE3IDMwOC42ODYgMzA2LjMxNyAzMTEuNjg2WiIgZmlsbC1ydWxlPSJldmVub2RkIiBmaWxsPSIjZmZmZmZmIi8+Cjwvc3ZnPgo=";

// Inter from Google Fonts (TTF, which the renderer needs), fetched once per Worker instance.
// If it fails, the card still renders in the renderer's built in font.
let fonts: Promise<{ name: string; data: ArrayBuffer; weight: 500 | 700; style: "normal" }[]> | null = null;

async function loadFont(weight: 500 | 700): Promise<ArrayBuffer> {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Inter:wght@${weight}`)).text();
  const url = css.match(/src: url\((https:[^)]+\.ttf)\)/)?.[1];
  if (!url) throw new Error("Inter TTF not found in the Google Fonts CSS");
  return (await fetch(url)).arrayBuffer();
}

export function interFonts() {
  fonts ??= Promise.all([loadFont(500), loadFont(700)])
    .then(([medium, bold]) => [
      { name: "Inter", data: medium, weight: 500 as const, style: "normal" as const },
      { name: "Inter", data: bold, weight: 700 as const, style: "normal" as const },
    ])
    .catch((error) => {
      console.error("Share card font failed", error);
      fonts = null;
      return [];
    });
  return fonts;
}

export const tone = (value: number) => (value > 0.005 ? COLORS.gain : value < -0.005 ? COLORS.loss : COLORS.text);

export function Brand({ size: logoSize = 48 }: { size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: logoSize * 0.625, fontWeight: 700, letterSpacing: "-0.03em" }}>
      <img src={LOGO} width={logoSize} height={logoSize} alt="" />
      Zolva
    </div>
  );
}
