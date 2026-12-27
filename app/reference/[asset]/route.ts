import { readFile } from "node:fs/promises";
import path from "node:path";
export const dynamic = "force-static";
export function generateStaticParams() {
  return [{ asset: "swagger-ui.css" }, { asset: "swagger-ui-bundle.js" }];
}
export const dynamicParams = false;
export async function GET(
  _: Request,
  ctx: { params: Promise<{ asset: string }> },
) {
  const { asset } = await ctx.params;
  const css = asset === "swagger-ui.css";
  if (!css && asset !== "swagger-ui-bundle.js")
    return new Response(null, { status: 404 });
  const source = await readFile(
    path.join(
      process.cwd(),
      "node_modules",
      "swagger-ui-dist",
      css ? "swagger-ui.css" : "swagger-ui-bundle.js",
    ),
    "utf8",
  );
  return new Response(source, {
    headers: { "Content-Type": css ? "text/css" : "text/javascript" },
  });
}
