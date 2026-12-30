// ASL Sign Language Geometry Evaluator, Coaching Rules & Visual SVG Hand Diagrams

function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}

function dist2(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function angleAt(a, b, c) {
  const v1 = { x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) };
  const v2 = { x: c.x - b.x, y: c.y - b.y, z: (c.z || 0) - (b.z || 0) };
  const m1 = Math.hypot(v1.x, v1.y, v1.z) || 1e-6;
  const m2 = Math.hypot(v2.x, v2.y, v2.z) || 1e-6;
  const dot = Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y + v1.z * v2.z) / (m1 * m2)));
  return Math.acos(dot) * (180 / Math.PI);
}

export function extractHandPose(lm, faceLm = null) {
  const wrist = lm[0];
  const palm = Math.max(0.05, dist2(wrist, lm[9]));

  // Finger extension via PIP angle + tip-to-wrist vs mcp-to-wrist ratio
  const fingerState = (mcp, pip, dip, tip) => {
    const pipAng = angleAt(lm[mcp], lm[pip], lm[dip]);
    const dipAng = angleAt(lm[pip], lm[dip], lm[tip]);
    const tipD = dist2(wrist, lm[tip]);
    const pipD = dist2(wrist, lm[pip]);
    const mcpD = dist2(wrist, lm[mcp]);
    const extended = pipAng > 142 && dipAng > 145 && tipD > pipD * 1.08;
    const curled = tipD < mcpD * 1.18 || pipAng < 115;
    const half = !extended && !curled;
    return { extended, curled, half, pipAng, tipD: tipD / palm };
  };

  const index  = fingerState(5, 6, 7, 8);
  const middle = fingerState(9, 10, 11, 12);
  const ring   = fingerState(13, 14, 15, 16);
  const pinky  = fingerState(17, 18, 19, 20);

  // Thumb geometry
  const thumbIpAng = angleAt(lm[2], lm[3], lm[4]);
  const thumbOutDist = dist2(lm[4], lm[5]) / palm;
  const thumbAcrossDist = dist2(lm[4], lm[17]) / palm;
  const thumbUp = lm[4].y < lm[3].y && lm[3].y < lm[2].y && thumbIpAng > 140;
  const thumbOut = thumbOutDist > 0.52 && thumbIpAng > 135;
  const thumbTucked = thumbAcrossDist < 0.72 || dist2(lm[4], lm[9]) / palm < 0.48;

  // Key tip distances normalized by palm
  const pinchThumbIndex  = dist2(lm[4], lm[8]) / palm;
  const pinchThumbMiddle = dist2(lm[4], lm[12]) / palm;
  const indexMiddleGap   = dist2(lm[8], lm[12]) / palm;
  const middleRingGap    = dist2(lm[12], lm[16]) / palm;

  // Orientation cues
  const handPointingDown = lm[8].y > lm[5].y + 0.12 * palm && lm[12].y > lm[9].y;
  const handPointingSide = Math.abs(lm[8].x - lm[5].x) > Math.abs(lm[8].y - lm[5].y) * 1.2;

  // Face proximity (optional, using FaceLandmarker forehead #10 & chin #152)
  let nearForehead = false;
  let nearChin = false;
  if (faceLm && faceLm.length > 160) {
    const forehead = faceLm[10];
    const chin = faceLm[152];
    nearForehead = dist2(lm[8], forehead) < palm * 1.45 || dist2(lm[4], forehead) < palm * 1.45;
    nearChin = dist2(lm[8], chin) < palm * 1.4 || dist2(lm[12], chin) < palm * 1.4;
  }

  return {
    lm, palm,
    index, middle, ring, pinky,
    thumbUp, thumbOut, thumbTucked, thumbOutDist,
    pinchThumbIndex, pinchThumbMiddle,
    indexMiddleGap, middleRingGap,
    handPointingDown, handPointingSide,
    nearForehead, nearChin
  };
}

