import "./style.css";
import type { ReactNode } from "react";
export const metadata = {
  title: "ReleaseForge",
  description: "Feature flags and progressive delivery for engineering teams.",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
