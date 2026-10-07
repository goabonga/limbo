// The sister, crouching at the edge of the forest at the end of the path.
export function drawGirl(b, x, y, time) {
  const breath = Math.sin(time * 1.8) * 0.5;
  b.push().translate(x, y).scale(-1, 1);
  b.style(0.01, 0.03);
  // Folded legs and dress.
  b.poly([-14, 0, 12, 0, 8, -16, -4, -24 + breath, -12, -14]);
  b.limb(6, -2, 14, -12, 4);
  b.limb(14, -12, 18, 0, 3.6);
  // Back, arm around the knees and head bowed forward.
  b.taper(-6, -14, -2, -32 + breath, 9, 8);
  b.limb(-2, -30 + breath, 8, -20, 3);
  b.limb(8, -20, 15, -13, 2.8);
  b.circle(2, -40 + breath, 10, 22);
  // Hair falling down the back and a bow.
  b.poly([-8, -44 + breath, -2, -48 + breath, -6, -26 + breath, -11, -28 + breath]);
  b.tri(-6, -48 + breath, -14, -54 + breath, -13, -44 + breath);
  b.tri(-6, -48 + breath, -2, -57 + breath, -9, -55 + breath);
  b.pop();
}
