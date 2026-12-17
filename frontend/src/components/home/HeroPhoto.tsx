// Measured once on the shipped 1672 × 941 artwork with MediaPipePoseBackend.detect
// (Full, RGB, one pose). Indices 16,14,12,11,13,15,23,24, rounded to image pixels.
// These points belong only to this photo. User videos always use the analysis pipeline.
const joints = [[179, 668], [466, 506], [748, 370], [1043, 395], [1177, 327], [1373, 94], [834, 838], [627, 788]];
const paths = [[0, 1, 2, 3, 4, 5], [3, 6, 7, 2]];

export function HeroPhoto() {
  return (
    <div className="home-art" aria-hidden="true">
      <img src="/dance-motion.webp" width="1672" height="941" alt="" fetchPriority="high" />
      <svg className="home-pose" viewBox="0 0 1672 941">
        {paths.map((indices) => (
          <polyline key={indices[0]} points={indices.map((i) => joints[i].join(",")).join(" ")} fill="none" stroke="currentColor" strokeWidth="2.5" />
        ))}
        {joints.map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <circle r="13" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <circle r="6.5" fill="currentColor" />
          </g>
        ))}
      </svg>
    </div>
  );
}