function checkFingers(p, want, hints = []) {
  // want: { i: true/false, m: true/false, r: true/false, k: true/false }
  let score = 0;
  const total = 4;
  const map = [
    ['index', p.index, want.i, 'index finger'],
    ['middle', p.middle, want.m, 'middle finger'],
    ['ring', p.ring, want.r, 'ring finger'],
    ['pinky', p.pinky, want.k, 'pinky finger']
  ];
  for (const [, f, target, name] of map) {
    if (target === 'any') { score += 1; continue; }
    if (target === true) {
      if (f.extended) score += 1;
      else hints.push(`Extend your ${name} straight up`);
    } else if (target === false) {
      if (f.curled || !f.extended) score += 1;
      else hints.push(`Curl your ${name} down`);
    } else if (target === 'half') {
      if (f.half || (!f.extended && f.pipAng > 95)) score += 1;
      else hints.push(`Curve your ${name} slightly`);
    }
  }
  return score / total;
}

// Lesson Definitions: Full A–Z + Core Everyday Words
export const LESSONS = [
  {
    id: 'A', label: 'A', category: 'letter',
    svgPose: { i: 0, m: 0, r: 0, k: 0, thumb: 'side-up' },
    cues: ['Make a closed fist with all 4 fingers.', 'Rest your thumb straight up along the side of your index finger.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: false, m: false, r: false, k: false }, h);
      const tOk = !p.thumbTucked && p.lm[4].y < p.lm[5].y + 0.25 * p.palm;
      if (!tOk) h.push('Keep your thumb resting upright on the side, not tucked in');
      const conf = f * 0.75 + (tOk ? 0.25 : 0);
      return { match: f === 1 && tOk, confidence: conf, feedback: h };
    }
  },
  {
    id: 'B', label: 'B', category: 'letter',
    svgPose: { i: 1, m: 1, r: 1, k: 1, thumb: 'across' },
    cues: ['Hold all 4 fingers straight up together.', 'Tuck your thumb across the center of your palm.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: true, r: true, k: true }, h);
      const tOk = p.thumbTucked;
      if (!tOk) h.push('Tuck your thumb across your palm');
      const together = p.indexMiddleGap < 0.48;
      if (!together && f > 0.7) h.push('Keep your fingers pressed together');
      const conf = f * 0.7 + (tOk ? 0.2 : 0) + (together ? 0.1 : 0);
      return { match: f === 1 && tOk, confidence: conf, feedback: h };
    }
  },
  {
    id: 'C', label: 'C', category: 'letter',
    svgPose: { i: 0.5, m: 0.5, r: 0.5, k: 0.5, thumb: 'curve' },
    cues: ['Curve all 4 fingers and your thumb into a "C" shape.', 'Leave an open gap between your fingertips and thumb.'],
    evaluate(p) {
      const h = [];
      const curved = !p.index.extended && !p.middle.extended && p.pinchThumbIndex > 0.42 && p.pinchThumbIndex < 1.35;
      if (p.index.extended || p.middle.extended) h.push('Curve your fingers like you are holding a cup');
      if (p.pinchThumbIndex <= 0.42) h.push('Open a gap between your thumb and fingers');
      if (p.pinchThumbIndex >= 1.35) h.push('Bring your thumb and fingers closer into a C');
      return { match: curved, confidence: curved ? 0.95 : 0.4, feedback: h };
    }
  },
  {
    id: 'D', label: 'D', category: 'letter',
    svgPose: { i: 1, m: 0, r: 0, k: 0, thumb: 'touch-mid' },
    cues: ['Point your index finger straight up.', 'Touch your thumb tip to your curled middle, ring, and pinky fingers.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: false, r: false, k: false }, h);
      const tOk = p.pinchThumbMiddle < 0.65 || p.thumbTucked;
      if (!tOk) h.push('Touch your thumb to your curled middle finger');
      return { match: f === 1 && tOk, confidence: f * 0.75 + (tOk ? 0.25 : 0), feedback: h };
    }
  },
  {
    id: 'E', label: 'E', category: 'letter',
    svgPose: { i: 0, m: 0, r: 0, k: 0, thumb: 'across' },
    cues: ['Curl all 4 fingertips down toward your palm.', 'Tuck your thumb tightly underneath your curled fingers.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: false, m: false, r: false, k: false }, h);
      const tOk = p.thumbTucked;
      if (!tOk) h.push('Tuck your thumb underneath your curled fingers');
      return { match: f === 1 && tOk, confidence: f * 0.75 + (tOk ? 0.25 : 0), feedback: h };
    }
  },
  {
    id: 'F', label: 'F', category: 'letter',
    svgPose: { i: 0.4, m: 1, r: 1, k: 1, thumb: 'pinch-idx' },
    cues: ['Touch your thumb and index fingertips together into a circle.', 'Keep your middle, ring, and pinky fingers straight up.'],
    evaluate(p) {
      const h = [];
      const pinch = p.pinchThumbIndex < 0.42;
      if (!pinch) h.push('Touch your thumb and index fingertips together');
      const threeUp = p.middle.extended && p.ring.extended && p.pinky.extended;
      if (!p.middle.extended) h.push('Extend your middle finger up');
      if (!p.ring.extended) h.push('Extend your ring finger up');
      if (!p.pinky.extended) h.push('Extend your pinky finger up');
      const conf = (pinch ? 0.45 : 0) + (p.middle.extended ? 0.18 : 0) + (p.ring.extended ? 0.18 : 0) + (p.pinky.extended ? 0.19 : 0);
      return { match: pinch && threeUp, confidence: conf, feedback: h };
    }
  },
  {
    id: 'G', label: 'G', category: 'letter',
    svgPose: { i: 1, m: 0, r: 0, k: 0, thumb: 'side', sideways: true },
    cues: ['Point your index finger sideways.', 'Hold your thumb parallel behind/beside it, other fingers curled.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: false, r: false, k: false }, h);
      if (!p.handPointingSide) h.push('Turn your hand so your index finger points sideways');
      return { match: f === 1 && p.handPointingSide, confidence: f * 0.7 + (p.handPointingSide ? 0.3 : 0), feedback: h };
    }
  },
  {
    id: 'H', label: 'H', category: 'letter',
    svgPose: { i: 1, m: 1, r: 0, k: 0, thumb: 'across', sideways: true },
    cues: ['Extend your index and middle fingers together.', 'Point them horizontally sideways, with ring & pinky curled.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: true, r: false, k: false }, h);
      if (!p.handPointingSide) h.push('Rotate your hand so index & middle point sideways');
      return { match: f === 1 && p.handPointingSide, confidence: f * 0.7 + (p.handPointingSide ? 0.3 : 0), feedback: h };
    }
  },
  {
    id: 'I', label: 'I', category: 'letter',
    svgPose: { i: 0, m: 0, r: 0, k: 1, thumb: 'across' },
    cues: ['Make a fist with index, middle, and ring fingers.', 'Raise only your pinky finger straight up.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: false, m: false, r: false, k: true }, h);
      return { match: f === 1, confidence: f, feedback: h };
    }
  },
  {
    id: 'J', label: 'J', category: 'letter',
    svgPose: { i: 0, m: 0, r: 0, k: 1, thumb: 'across', motion: 'Trace a J downward with pinky' },
    cues: ['Start with the "I" handshape (pinky up).', 'Dip and curve your pinky in a "J" arc toward you.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: false, m: false, r: false, k: true }, h);
      return { match: f === 1, confidence: f, feedback: h };
    }
  },
  {
    id: 'K', label: 'K', category: 'letter',
    svgPose: { i: 1, m: 1, r: 0, k: 0, thumb: 'between' },
    cues: ['Hold index and middle fingers up in a V.', 'Place your thumb upright between the base of both fingers.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: true, r: false, k: false }, h);
      const vGap = p.indexMiddleGap > 0.35;
      if (!vGap) h.push('Spread your index and middle fingers slightly');
      if (p.thumbTucked) h.push('Bring your thumb up between index & middle');
      const ok = f === 1 && vGap && !p.thumbTucked;
      return { match: ok, confidence: f * 0.7 + (vGap ? 0.15 : 0) + (!p.thumbTucked ? 0.15 : 0), feedback: h };
    }
  },
  {
    id: 'L', label: 'L', category: 'letter',
    svgPose: { i: 1, m: 0, r: 0, k: 0, thumb: 'out' },
    cues: ['Point your index finger straight up.', 'Extend your thumb straight out to the side to form an "L".'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: false, r: false, k: false }, h);
      if (!p.thumbOut) h.push('Stick your thumb straight out to the side');
      return { match: f === 1 && p.thumbOut, confidence: f * 0.7 + (p.thumbOut ? 0.3 : 0), feedback: h };
    }
  },
  {
    id: 'M', label: 'M', category: 'letter',
    svgPose: { i: 0, m: 0, r: 0, k: 0, thumb: 'under-3' },
    cues: ['Tuck your thumb under your index, middle, and ring fingers.', 'Rest those 3 fingers over the thumb with pinky curled.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: false, m: false, r: false, k: false }, h);
      if (!p.thumbTucked) h.push('Tuck your thumb underneath your first 3 fingers');
      return { match: f === 1 && p.thumbTucked, confidence: f * 0.75 + (p.thumbTucked ? 0.25 : 0), feedback: h };
    }
  },
  {
    id: 'N', label: 'N', category: 'letter',
    svgPose: { i: 0, m: 0, r: 0, k: 0, thumb: 'under-2' },
    cues: ['Tuck your thumb under just your index and middle fingers.', 'Curl ring and pinky fingers down beside it.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: false, m: false, r: false, k: false }, h);
      if (!p.thumbTucked) h.push('Tuck your thumb under your index & middle fingers');
      return { match: f === 1 && p.thumbTucked, confidence: f * 0.75 + (p.thumbTucked ? 0.25 : 0), feedback: h };
    }
  },
  {
    id: 'O', label: 'O', category: 'letter',
    svgPose: { i: 0.5, m: 0.5, r: 0.5, k: 0.5, thumb: 'pinch-idx' },
    cues: ['Curve all 4 fingers to meet your thumb tip.', 'Form a closed "O" circle with your fingertips.'],
    evaluate(p) {
      const h = [];
      const pinch = p.pinchThumbIndex < 0.45;
      const curled = !p.middle.extended && !p.ring.extended;
      if (!pinch) h.push('Touch your fingertips to your thumb tip to close the O');
      if (!curled) h.push('Curve your other fingers in to join the O');
      return { match: pinch && curled, confidence: (pinch ? 0.6 : 0.2) + (curled ? 0.4 : 0), feedback: h };
    }
  },
  {
    id: 'P', label: 'P', category: 'letter',
    svgPose: { i: 1, m: 1, r: 0, k: 0, thumb: 'between', down: true },
    cues: ['Make the "K" shape, then tilt your wrist downward.', 'Point index & middle fingers toward the floor.'],
    evaluate(p) {
      const h = [];
      if (!p.handPointingDown) h.push('Point your fingers downward toward the floor');
      const closed = p.ring.curled && p.pinky.curled;
      if (!closed) h.push('Keep your ring and pinky curled');
      return { match: p.handPointingDown && closed, confidence: (p.handPointingDown ? 0.65 : 0.2) + (closed ? 0.35 : 0), feedback: h };
    }
  },
  {
    id: 'Q', label: 'Q', category: 'letter',
    svgPose: { i: 1, m: 0, r: 0, k: 0, thumb: 'out', down: true },
    cues: ['Make a "G" shape, then point your index & thumb downward.'],
    evaluate(p) {
      const h = [];
      if (!p.handPointingDown) h.push('Aim your index finger and thumb downward');
      const closed = p.middle.curled && p.ring.curled && p.pinky.curled;
      if (!closed) h.push('Curl middle, ring, and pinky fingers');
      return { match: p.handPointingDown && closed, confidence: (p.handPointingDown ? 0.65 : 0.2) + (closed ? 0.35 : 0), feedback: h };
    }
  },
  {
    id: 'R', label: 'R', category: 'letter',
    svgPose: { i: 1, m: 1, r: 0, k: 0, thumb: 'across', crossed: true },
    cues: ['Extend index and middle fingers up.', 'Cross your middle finger over the back of your index finger.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: true, r: false, k: false }, h);
      const tight = p.indexMiddleGap < 0.28;
      if (!tight) h.push('Cross your index and middle fingers tightly together');
      return { match: f === 1 && tight, confidence: f * 0.7 + (tight ? 0.3 : 0), feedback: h };
    }
  },
  {
    id: 'S', label: 'S', category: 'letter',
    svgPose: { i: 0, m: 0, r: 0, k: 0, thumb: 'front' },
    cues: ['Make a tight fist with all 4 fingers.', 'Wrap your thumb across the front of your curled fingers.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: false, m: false, r: false, k: false }, h);
      const thumbFront = !p.thumbUp && p.lm[4].y > p.lm[6].y - 0.15 * p.palm;
      if (!thumbFront) h.push('Wrap your thumb across the front of your fist');
      return { match: f === 1 && thumbFront, confidence: f * 0.75 + (thumbFront ? 0.25 : 0), feedback: h };
    }
  },
  {
    id: 'T', label: 'T', category: 'letter',
    svgPose: { i: 0, m: 0, r: 0, k: 0, thumb: 'between-im' },
    cues: ['Make a fist, and poke your thumb tip up between your index and middle fingers.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: false, m: false, r: false, k: false }, h);
      const tBetween = dist2(p.lm[4], p.lm[6]) / p.palm < 0.55;
      if (!tBetween) h.push('Tuck your thumb tip between your index and middle fingers');
      return { match: f === 1 && tBetween, confidence: f * 0.7 + (tBetween ? 0.3 : 0), feedback: h };
    }
  },
  {
    id: 'U', label: 'U', category: 'letter',
    svgPose: { i: 1, m: 1, r: 0, k: 0, thumb: 'across' },
    cues: ['Hold your index and middle fingers straight up.', 'Keep them pressed tightly together (no V gap).'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: true, r: false, k: false }, h);
      const together = p.indexMiddleGap < 0.34;
      if (!together && f > 0.7) h.push('Press your index and middle fingers together');
      return { match: f === 1 && together, confidence: f * 0.7 + (together ? 0.3 : 0), feedback: h };
    }
  },
  {
    id: 'V', label: 'V', category: 'letter',
    svgPose: { i: 1, m: 1, r: 0, k: 0, thumb: 'across', spread: true },
    cues: ['Hold your index and middle fingers up.', 'Spread them apart into a clear "V" peace sign.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: true, r: false, k: false }, h);
      const spread = p.indexMiddleGap >= 0.42;
      if (!spread) h.push('Spread your index and middle fingers apart into a V');
      return { match: f === 1 && spread, confidence: f * 0.7 + (spread ? 0.3 : 0), feedback: h };
    }
  },
  {
    id: 'W', label: 'W', category: 'letter',
    svgPose: { i: 1, m: 1, r: 1, k: 0, thumb: 'across' },
    cues: ['Hold index, middle, and ring fingers straight up.', 'Spread them into a "W", with pinky tucked under thumb.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: true, r: true, k: false }, h);
      return { match: f === 1, confidence: f, feedback: h };
    }
  },
  {
    id: 'X', label: 'X', category: 'letter',
    svgPose: { i: 0.5, m: 0, r: 0, k: 0, thumb: 'across' },
    cues: ['Curl middle, ring, and pinky down.', 'Bend your index finger into a hook shape.'],
    evaluate(p) {
      const h = [];
      const hook = !p.index.extended && !p.index.curled;
      const others = !p.middle.extended && !p.ring.extended && !p.pinky.extended;
      if (p.index.extended) h.push('Bend your index finger into a hook');
      if (p.index.curled) h.push('Lift your index finger slightly into a hook');
      if (!others) h.push('Curl middle, ring, and pinky fingers down');
      return { match: hook && others, confidence: (hook ? 0.6 : 0.2) + (others ? 0.4 : 0), feedback: h };
    }
  },
  {
    id: 'Y', label: 'Y', category: 'letter',
    svgPose: { i: 0, m: 0, r: 0, k: 1, thumb: 'out' },
    cues: ['Extend your thumb and pinky finger out wide ("hang loose").', 'Curl your index, middle, and ring fingers down.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: false, m: false, r: false, k: true }, h);
      if (!p.thumbOut) h.push('Extend your thumb out to the side');
      return { match: f === 1 && p.thumbOut, confidence: f * 0.75 + (p.thumbOut ? 0.25 : 0), feedback: h };
    }
  },
  {
    id: 'Z', label: 'Z', category: 'letter',
    svgPose: { i: 1, m: 0, r: 0, k: 0, thumb: 'across', motion: 'Draw a Z in the air with index' },
    cues: ['Point your index finger up (other fingers curled).', 'Trace a "Z" shape in the air.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: false, r: false, k: false }, h);
      return { match: f === 1, confidence: f, feedback: h };
    }
  },
  // Core Everyday ASL Words
  {
    id: 'HELLO', label: 'HELLO', category: 'word',
    svgPose: { i: 1, m: 1, r: 1, k: 1, thumb: 'side', motion: 'Open hand salute from forehead' },
    cues: ['Hold all 4 fingers together, flat hand.', 'Bring your hand near your forehead/brow like a crisp salute.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: true, r: true, k: true }, h);
      if (f === 1 && !p.nearForehead) h.push('Raise your flat hand up near your forehead');
      const ok = f === 1 && p.nearForehead;
      return { match: ok, confidence: f * 0.65 + (p.nearForehead ? 0.35 : 0), feedback: h };
    }
  },
  {
    id: 'THANK YOU', label: 'THANK YOU', category: 'word',
    svgPose: { i: 1, m: 1, r: 1, k: 1, thumb: 'side', motion: 'Flat hand from chin outward' },
    cues: ['Keep all 4 fingers extended and together.', 'Touch your fingertips near your chin and move forward.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: true, r: true, k: true }, h);
      if (f === 1 && !p.nearChin) h.push('Bring your flat fingertips up to your chin');
      const ok = f === 1 && p.nearChin;
      return { match: ok, confidence: f * 0.65 + (p.nearChin ? 0.35 : 0), feedback: h };
    }
  },
  {
    id: 'I LOVE YOU', label: 'I LOVE YOU', category: 'word',
    svgPose: { i: 1, m: 0, r: 0, k: 1, thumb: 'out' },
    cues: ['Extend your thumb, index finger, and pinky finger.', 'Curl your middle and ring fingers down.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: true, m: false, r: false, k: true }, h);
      if (!p.thumbOut) h.push('Stick your thumb out to the side');
      return { match: f === 1 && p.thumbOut, confidence: f * 0.75 + (p.thumbOut ? 0.25 : 0), feedback: h };
    }
  },
  {
    id: 'YES', label: 'YES', category: 'word',
    svgPose: { i: 0, m: 0, r: 0, k: 0, thumb: 'front', motion: 'Nod fist up and down like a head' },
    cues: ['Make an "S" fist with your thumb across the front.', 'Nod your fist up and down like nodding your head.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: false, m: false, r: false, k: false }, h);
      return { match: f === 1, confidence: f, feedback: h };
    }
  },
  {
    id: 'NO', label: 'NO', category: 'word',
    svgPose: { i: 0.5, m: 0.5, r: 0, k: 0, thumb: 'pinch-im' },
    cues: ['Extend index and middle fingers together.', 'Tap them onto your thumb like a snapping beak.'],
    evaluate(p) {
      const h = [];
      const tap = p.pinchThumbIndex < 0.52 && p.pinchThumbMiddle < 0.58;
      const closed = !p.ring.extended && !p.pinky.extended;
      if (!tap) h.push('Pinch index & middle fingertips onto your thumb');
      if (!closed) h.push('Curl your ring and pinky fingers down');
      return { match: tap && closed, confidence: (tap ? 0.6 : 0.2) + (closed ? 0.4 : 0), feedback: h };
    }
  },
  {
    id: 'GOOD', label: 'GOOD', category: 'word',
    svgPose: { i: 0, m: 0, r: 0, k: 0, thumb: 'up' },
    cues: ['Make a closed fist and point your thumb straight up.'],
    evaluate(p) {
      const h = [];
      const f = checkFingers(p, { i: false, m: false, r: false, k: false }, h);
      if (!p.thumbUp) h.push('Point your thumb straight up');
      return { match: f === 1 && p.thumbUp, confidence: f * 0.65 + (p.thumbUp ? 0.35 : 0), feedback: h };
    }
  },
  {
    id: 'OK', label: 'OK', category: 'word',
    svgPose: { i: 0.4, m: 1, r: 1, k: 1, thumb: 'pinch-idx' },
    cues: ['Pinch thumb and index tips into a circle.', 'Raise middle, ring, and pinky fingers up.'],
    evaluate(p) {
      return LESSONS.find(l => l.id === 'F').evaluate(p);
    }
  }
];

