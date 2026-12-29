import { useState } from "react";

// A decorative companion. Petting her never changes the family journal.
export function Mishti({ loved }: { loved: boolean }) {
  const [pats, pet] = useState(0);
  return (
    <button
      type="button"
      className="mishti"
      aria-label="Pet Mishti"
      onClick={() => pet((p) => p + 1)}
    >
      <svg
        key={String(loved) + pats}
        viewBox="-150 -135 230 210"
        aria-hidden="true"
      >
        <g className={pats || loved ? "happyCat" : "quietCat"}>
          <ellipse
            cx="-25"
            cy="49"
            rx="86"
            ry="9"
            fill="#381f2c"
            opacity=".54"
          />
          <path
            className="tail"
            d="M-68 2Q-138-18-109-72"
            fill="none"
            stroke="#252335"
            strokeLinecap="round"
            strokeWidth="15"
          />
          <g transform="translate(-60 5)">
            <path
              className="paw0"
              d="M-10-5h17v33q14 3 9 12H-8Z"
              fill="#171b2a"
            />
          </g>
          <g transform="translate(3 5)">
            <path
              className="paw1"
              d="M-10-5h17v33q14 3 9 12H-8Z"
              fill="#171b2a"
            />
          </g>
          <g transform="translate(-54 5)">
            <path
              className="paw2"
              d="M-10-5h17v33q14 3 9 12H-8Z"
              fill="#30293b"
            />
          </g>
          <g transform="translate(0 5)">
            <path
              className="paw3"
              d="M-10-5h17v33q14 3 9 12H-8Z"
              fill="#30293b"
            />
          </g>
          <g className="kitten">
            <path
              d="M-72 17q-15-47 22-47 25-1 44 3Q25-34 21 4 20 29-13 21l-41 1q-12 5-18-5"
              fill="#30293b"
            />
            <path
              d="M-53-28q7 5 9 15m9-14q6 5 6 14"
              fill="none"
              stroke="#524256"
              strokeWidth="6"
            />
            <path d="M-3-20Q-9 7 7 17q16-3 17-25" fill="#fff0c7" />
            <g className="catHead">
              <path
                d="M-13-45l-3-34 25 17q10-3 20 0l21-19-1 35q13 39-30 39-44 0-32-38"
                fill="#30293b"
              />
              <path d="m-10-68 10 8-9 5Zm55-3-10 11 10 4Z" fill="#da7b72" />
              <g className="catEyes" fill="#ffe589">
                <ellipse cx="7" cy="-38" rx="7" ry="8" />
                <ellipse cx="33" cy="-38" rx="7" ry="8" />
                <path d="M9-43v10m26-10v10" stroke="#261831" strokeWidth="4" />
              </g>
              <path d="m15-28 5 5 5-5" fill="#fe9878" />
              <path
                d="M1-25l-23-5m23 9-21 4m60-8 22-6m-22 9 23 5"
                fill="none"
                stroke="#ffdf9f"
                strokeWidth="1.8"
              />
              <path
                d="M0-10q17 9 34 0"
                fill="none"
                stroke="#dc5133"
                strokeWidth="5"
              />
              <circle cx="18" cy="-3" r="6" fill="#ffcd61" />
            </g>
          </g>
        </g>
        {(pats > 0 || loved) && (
          <path
            className="catLove"
            d="M25-94C-22-119 16-148 25-124 39-148 69-117 25-94"
            fill="#d63a30"
            stroke="#fff5ca"
            strokeWidth="4"
          />
        )}
      </svg>
    </button>
  );
}
