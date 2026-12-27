import { notFound } from "next/navigation";
import { Console } from "../console";
const routes = [
  "login",
  "register",
  "demo",
  "overview",
  "flags",
  "segments",
  "playground",
  "analytics",
  "audit",
  "settings",
  "team",
  "account",
  "integration",
  "projects",
];
export default async function Page({
  params,
}: {
  params: Promise<{ screen: string }>;
}) {
  const { screen } = await params;
  if (!routes.includes(screen)) notFound();
  return <Console screen={screen} />;
}
