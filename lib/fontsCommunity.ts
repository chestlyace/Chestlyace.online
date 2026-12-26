import { Caveat_Brush, Figtree } from "next/font/google";

// The Community site's two fonts (design.md §13.76): Figtree for text, Caveat Brush for
// handwriting. Bebas Neue is in lib/fonts.ts. Loaded only where the badge is drawn: that
// site and the admin's Community screens.
const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
});

const caveatBrush = Caveat_Brush({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-caveat-brush",
  display: "swap",
});

export const communityFontVariables = [
  figtree.variable,
  caveatBrush.variable,
].join(" ");
