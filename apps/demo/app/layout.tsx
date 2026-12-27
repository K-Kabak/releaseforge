import type { ReactNode } from "react";
import "./store.css";
export const metadata = { title: "Orbit Store · ReleaseForge SDK" };
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
