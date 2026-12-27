import Link from "next/link";
export function Brand() {
  return (
    <Link className="brand" href="/">
      <svg aria-hidden="true" width="32" height="32" viewBox="0 0 36 36">
        <path
          fill="currentColor"
          d="M2 32 14 4h19l-4 9H19l-8 19zm14 0 6-14h7l-6 14z"
        />
      </svg>
      ReleaseForge
    </Link>
  );
}
