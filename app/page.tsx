"use client";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Flag,
  GitBranch,
  History,
  Terminal,
} from "lucide-react";
import Link from "next/link";
import { Brand } from "./brand";
export default function Home() {
  const [percent, setPercent] = useState(35);
  return (
    <div className="landing">
      <header className="wrap">
        <Brand />
        <nav>
          <a href="#workflow">How it works</a>
          <a href="https://github.com/K-Kabak/releaseforge">
            GitHub <ArrowUpRight size={14} />
          </a>
        </nav>
        <aside>
          <Link href="/login">Log in</Link>
          <Link href="/register" className="primary">
            Get started <ArrowRight />
          </Link>
        </aside>
      </header>
      <main className="wrap">
        <section className="hero">
          <div>
            <p className="eyebrow">
              <span className="pulse" />
              Open-source feature management
            </p>
            <h1>
              Ship code.
              <br />
              Control the
              <br />
              <em>rollout.</em>
            </h1>
            <p className="lede">
              Release features to the right users, increase traffic gradually,
              and roll back in seconds.
            </p>
            <div className="actions">
              <Link className="primary" href="/demo">
                Explore live demo <ArrowRight />
              </Link>
              <Link href="/register" className="secondary">
                Create workspace
              </Link>
            </div>
          </div>
          <figure
            className="machine"
            aria-label="Interactive rollout illustration"
          >
            <div className="technical">
              <i />
              RF / 01 <span>ROLLOUT SIMULATOR</span>
            </div>
            <svg viewBox="0 0 500 345" aria-hidden="true">
              <defs>
                <pattern
                  id="grid"
                  width="36"
                  height="20"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M0 10 18 0 36 10 18 20Z"
                    fill="none"
                    stroke="#deded7"
                    strokeWidth=".7"
                  />
                </pattern>
                <linearGradient id="top" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#fdfcf8" />
                  <stop offset="1" stopColor="#deded8" />
                </linearGradient>
              </defs>
              <rect width="500" height="345" fill="url(#grid)" />
              <g stroke="#272820" strokeWidth="1.5" strokeLinejoin="round">
                {[55, 30, 5].map((offset, i) => (
                  <g key={offset} transform={"translate(0 " + offset + ")"}>
                    <path
                      d="M77 172v18l173 96 173-96v-18"
                      fill={i === 1 ? "#fc5a32" : "#272822"}
                    />
                    <path
                      d="M250 268v18l173-96v-18"
                      fill={i === 1 ? "#c73d1a" : "#777970"}
                    />
                    <path
                      d="M77 172 250 76 423 172 250 268Z"
                      fill="url(#top)"
                    />
                  </g>
                ))}
                <g transform="matrix(.875 -.485 .875 .485 250 177)">
                  <rect
                    x="-114"
                    y="-62"
                    width="228"
                    height="124"
                    rx="62"
                    fill="#22231f"
                  />
                  <rect
                    x="-105"
                    y="-53"
                    width="210"
                    height="106"
                    rx="53"
                    fill={percent ? "#fa552e" : "#7a7c74"}
                  />
                </g>
                <g
                  transform={
                    "translate(" +
                    (percent ? 300 : 200) +
                    " " +
                    (percent ? 137 : 191) +
                    ")"
                  }
                >
                  <path d="M-65 -41V0a65 36 0 0 0 130 0V-41" fill="#e1dfd6" />
                  {Array.from({ length: 25 }, (_, i) => (
                    <path
                      key={i}
                      d={
                        "M" +
                        (i - 12) * 5 +
                        " " +
                        36 * Math.sqrt(1 - ((i - 12) / 13) ** 2) +
                        "v-39"
                      }
                      stroke="#86867e"
                      strokeWidth=".9"
                    />
                  ))}
                  <ellipse cy="-41" rx="65" ry="36" fill="#fffef9" />
                  <ellipse
                    cy="-41"
                    rx="53"
                    ry="28"
                    fill="none"
                    stroke="#cecdc6"
                  />
                  <path d="m-10 -36 20 -11" stroke="#f05529" strokeWidth="6" />
                </g>
              </g>
            </svg>
            <div className="sim">
              <div className="row">
                <code>checkout.redesign</code>
                <strong>{percent}%</strong>
              </div>
              <input
                aria-label="Simulated rollout"
                type="range"
                min="0"
                max="100"
                value={percent}
                onChange={(e) => setPercent(+e.target.value)}
              />
              <div className="dots">
                {Array.from({ length: 100 }, (_, i) => (
                  <i key={i} className={i < percent ? "lit" : ""} />
                ))}
              </div>
            </div>
          </figure>
        </section>
        <section id="workflow">
          {(
            [
              [
                Flag,
                "Flag a change",
                "Give every environment its own configuration.",
              ],
              [
                GitBranch,
                "Choose your audience",
                "Target attributes, segments or a stable percentage.",
              ],
              [
                Terminal,
                "Inspect a decision",
                "Test a context in the playground or use the TypeScript SDK.",
              ],
              [
                History,
                "Restore a version",
                "Compare changes and roll back with an audit trail.",
              ],
            ] as const
          ).map(([Icon, title, description]) => (
            <article key={String(title)}>
              <Icon />
              <h2>{String(title)}</h2>
              <p>{String(description)}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
