import Image from "./opengraph-image";

// X reads twitter:image first, and the root layout sets the generic one, so terminal pages override
// it with the same card. Next.js needs these route settings written here, not re-exported.
export const alt = "Zolva Terminal: the Vol Trend regime and Zolva's agents on a Lighter perp";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default Image;