// Clean Schematic SVG Hand Diagram Renderer
export function renderSignSVG(lesson) {
  const pose = lesson.svgPose || {};
  const rot = pose.down ? 180 : pose.sideways ? -90 : 0;

  // Finger tip Y positions (palm center around y=125)
  const fSpec = [
    { x: 64,  len: 66, state: pose.i, name: 'I', dx: pose.crossed ? 10 : pose.spread ? -6 : 0 },
    { x: 88,  len: 74, state: pose.m, name: 'M', dx: pose.crossed ? -8 : pose.spread ? 6 : 0 },
    { x: 112, len: 68, state: pose.r, name: 'R', dx: 0 },
    { x: 134, len: 54, state: pose.k, name: 'K', dx: 0 }
  ];

  let fingersSvg = '';
  for (const f of fSpec) {
    if (f.state === 1) {
      // Extended finger
      fingersSvg += `<line x1="${f.x}" y1="106" x2="${f.x + f.dx}" y2="${106 - f.len}" stroke="#38bdf8" stroke-width="14" stroke-linecap="round"/>`;
      fingersSvg += `<circle cx="${f.x + f.dx}" cy="${106 - f.len}" r="5" fill="#e0f2fe"/>`;
    } else if (f.state > 0) {
      // Curved / half-bent finger
      fingersSvg += `<path d="M ${f.x} 106 Q ${f.x - 10} ${106 - f.len * 0.65} ${f.x - 20} ${106 - f.len * 0.4}" fill="none" stroke="#38bdf8" stroke-width="14" stroke-linecap="round"/>`;
    } else {
      // Curled finger knuckle pill
      fingersSvg += `<rect x="${f.x - 7}" y="98" width="14" height="24" rx="7" fill="#1e3a5f" stroke="#38bdf8" stroke-width="2.5"/>`;
    }
  }

  // Thumb rendering
  let thumbSvg = '';
  if (pose.thumb === 'out') {
    thumbSvg = `<line x1="56" y1="138" x2="18" y2="112" stroke="#fbbf24" stroke-width="14" stroke-linecap="round"/>`;
  } else if (pose.thumb === 'up') {
    thumbSvg = `<line x1="56" y1="126" x2="36" y2="68" stroke="#fbbf24" stroke-width="14" stroke-linecap="round"/>`;
  } else if (pose.thumb === 'side-up' || pose.thumb === 'side') {
    thumbSvg = `<line x1="52" y1="134" x2="46" y2="92" stroke="#fbbf24" stroke-width="13" stroke-linecap="round"/>`;
  } else if (pose.thumb === 'pinch-idx' || pose.thumb === 'pinch-im') {
    thumbSvg = `<path d="M 56 138 Q 36 112 52 88" fill="none" stroke="#fbbf24" stroke-width="13" stroke-linecap="round"/>`;
  } else {
    // Tucked across palm
    thumbSvg = `<line x1="54" y1="132" x2="112" y2="122" stroke="#fbbf24" stroke-width="12" stroke-linecap="round"/>`;
  }

  const motionBadge = pose.motion
    ? `<text x="95" y="188" text-anchor="middle" fill="#fbbf24" font-size="10.5" font-weight="600">↻ ${pose.motion}</text>`
    : '';

  return `
    <svg viewBox="0 0 190 198" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <g transform="rotate(${rot} 95 115)">
        <!-- Palm -->
        <rect x="52" y="102" width="90" height="58" rx="22" fill="#0f2942" stroke="#38bdf8" stroke-width="3"/>
        ${fingersSvg}
        ${thumbSvg}
      </g>
      ${motionBadge}
    </svg>
  `;
}
