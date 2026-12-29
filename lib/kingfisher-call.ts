// Both the hinged bill and the engraving on the jacket answer these attacks.
export const callAttacks = [0.105, 0.358, 0.765] as const;
export const callEvent = "benchsift:kingfisher-song";

export function pulse(t: number, start: number, peak: number, end: number) {
  const x = Math.max(0, t < peak ? (t - start) / (peak - start) : (end - t) / (end - peak));
  return x * x * (3 - 2 * x);
}

/** Seconds on the recording. The bill starts to open just before each attack. */
export function callPose(t: number) {
  const note = (onset: number, length: number) => pulse(t, onset - 0.051, onset + 0.019, onset + length);
  const [first, second, third] = callAttacks;
  const jaw = 0.62 * note(first, 0.158) + 0.75 * note(second, 0.205) + note(third, 0.364);
  const rise = 0.68 * pulse(t, 0, 0.135, 0.626) + pulse(t, 0.626, 0.819, 1.332);
  return {
    jaw,
    rise,
    nod: 0.088 * rise + 0.104 * jaw - 0.043 * pulse(t, 1.16, 1.325, 1.57),
    crest: 0.6 * rise + 0.4 * pulse(t, 0.749, 0.881, 1.328),
    blink: pulse(t, 1.174, 1.235, 1.337),
    wing: -0.044 * pulse(t, 0.105, 0.204, 0.342) + 0.038 * pulse(t, 0.342, 0.423, 0.617)
      - 0.113 * pulse(t, 0.619, 0.879, 1.203) + 0.045 * pulse(t, 1.122, 1.278, 1.507),
  };
}
