// Analog faces for the large Clock. Each takes the hand angles in degrees
// (0 = twelve o'clock, clockwise) and draws an SVG that fits its widget.

const HOURS = Array.from({ length: 12 }, (_, i) => i * 30);
const MINUTES = Array.from({ length: 60 }, (_, i) => i * 6);
const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
const rad = (deg) => (deg * Math.PI) / 180;

const at = (cx, cy, deg, r) => [cx + r * Math.sin(rad(deg)), cy - r * Math.cos(rad(deg))];

// Ivory round dial in a gold case, radial Roman numerals, a railway minute
// track, and blued sword hands. Numerals on the lower half are turned to read
// upright, so VI never looks like "IA".
function RomanFace({ hour, minute, label }) {
  const sword = (length, width) => `M0 12 L${width} -${length * 0.3} L0 -${length} L-${width} -${length * 0.3} Z`;
  return (
    <svg className="face face-roman" viewBox="0 0 200 200" role="img" aria-label={label}>
      <circle cx="100" cy="100" r="97" className="roman-case" />
      <circle cx="100" cy="100" r="89" className="roman-dial" />
      <circle cx="100" cy="100" r="84" className="roman-track" />
      <circle cx="100" cy="100" r="77" className="roman-track" />
      {MINUTES.map((deg) => {
        const [x1, y1] = at(100, 100, deg, 77);
        const [x2, y2] = at(100, 100, deg, 84);
        return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} className="roman-tick" />;
      })}
      {HOURS.map((deg, i) => {
        const [x, y] = at(100, 100, deg, 63);
        const turn = deg > 90 && deg < 270 ? deg + 180 : deg;
        return (
          <text key={deg} className="roman-numeral" transform={`translate(${x} ${y}) rotate(${turn}) scale(${i % 3 ? 0.85 : 1} 1.15)`}>
            {ROMAN[i]}
          </text>
        );
      })}
      <g transform="translate(100 100)">
        <path d={sword(50, 5)} className="roman-hand" transform={`rotate(${hour})`} />
        <path d={sword(78, 4)} className="roman-hand" transform={`rotate(${minute})`} />
        <circle r="3.8" className="roman-hand" />
      </g>
    </svg>
  );
}

// After Apple's Liquid Glass: a clear, frosted disc with a bright specular
// rim and lens highlight, glass capsules for the hours, and solid white
// capsule hands so the time still reads from across the room.
function GlassFace({ hour, minute, label }) {
  const capsule = (length, width, className) => (
    <rect x={-width / 2} y={-length} width={width} height={length + 10} rx={width / 2} className={className} />
  );
  return (
    <svg className="face face-glass" viewBox="0 0 200 200" role="img" aria-label={label}>
      <defs>
        <radialGradient id="glass-body" cx="30%" cy="22%" r="90%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.12" />
        </radialGradient>
        <linearGradient id="glass-rim" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="0.7" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="glass-lens" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="95" fill="url(#glass-body)" />
      <ellipse cx="82" cy="52" rx="62" ry="34" fill="url(#glass-lens)" transform="rotate(-24 82 52)" />
      <circle cx="100" cy="100" r="88" className="glass-bevel" />
      <circle cx="100" cy="100" r="94.5" fill="none" stroke="url(#glass-rim)" strokeWidth="2.5" />
      {HOURS.map((deg) => (
        <g key={deg} transform={`rotate(${deg} 100 100)`}>
          <rect x="97" y={deg % 90 ? 16 : 13} width="6" height={deg % 90 ? 12 : 18} rx="3" className="glass-marker" />
        </g>
      ))}
      <g transform="translate(100 100)">
        <g transform={`rotate(${hour})`}>{capsule(48, 9, "glass-hand")}</g>
        <g transform={`rotate(${minute})`}>{capsule(74, 6, "glass-hand")}</g>
        <circle r="6.5" className="glass-hub" />
        <circle r="2.6" className="glass-pin" />
      </g>
    </svg>
  );
}

// Dark textured dial, thick applied batons at every hour (doubled at twelve),
// long oval hands with lume, no numbers.
function BatonFace({ hour, minute, label }) {
  const oval = (length, width) => (
    <>
      <ellipse cx="0" cy={-length / 2 + 3} rx={width} ry={length / 2} className="baton-hand" />
      <ellipse cx="0" cy={-length / 2 + 3} rx={width * 0.45} ry={length / 2 - 6} className="baton-lume" />
    </>
  );
  return (
    <svg className="face face-baton" viewBox="0 0 200 200" role="img" aria-label={label}>
      <defs>
        <pattern id="baton-grid" width="7" height="7" patternUnits="userSpaceOnUse">
          <rect width="7" height="7" fill="#1e2d52" />
          <rect x="1" y="1" width="5" height="5" fill="#25365f" />
        </pattern>
        <radialGradient id="baton-sheen" cx="35%" cy="25%" r="80%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="96" className="baton-case" />
      <circle cx="100" cy="100" r="90" fill="url(#baton-grid)" />
      <circle cx="100" cy="100" r="90" fill="url(#baton-sheen)" />
      {HOURS.map((deg) =>
        (deg === 0 ? [-6, 6] : [0]).map((dx) => (
          <g key={`${deg}${dx}`} transform={`rotate(${deg} 100 100)`}>
            <rect x={100 + dx - 3.6} y="16" width="7.2" height="24" rx="1.2" className="baton-marker" />
            <rect x={100 + dx - 1.2} y="19" width="2.4" height="18" rx="1" className="baton-lume" />
          </g>
        )),
      )}
      <g transform="translate(100 100)">
        <g transform={`rotate(${hour})`}>{oval(54, 6)}</g>
        <g transform={`rotate(${minute})`}>{oval(80, 4.6)}</g>
        <circle r="4.5" className="baton-hand" />
      </g>
    </svg>
  );
}

// A bright gradient disc with no markers. The hands grow in from the rim, as
// if hung from the edge, and stop short of the centre.
function GradientFace({ hour, minute, label }) {
  const hand = (deg, inner, width, className) => {
    const [x1, y1] = at(100, 100, deg, 100);
    const [x2, y2] = at(100, 100, deg, inner);
    return <line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={width} className={className} />;
  };
  return (
    <svg className="face face-gradient" viewBox="0 0 200 200" role="img" aria-label={label}>
      <defs>
        <linearGradient id="gradient-dial" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffb347" />
          <stop offset="0.45" stopColor="#ff4f7b" />
          <stop offset="1" stopColor="#7a5cff" />
        </linearGradient>
        <clipPath id="gradient-clip">
          <circle cx="100" cy="100" r="94" />
        </clipPath>
      </defs>
      <circle cx="100" cy="100" r="94" fill="url(#gradient-dial)" />
      <g clipPath="url(#gradient-clip)">
        {hand(hour, 44, 16, "gradient-hand")}
        {hand(minute, 18, 7, "gradient-hand")}
      </g>
      <circle cx="100" cy="100" r="93" className="gradient-rim" />
    </svg>
  );
}

export const FACES = { glass: GlassFace, roman: RomanFace, baton: BatonFace, gradient: GradientFace };
