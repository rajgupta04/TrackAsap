import { memo } from 'react';

// Fixed coordinates keep the sky still as the active world changes.
const stars = Array.from({ length: 160 }, (_, i) => ({
  x: (i * 347.1) % 1200,
  y: (i * i * 21.8 + 23) % 800,
  size: 0.6 + (i % 5) * 0.24,
}));

function forest() {
  let path = '';
  for (let x = 0; x <= 1200; x += 9) {
    const y = 286 - 150 * Math.pow((x - 600) / 600, 2) + 12 * Math.sin(x / 47);
    const h = 16 + Math.floor(35 * Math.abs(Math.sin(x * .11) * Math.cos(x * .82)));
    path += `M${x} ${Math.round(y) - h}l5 ${h * .45}h-2l5 ${h * .55}V320h-16V${Math.round(y)}l5 -${h * .55}h-2Z`;
  }
  return path;
}

const ridge = forest();
const Landscape = memo(function Landscape() {
  return (
    <>
      <svg className="sky-stars" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMin slice" fill="#b7eeff">
        {stars.map(({ x, y, size }, i) => i % 12 ?
          <circle key={i} cx={x} cy={y} r={size} opacity={size / 2} /> :
          <path key={i} transform={'translate(' + x + ' ' + y + ')'} d="M0 -6L1 -1 5 0 1 1 0 6 -1 1 -5 0 -1 -1Z" />)}
      </svg>
      <svg className="sky-ridge" viewBox="0 0 1200 320" preserveAspectRatio="none">
        <path fill="#081931" opacity=".42" d="M0 10L53 80 93 56 215 160 275 97 390 187 440 158 600 260 760 163 852 212 1038 36 1090 91 1200 0V320H0Z" />
        <path fill="#091431" opacity=".58" d="M0 82L35 102 70 88 196 205 260 166 480 275 707 278 956 152 994 175 1107 79 1120 92 1200 54V320H0Z" />
        <path d={ridge} fill="#060f24" opacity=".82" />
        <path d={ridge} transform="translate(1200 62) scale(-1 .88)" fill="#040a1a" />
      </svg>
    </>
  );
});

export default memo(function AnimatedBackground({ world }) {
  return (
    <div className="world-sky" aria-hidden="true">
      <div className="sky-tint" style={{ backgroundColor: world.theme?.nodeColor || '#10b981' }} />
      <Landscape />
    </div>
  );
});
