import { Bebas_Neue } from "next/font/google";

// The display font every site uses (design.md §3), in a file of its own so Community can
// load it without the other sites' text fonts (§13.76).
export const bebasNeue = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas-neue",
  display: "swap",
});
