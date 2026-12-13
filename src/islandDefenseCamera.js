import * as T from 'three';

function curve(...points) {
  return new T.CubicBezierCurve3(...points.map(point => new T.Vector3(...point)));
}

const SHOTS = {
  briefing: [
    curve([5.8, 5.9, 6.4], [4.8, 5.2, 5.8], [4.1, 1.2, 2.6], [1.85, 1.55, 2.3]),
    curve([5.4, 4.4, 3.35], [5.7, 2.3, 3.3], [3.55, 1.25, 1.0], [2.65, 1.4, 1.65]),
  ],
  victory: [
    curve([3.3, 4.4, 6.1], [4.0, 3.9, 5.7], [2.8, 1.4, 2.4], [1.95, 1.5, 2.2]),
    curve([-3.9, 1.95, -4.6], [-3.1, 2.2, -5.2], [0.5, 3.0, -5.7], [2.4, 3.5, -4.25]),
    curve([2.4, 3.5, -4.25], [4.25, 4.5, -3.5], [5.4, 6.0, -2.6], [5.65, 7.2, -3.7]),
  ],
  defeat: [
    curve([4.8, 1.85, 3.0], [4.5, 1.4, 4.4], [2.25, 3.0, 4.75], [1.8, 5.1, 5.7]),
  ],
};

export function sampleDefenseCamera(phase, shot, progress, reducedMotion, position) {
  const t = reducedMotion ? 0.67 : T.MathUtils.smoothstep(progress, 0, 1);
  return SHOTS[phase][shot].getPoint(t, position);
}
