/** Deterministic core logic of the laboratory stations (pure functions, unit-tested). */

export const G = 9.81;
/** Release angle used by the pendulum station (radians). */
export const RELEASE = 0.2;

/** One RK4 step of the frictionless pendulum: theta'' = -(g / L) sin(theta). */
export function pendulumStep(theta: number, omega: number, length: number, dt: number): [number, number] {
  const f = (t: number) => -(G / length) * Math.sin(t);
  const k1o = f(theta);
  const k2t = omega + (dt / 2) * k1o;
  const k2o = f(theta + (dt / 2) * omega);
  const k3t = omega + (dt / 2) * k2o;
  const k3o = f(theta + (dt / 2) * k2t);
  const k4t = omega + dt * k3o;
  const k4o = f(theta + dt * k3t);
  return [theta + (dt / 6) * (omega + 2 * k2t + 2 * k3t + k4t), omega + (dt / 6) * (k1o + 2 * k2o + 2 * k3o + k4o)];
}

/** Measured time for one full swing. It integrates the equation the station animates; mass does not appear in it. */
export function period(length: number, release = RELEASE): number {
  let t = 0;
  let theta = release;
  let omega = 0;
  const dt = 0.0005;
  while (t < 20) {
    const [th, om] = pendulumStep(theta, omega, length, dt);
    if (th <= 0) return 4 * (t + (dt * theta) / (theta - th)); // release to lowest point is a quarter swing
    theta = th;
    omega = om;
    t += dt;
  }
  return NaN;
}

export type Phase = "solid" | "liquid" | "gas";
/** State of water at normal atmospheric pressure (simplified model). */
export const phaseAt = (celsius: number): Phase => (celsius < 0 ? "solid" : celsius < 100 ? "liquid" : "gas");
/** Relative particle speed: grows with the square root of absolute temperature. */
export const particleSpeed = (celsius: number) => Math.sqrt((celsius + 273.15) / 293.15);

export const CELL_PARTS: { id: string; node: string; label: string; job: string; pos: [number, number, number] }[] = [
  { id: "cell:wall", node: "Cell_wall", label: "Cell wall", job: "Stiff outer layer that supports the cell", pos: [-0.3, 0.02, 0.12] },
  { id: "cell:membrane", node: "Cell_membrane", label: "Cell membrane", job: "Thin layer that controls what enters and leaves", pos: [0.27, 0.0, 0.16] },
  { id: "cell:vacuole", node: "Cell_vacuole", label: "Vacuole", job: "Large space of cell sap that keeps the cell firm", pos: [0.06, 0.06, 0] },
  { id: "cell:nucleus", node: "Cell_nucleus", label: "Nucleus", job: "Controls the cell's activities", pos: [-0.16, 0.05, -0.07] },
  { id: "cell:chloroplast", node: "Cell_chloroplast", label: "Chloroplasts", job: "Capture light and make food (photosynthesis)", pos: [0.21, 0.02, -0.12] },
  { id: "cell:mitochondrion", node: "Cell_mitochondrion", label: "Mitochondria", job: "Release energy from food", pos: [-0.12, 0.02, 0.14] },
];
