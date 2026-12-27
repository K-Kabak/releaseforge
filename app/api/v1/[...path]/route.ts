import { rotatePassword } from "../../../../lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  digest,
  fail,
  limit,
  transaction,
  uuid,
  name,
} from "../../../../lib/db";
import {
  access,
  authenticate,
  identity,
  createOrg,
  changeMember,
} from "../../../../lib/auth";
import {
  change,
  decide,
  environment,
  keySchema,
  project,
  sdk,
} from "../../../../lib/delivery";
import { workspace } from "../../../../lib/workspace";
import { demo, handoff, redeem } from "../../../../lib/demo";
import { contextSchema } from "@releaseforge/engine";
const cookie =
  process.env.NODE_ENV === "production" &&
  process.env.APP_URL?.startsWith("https:")
    ? "__Host-rf"
    : "rf";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
async function handle(
  request: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const { path } = await ctx.params;
  const route = path.join("/");
  const post = request.method === "POST";
  const ip = process.env.VERCEL
    ? request.headers.get("x-real-ip") || "unknown"
    : "local";
  const secret = request.cookies.get(cookie)?.value || "";
  let session: string | undefined;
  try {
    const evaluation = route === "evaluate" || route === "evaluate/batch";
    const credential = request.headers
      .get("authorization")
      ?.match(/^Bearer (rf_[\w-]{43})$/)?.[1];
    if (evaluation && !credential) fail(401, "SDK key required");
    if (
      post &&
      !evaluation &&
      route !== "redeem" &&
      request.headers.get("origin") !==
        (process.env.APP_URL || "http://localhost:3000")
    )
      fail(403, "Invalid origin");
    if (
      post &&
      !request.headers.get("content-type")?.startsWith("application/json")
    )
      fail(415, "JSON required");
    await limit(
      evaluation ? "sdk:" + ip : "console:" + ip,
      evaluation ? 1200 : 300,
    );
    if (evaluation) await limit("key:" + credential, 600);
    if (["register", "login", "demo"].includes(route))
      await limit("identity:" + ip, 15);
    let data: Record<string, unknown> = {};
    if (post) {
      const reader = request.body?.getReader();
      const parts: Uint8Array[] = [];
      let size = 0;
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 65536) {
          await reader.cancel();
          fail(413, "Request too large");
        }
        parts.push(value);
      }
      data = z
        .record(z.string(), z.unknown())
        .parse(JSON.parse(Buffer.concat(parts).toString()));
    }
    const result = await transaction(async (db) => {
      if (post && evaluation)
        return sdk(db, credential!, data, route === "evaluate/batch");
      if (post && route === "redeem")
        return redeem(db, z.string().length(43).parse(data.code));
      if (post && ["register", "login", "demo"].includes(route)) {
        session =
          route === "demo"
            ? await demo(db)
            : await authenticate(db, route === "register", data);
        return { ok: true };
      }
      const user = await identity(db, secret);
      if (!post && route === "workspace") {
        const q = request.nextUrl.searchParams;
        return {
          user,
          ...(await workspace(
            db,
            user.id,
            uuid.optional().parse(q.get("org") || undefined),
            uuid.optional().parse(q.get("env") || undefined),
            z.coerce
              .number()
              .int()
              .min(0)
              .max(10000)
              .parse(q.get("page") || 0),
          )),
        };
      }
      if (!post) fail(404, "Unknown endpoint");
      if (route === "password" && !user.demo) {
        await rotatePassword(db, user.id, data);
        session = "";
        return { ok: true };
      }
      if (route === "logout") {
        await db.query("DELETE FROM sessions WHERE digest=$1", [
          digest(secret),
        ]);
        session = "";
        return { ok: true };
      }
      if (route === "organizations" && !user.demo)
        return { id: await createOrg(db, user.id, name.parse(data.name)) };
      if (path[0] === "organizations" && path.length === 3) {
        const org = uuid.parse(path[1]);
        if (path[2] === "rename" && !user.demo) {
          await access(db, user.id, org, "ADMIN");
          await db.query("UPDATE orgs SET name=$1 WHERE id=$2", [
            name.parse(data.name),
            org,
          ]);
          return { ok: true };
        }
        if (path[2] === "members" && !user.demo) {
          await changeMember(db, user.id, org, data);
          return { ok: true };
        }
        if (path[2] === "projects") {
          await access(db, user.id, org, "ADMIN");
          return { id: await project(db, org, name.parse(data.name)) };
        }
      }
      if (path[0] === "environments" && path.length === 3) {
        const env = uuid.parse(path[1]);
        if (path[2] === "playground") {
          await environment(db, user.id, env);
          const key = keySchema.parse(data.key);
          return (
            await decide(
              db,
              env,
              [key],
              contextSchema.parse(data.context),
              false,
            )
          )[key];
        }
        if (path[2] === "handoff" && user.demo)
          return {
            code: await handoff(db, user.id, env),
            url: process.env.DEMO_URL || "http://localhost:3001",
          };
        return change(db, user.id, env, path[2], data);
      }
      fail(404, "Unknown endpoint");
    });
    if (
      evaluation &&
      result &&
      typeof result === "object" &&
      "invalidContext" in result &&
      result.invalidContext === true
    ) {
      return NextResponse.json(
        { error: "Invalid evaluation context" },
        { headers, status: 400 },
      );
    }
    const response = NextResponse.json(result, { headers });
    if (session !== undefined)
      response.cookies.set(cookie, session, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: cookie.startsWith("__Host"),
        maxAge: session ? 604800 : 0,
      });
    return response;
  } catch (e) {
    let status = 500,
      message = "Internal error";
    if (e instanceof z.ZodError || e instanceof SyntaxError) {
      status = 400;
      message =
        e instanceof z.ZodError ? e.issues[0]?.message : "Malformed JSON";
    } else if (
      e instanceof Error &&
      "status" in e &&
      typeof e.status === "number" &&
      e.status >= 400 &&
      e.status < 500
    ) {
      status = e.status;
      message = e.message;
    } else if (e instanceof Error && "code" in e && e.code === "23505") {
      status = 409;
      message = "Already exists";
    } else
      console.error(
        JSON.stringify({
          event: "request_failed",
          code:
            e instanceof Error &&
            "code" in e &&
            typeof e.code === "string" &&
            /^[A-Z0-9_]{3,48}$/.test(e.code)
              ? e.code
              : "UNCLASSIFIED",
          category:
            e instanceof Error
              ? [
                  "Tenant or user not found",
                  "Connection terminated",
                  "password authentication failed",
                  "timeout",
                  "certificate",
                  "ENOTFOUND",
                  "permission denied",
                  "ECONNREFUSED",
                  "does not exist",
                  "unsupported startup parameter",
                ].find((s) =>
                  e.message.toLowerCase().includes(s.toLowerCase()),
                ) || "other"
              : "other",
          error: e instanceof Error ? e.name : "unknown",
        }),
      );
    return NextResponse.json({ error: message }, { status, headers });
  }
}
export const GET = handle;
export const POST = handle;
