export function Terrace() {
  return (
    <svg
      className="terrace"
      aria-hidden="true"
      viewBox="0 0 600 360"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#ffb998" />
          <stop offset=".65" stopColor="#ffdf91" />
          <stop offset="1" stopColor="#ff9666" />
        </linearGradient>
        <linearGradient id="haze">
          <stop stopColor="#ffeed2" />
          <stop offset=".5" stopColor="#ffeed2" stopOpacity=".1" />
          <stop offset="1" stopColor="#ffeed2" stopOpacity="0" />
        </linearGradient>
        <pattern
          id="tiles"
          width="36"
          height="36"
          patternUnits="userSpaceOnUse"
        >
          <path fill="#316566" d="M18 0 36 18 18 36 0 18Z" />
          <path
            d="M18 6q1 11 12 12-11 1-12 12-1-11-12-12 11-1 12-12"
            fill="#e5915b"
          />
        </pattern>
        <pattern id="dots" width="6" height="5" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".75" fill="#502637" opacity=".3" />
        </pattern>
        <g id="pane">
          <path d="M0 35V11Q0 5 8 0q8 5 8 11v24Z" fill="#70384a" />
          <path d="M3 35V12q0-5 5-8 5 3 5 8v23" fill="#ffc667" />
          <path d="M8 6v29M3 20h10" stroke="#a95a42" strokeWidth="2" />
        </g>
        <g id="flower">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse
              key={a}
              cy="-6"
              rx="4"
              ry="7"
              transform={"rotate(" + a + ")"}
              fill="#fff5ce"
            />
          ))}
          <circle r="3" fill="#ffac37" />
        </g>
        <g id="sprig">
          <path d="M0 0Q-14-40-4-91" stroke="#154846" strokeWidth="3" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={"translate(-6 " + (-15 - i * 23) + ")"}>
              <path d="M0 0Q-20 3-27-21Q-4-19 0 0" fill="#21615a" />
              <path d="M0-6Q5-26 26-28Q23-8 0-6" fill="#377361" />
            </g>
          ))}
          <use href="#flower" x="-4" y="-92" />
          <use href="#flower" x="14" y="-67" />
        </g>
        <g id="chai">
          <ellipse cy="2" rx="63" ry="10" fill="#592c32" opacity=".5" />
          <path d="M-59-6Q-50 12 42 3L58-6Z" fill="#dc774b" />
          <ellipse cy="-6" rx="58" ry="6" fill="#ffe9aa" />
          <path d="M28-48C67-63 54-16 25-21" stroke="#ffe6a0" strokeWidth="8" />
          <path d="M-36-54Q-34-6-14-5H14Q34-6 36-54Z" fill="#fff1c7" />
          <path d="M-34-40Q0-33 34-40L30-24Q0-16-30-24Z" fill="currentColor" />
          {[-22, -7, 8, 23].map((x) => (
            <path key={x} d={"M" + x + " -35l5 5-5 5-5-5Z"} fill="#ffdd89" />
          ))}
          <ellipse cy="-54" rx="36" ry="7" fill="#fff3d5" />
          <ellipse cy="-53" rx="32" ry="4.7" fill="#a74822" />
          <path
            className="steam"
            d="M-8-66C6-81-31-86-10-110M8-66C22-82-7-89 10-97"
            stroke="#fff5d2"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      </defs>
      <path fill="url(#sky)" d="M0 0h600v360H0z" />
      <circle cx="318" cy="123" r="94" fill="#ffdc74" opacity=".57" />
      <circle cx="318" cy="123" r="70" fill="#fff1ad" />
      <path
        d="M60 99h204q-2-7-40-8-7-14-27-11-35-44-80 0-20-1-34 12ZM367 128h167q-6-8-27-7-20-25-45-12-41-11-48 10-28-2-47 9"
        fill="#ffeed0"
        opacity=".66"
      />
      <path
        d="M82 208v-45h48v18h18v-30h32v20h20v-42h7v-8h8v8h6v57h27v-25h30v10h5q1-20 32-35 30 15 31 35h15v-23h44v13h64v65H82"
        fill="#e58a67"
      />
      <path
        d="M112 244v-56h50v13h19v-17h78v20h33v-24h84v-25h66v78h64v66H112"
        fill="#c05b43"
      />
      <path d="M172 183h93m25-4h91" stroke="#9a4240" strokeWidth="6" />
      {[183, 206, 229, 302, 325, 348].map((x) => (
        <use key={x} href="#pane" x={x} y={x < 260 ? 192 : 186} />
      ))}
      <path d="M402 214V89h108v141" fill="#f18a48" />
      <path d="M400 85q0-30 55-58 55 28 55 58" fill="#c84a31" />
      <path d="M455 27q-24 27-23 57h43q0-34-20-57" fill="#e96738" />
      <path d="M456 30V12" stroke="#813136" strokeWidth="4" />
      <circle cx="456" cy="16" r="5" fill="#ac4838" />
      <path d="M390 84h130v9H390zm9 59h111v6H399z" fill="#773338" />
      {[413, 447, 481].map((x) => (
        <use key={x} href="#pane" x={x} y="100" />
      ))}
      <path
        d="M413 220v-40q0-11 17-21 17 10 17 21v40m7 0v-40q0-11 17-21 17 10 17 21v40"
        fill="#72313c"
      />
      <path d="M170 135Q275 225 400 130" stroke="#783638" strokeWidth="2" />
      {["#166567", "#d74030", "#ffc446", "#fcf0ce", "#346356"].map(
        (fill, i) => (
          <path
            key={i}
            transform={
              "translate(" +
              (218 + i * 31) +
              " " +
              [164, 175, 178, 175, 166][i] +
              ") rotate(" +
              (17 - i * 9) +
              ")"
            }
            fill={fill}
            d="M0 0h20l-3 23h-20Z"
          />
        ),
      )}
      <path d="M46 248q86-41 195-25t212-19l147-27v183H46" fill="#174b48" />
      <path d="M0 239h600v121H0z" fill="#173b3f" />
      <path d="M0 254h600v81H0z" fill="url(#tiles)" />
      <path d="M0 235h600v10H0z" fill="#f6ac65" />
      <path d="M113 360q6-90 270-90t253 90" fill="#ae4933" />
      <path d="M114 360q33-79 273-78t249 78" fill="#d96438" />
      <path d="M0 0h600v360H0z" fill="url(#dots)" opacity=".38" />
      <path d="M0 0h233v360H0z" fill="url(#haze)" />
      <path d="M0 0h200v360H0z" fill="url(#haze)" />
      <g stroke="#63323a" strokeWidth="3" strokeLinecap="round">
        <path d="M218 52q8-1 14 6 4-10 12-11m7 22q6 0 10 5 5-7 11-7m-90-34q6 0 10 5 4-8 10-9" />
      </g>
      <path d="M535 0h65v280h-38V106q0-50-72-59L429 0Z" fill="#5d2c36" />
      {[0, 1, 2, 3].map((i) => (
        <use
          key={i}
          href="#sprig"
          transform={
            "translate(" +
            (484 + i * 38) +
            " -14) rotate(" +
            (176 - i * 11) +
            ") scale(" +
            (0.8 + i * 0.28) +
            ")"
          }
        />
      ))}
      <use
        href="#chai"
        transform="translate(408 296) scale(-.88 .88)"
        color="#b33732"
      />
      <use
        href="#chai"
        transform="translate(277 318) scale(1.12)"
        color="#146566"
      />
      <use href="#flower" x="370" y="334" />
      <use href="#flower" x="391" y="322" />
      <path d="M436 360q20-92 164-109v109" fill="#103e40" />
      {[-57, -25, 1, 31, 54].map((a, i) => (
        <use
          key={a}
          href="#sprig"
          transform={
            "translate(" +
            (505 + i * 16) +
            " 352) rotate(" +
            a +
            ") scale(" +
            (1 + i * 0.21) +
            ")"
          }
        />
      ))}
    </svg>
  );
}
