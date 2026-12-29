import { ChevronRight } from "lucide-react";

import "./letters.css";

import type { Translate as Language } from "./locales";

export function Post({ stamp = false }: { stamp?: boolean }) {
  return (
    <svg
      className={stamp ? "seal" : "mailArt"}
      aria-hidden="true"
      viewBox={stamp ? "55 0 65 72" : "0 0 120 95"}
    >
      {!stamp && (
        <g transform="rotate(-9 55 55)">
          <rect x="9" y="20" width="91" height="63" rx="4" fill="#b35132" />
          <rect
            x="13"
            y="14"
            width="92"
            height="63"
            rx="4"
            fill="#fff4da"
            stroke="#cb995f"
          />
          <path
            d="M24 28h33m-33 7h23m-23 7h30"
            stroke="#b8905d"
            strokeWidth="2"
          />
          <path d="M10 33l44 26 48-26v47H10" fill="#f0a95f" />
          <path d="M10 80l39-29q6-5 13 0l40 29" fill="#ffc379" />
          <circle cx="55" cy="54" r="10" fill="#b33e2d" />
          <path
            d="M55 60Q44 53 51 50Q54 49 55 52Q58 47 61 52Q62 55 55 60"
            fill="#ffe9b7"
          />
        </g>
      )}
      <g transform="rotate(10 85 33)">
        <rect
          x="64"
          y="7"
          width="45"
          height="54"
          fill="#fffcef"
          stroke="#fffcef"
          strokeWidth="5"
          strokeDasharray="4 3"
        />
        <path fill="#27584e" d="M66 9h41v50H66z" />
        <circle cx="86" cy="28" r="13" fill="#ffc679" />
        <path d="M66 39q9-13 22-6t19-2v27H66" fill="#da6942" />
        <path d="M66 44q12 2 23-4t18-3v22H66" fill="#813b32" />
        <path
          d="M68 52q14-10 39-6m-38 9q19-9 38-6M80 22l3 2 4-2"
          stroke="#ffd195"
          fill="none"
          strokeWidth="1.5"
        />
      </g>
    </svg>
  );
}
export function LetterDoor({
  count,
  L,
  open,
}: {
  count: number;
  L: Language;
  open: () => void;
}) {
  return (
    <button
      className="letterDoor"
      onClick={open}
      aria-label={L("lettersFromHome")}
    >
      <Post />
      <span>
        <b>{L("lettersFromHome")}</b>
        <small>
          {count === 0
            ? L("yourFamilysNotesWillGatherHere")
            : count === 1
              ? L("oneNote")
              : L("noteCount", { count: String(count) })}
        </small>
      </span>
      <ChevronRight size={21} />
    </button>
  );
}
