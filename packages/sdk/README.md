# ReleaseForge server client

Use Node.js 24+ and ESM. Build a tarball from the source checkout with `pnpm --filter ./packages/sdk pack`. Install that tarball in the consuming service. Store SDK_KEY on the server. Never include a key in client JavaScript.

```ts
import { ReleaseForge } from "@releaseforge/sdk";
const client = new ReleaseForge({
  baseUrl: process.env.APP_URL!,
  key: process.env.SDK_KEY!,
  timeoutMs: 1500,
});
const result = await client.batch(
  { "express-checkout": false, "summer-sale": false },
  { userId: "alice", attributes: { plan: "pro" } },
);
console.log(result["express-checkout"].reason);
```

Pass a fallback for every key. An emergency stop returns false when reachable. During outages the SDK uses your fallback. A retry can record another evaluation if the first response was lost. Browser keys and offline polling are unsupported.
