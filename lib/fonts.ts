import { Inter, JetBrains_Mono } from "next/font/google";
import { bebasNeue } from "./fontsDisplay";

// design.md §3: Bebas Neue (display), Inter as the fallback behind the system
// font (SF on Apple devices), JetBrains Mono (labels and code). Outfit is
// dropped (D38).
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const fontVariables = [
  bebasNeue.variable,
  inter.variable,
  jetbrainsMono.variable,
].join(" ");
