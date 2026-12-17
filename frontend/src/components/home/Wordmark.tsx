/** Shared 100-unit cap height, stroke weight and slant for both lines of lettering. */
const glyphs = {
  D: "M0 0H36C66 0 84 18 84 50S66 100 36 100H0ZM20 17V83H35C54 83 63 71 63 50S54 17 35 17Z",
  A: "M0 100 34 0H58L92 100H71L64 78H27L20 100ZM32 62H59L45.5 19Z",
  N: "M0 100V0H21L61 68V0H80V100H59L19 32V100Z",
  C: "M90 34H70C68 22 59 15 47 15 29 15 21 30 21 50S29 85 47 85C60 85 69 77 71 63H91C88 87 72 102 47 102 18 102 .5 81 .5 50S18-2 47-2C71-2 88 12 90 34Z",
  E: "M0 0H68V17H20V41H65V58H20V83H69V100H0Z",
  V: "M0 0H22L45 78 68 0H89L56 100H33Z",
  I: "M0 0H20V100H0Z",
  S: "M79 29H59C58 19 51 14 40 14 29 14 23 19 23 26 23 34 29 36 47 40 70 45 81 52 81 70 81 90 65 102 41 102 16 102 1 90 0 68H20C21 80 29 86 42 86 53 86 61 81 61 73 61 65 55 62 36 58 15 53 3 46 3 28 3 10 18-2 41-2 63-2 78 9 79 29Z",
  O: "M47-2C76-2 94 19 94 50S76 102 47 102 0 81 0 50 18-2 47-2ZM47 15C29 15 21 30 21 50S29 85 47 85 73 70 73 50 65 15 47 15Z",
  T: "M0 0H78V17H49V100H29V17H0Z",
  R: "M0 0H44C66 0 78 11 78 29C78 42 72 50 62 54C71 57 75 63 76 76L77 87C77 93 78 97 81 100H59C57 97 56 93 56 87L55 78C54 66 50 63 38 63H20V100H0ZM20 17V46H42C52 46 57 41 57 31C57 22 52 17 42 17Z",
  P: "M0 0H42C65 0 77 12 77 33S65 66 42 66H20V100H0ZM20 17V49H40C51 49 56 44 56 33S51 17 40 17Z",
  J: "M45 0H65V68C65 91 54 102 32 102S0 90 0 69V64H20V70C20 80 23 85 33 85C42 85 45 80 45 69Z",
};

// Each second value is the optical position of the letter before applying the slant.
type Line = ReadonlyArray<readonly [keyof typeof glyphs, number]>;
const title: Line = [
  ["D", 0], ["A", 73], ["N", 168], ["C", 253], ["E", 349], ["V", 420],
  ["I", 512], ["S", 537], ["I", 623], ["O", 648], ["N", 747],
];
const startProject: Line = [
  ["S", 0], ["T", 83], ["A", 145], ["R", 240], ["T", 321],
  ["A", 425],
  ["P", 552], ["R", 634], ["O", 718], ["J", 814], ["E", 888], ["C", 961], ["T", 1053],
];

function Lettering({ line, width }: { line: Line; width: number }) {
  return (
    <svg viewBox={`0 -2 ${width} 104`} preserveAspectRatio="none" aria-hidden="true" fill="currentColor" fillRule="evenodd">
      <g transform="translate(20 0) skewX(-11.3)">
        {line.map(([letter, x]) => (
          <path key={x} transform={`translate(${x} 0)`} d={glyphs[letter]} />
        ))}
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <h1 className="home-wordmark">
      <span className="sr-only">DanceVision</span>
      <Lettering line={title} width={847} />
    </h1>
  );
}

export function StartProjectLettering() {
  return (
    <>
      <span className="sr-only">Start a project</span>
      <Lettering line={startProject} width={1151} />
    </>
  );
}
