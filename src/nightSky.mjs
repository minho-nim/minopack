// Approximate lunar elongation from mean angles at J2000 and the largest
// longitude corrections. The artwork uses an illustrative arc, not an ephemeris.
export function moonPhase(epoch) {
  const d = epoch / 86400000 - 10957.5;
  const rad = Math.PI / 180;
  const D = (297.85 + 12.190749 * d) * rad;
  const M = (357.53 + .9856003 * d) * rad;
  const L = (134.96 + 13.064993 * d) * rad;
  const angle = D + rad * (6.289 * Math.sin(L) - 1.915 * Math.sin(M)
    + 1.274 * Math.sin(2*D-L) + .658 * Math.sin(2*D) + .214 * Math.sin(2*L));
  const c = Math.cos(angle);
  return {
    light: (1-c)/2,
    waxing: Math.sin(angle) > 0,
    path: 'M 20 1 A 19 19 0 0 1 20 39 A '+Math.abs(19*c)+' 19 0 0 '+(c<0?1:0)+' 20 1 Z',
  };
}

export function newYear(epoch) {
  const local = new Date(epoch + 9*3600000);
  return local.getUTCMonth() === 0 && local.getUTCDate() === 1 &&
    local.getUTCHours() === 0 && local.getUTCMinutes() < 5;
}

// Keep the moon clear of the central clock while it rises and sets.
export function moonTop(epoch) {
  const hour=((epoch/3600000+9+12)%24)-12;
  return 12+Math.min(12,hour*hour*.23);
}
