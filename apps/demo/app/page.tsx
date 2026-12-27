import { cookies } from "next/headers";
import { ReleaseForge } from "@releaseforge/sdk";
const catalog = [
  ["Lunar desk lamp", "89", "◒"],
  ["Arc clock", "42", "◷"],
  ["Wave speaker", "125", "▤"],
];
export default async function Shop({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const q = await searchParams;
  const key = (await cookies()).get("orbit")?.value || process.env.SDK_KEY;
  const baseUrl = process.env.APP_URL || "http://localhost:3000";
  if (!key)
    return (
      <main>
        <h1>Orbit Store</h1>
        <a href={baseUrl + "/demo"}>Start a private ReleaseForge demo</a>
      </main>
    );
  const userId = String(q.user || "alice").slice(0, 80);
  const plan = q.plan === "pro" ? "pro" : "basic";
  const sdk = new ReleaseForge({ key, baseUrl });
  const flags = await sdk.batch(
    {
      "express-checkout": false,
      "summer-sale": false,
      "smart-search": false,
      "pro-perks": false,
    },
    { userId, attributes: { plan } },
  );
  const express = flags["express-checkout"].value;
  const pro = flags["pro-perks"].value;
  const search = flags["smart-search"].value;
  const items = catalog.filter(([item]) =>
    item.toLowerCase().includes(String(q.search || "").toLowerCase()),
  );
  return (
    <main>
      <header>
        ◍ Orbit Store <small>SDK DEMO</small>
      </header>
      <form>
        <label>
          Shopper <input name="user" defaultValue={userId} />
        </label>
        <label>
          Plan{" "}
          <select name="plan" defaultValue={plan}>
            <option value="basic">Basic</option>
            <option value="pro">Pro</option>
          </select>
        </label>
        <input
          aria-label="Product search"
          name="search"
          defaultValue={q.search}
          list={search ? "items" : undefined}
          placeholder={search ? "Predictive search" : "Search catalog"}
        />
        {search && (
          <datalist id="items">
            {catalog.map(([item]) => (
              <option key={item}>{item}</option>
            ))}
          </datalist>
        )}
        <button>Refresh store</button>
      </form>
      {flags["summer-sale"].value && (
        <aside>Summer sale · Save 20% on all desk essentials</aside>
      )}
      <h1>Small objects for a better desk.</h1>
      <section>
        {items.map(([item, price, shape]) => (
          <article key={item}>
            <b>{shape}</b>
            {item} · $
            {flags["summer-sale"].value
              ? (Number(price) * 0.8).toFixed(2)
              : price}
            <details>
              <summary>
                {express ? "Express checkout" : "Standard checkout"}
              </summary>
              {express
                ? "Review and confirm in one step"
                : "Step 1 of 3 · Delivery details"}
              <p>{pro ? "Pro · Free shipping" : "Standard shipping · $5"}</p>
            </details>
          </article>
        ))}
      </section>
      {!items.length && <p>No products match your search.</p>}
      <h2>Server decisions</h2>
      {Object.entries(flags).map(([k, d]) => (
        <footer key={k}>
          <code>{k}</code>
          <span>
            {String(d.value)} · {d.reason}{" "}
            {d.version ? "v" + d.version : "· fallback"}
          </span>
        </footer>
      ))}
    </main>
  );
}
