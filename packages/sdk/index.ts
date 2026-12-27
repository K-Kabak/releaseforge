export type Context = {
  userId: string;
  attributes?: Record<string, string | boolean | number>;
};
export interface Decision {
  value: boolean;
  variant?: string | null;
  reason: string;
  version: number | null;
  matchedRuleId: string | null;
}
export interface ClientOptions {
  baseUrl: string;
  key: string;
  timeoutMs?: number;
  transport?: typeof fetch;
}
export class ReleaseForge {
  private readonly options: ClientOptions;
  constructor(options: ClientOptions) {
    if (typeof window !== "undefined")
      throw new Error("Use ReleaseForge only on your server");
    const url = new URL(options.baseUrl);
    if (
      url.protocol !== "https:" &&
      !(
        url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname)
      )
    )
      throw new Error("HTTPS required");
    this.options = options;
  }
  async batch(
    defaults: Record<string, boolean>,
    context: Context,
  ): Promise<Record<string, Decision>> {
    const keys = Object.keys(defaults);
    const fallback = (reason: string) =>
      Object.fromEntries(
        keys.map((key) => [
          key,
          { value: defaults[key], version: null, reason, matchedRuleId: null },
        ]),
      );
    if (!keys.length || keys.length > 50 || !this.options.key)
      return fallback("INVALID_REQUEST");
    const signal = AbortSignal.timeout(this.options.timeoutMs ?? 1500);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await (this.options.transport ?? fetch)(
          new URL("/api/v1/evaluate/batch", this.options.baseUrl),
          {
            method: "POST",
            headers: {
              Authorization: "Bearer " + this.options.key,
              "Content-Type": "application/json",
            },
            redirect: "error",
            cache: "no-store",
            signal,
            body: JSON.stringify({ keys, context }),
          },
        );
        if (!response.ok) {
          if (!attempt && [502, 503, 504].includes(response.status)) continue;
          return fallback("HTTP_" + response.status);
        }
        const body = await response.json();
        return Object.fromEntries(
          keys.map((key) => {
            const item = body?.[key];
            if (
              typeof item?.value === "boolean" &&
              (item.variant == null || typeof item.variant === "string") &&
              Number.isInteger(item.version) &&
              typeof item.reason === "string" &&
              (item.matchedRuleId === null ||
                typeof item.matchedRuleId === "string")
            )
              return [key, item];
            return [
              key,
              {
                value: defaults[key],
                version: null,
                reason:
                  item?.reason === "NOT_FOUND"
                    ? "NOT_FOUND"
                    : "INVALID_RESPONSE",
                matchedRuleId: null,
              },
            ];
          }),
        );
      } catch {
        if (signal.aborted) return fallback("TIMEOUT");
        if (attempt) return fallback("NETWORK_ERROR");
      }
    }
    return fallback("NETWORK_ERROR");
  }
  async evaluate(
    key: string,
    context: Context,
    fallback: boolean,
  ): Promise<Decision> {
    return (await this.batch({ [key]: fallback }, context))[key];
  }
  async variant(key: string, context: Context, fallback: string) {
    const item = await this.evaluate(key, context, false);
    return item.value && item.variant ? item.variant : fallback;
  }
  async boolean(key: string, context: Context, fallback: boolean) {
    return (await this.evaluate(key, context, fallback)).value;
  }
}
