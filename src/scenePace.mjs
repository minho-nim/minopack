// Ignore startup hitches and isolated stalls. A stable 30 Hz screen is fine.
export function slowWindow(gaps) {
  if(gaps.length < 12)return false;
  // A missed frame may alternate with a fast one. Cap outliers so a single
  // long task cannot put an otherwise smooth screen in the lighter mode.
  // Repeated three-frame gaps can hide in a smooth average.
  if(gaps.filter(ms=>ms>=48).length >= gaps.length/5)return true;
  return gaps.reduce((total,ms)=>total+Math.min(ms,85),0) / gaps.length > 38;
}
