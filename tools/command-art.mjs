export function commandGlobe() {
  const layers=Array.from({length:4},()=>[]);
  const tilt=.37, r=218, cx=380, cy=264;
  for(let i=0;i<4200;i++){
    const y=1-2*(i+.5)/4200;
    const a=i*2.39996323;
    const radius=Math.sqrt(1-y*y);
    const x=Math.cos(a)*radius, z=Math.sin(a)*radius;
    if(z<0)continue;
    const index=Math.min(3,Math.floor(z*4));
    const sx=cx+r*(x*Math.cos(tilt)-y*Math.sin(tilt));
    const sy=cy+r*(x*Math.sin(tilt)+y*Math.cos(tilt));
    layers[index].push('M'+sx.toFixed(1)+' '+sy.toFixed(1)+'h.1');
  }
  return '<svg class="command-globe" viewBox="0 0 760 500" aria-hidden="true" focusable="false">'+
    '<circle cx="380" cy="264" r="218" class="globe-shell"/>'+
    '<ellipse class="globe-guide" cx="380" cy="264" rx="218" ry="100" transform="rotate(-19 380 264)"/>'+
    '<ellipse class="globe-guide" cx="380" cy="264" rx="101" ry="218" transform="rotate(-19 380 264)"/>'+
    layers.map((paths,i)=>'<path class="globe-density depth-'+i+'" d="'+paths.join('')+'"/>').join('')+
    '<g class="globe-connections"><path d="M191 322Q221 111 361 149T571 242M268 246Q398 7 538 213M361 149Q425 229 475 348M475 348Q536 208 627 321"/>'+
    '<circle cx="191" cy="322" r="4"/><circle cx="268" cy="246" r="4"/><circle cx="361" cy="149" r="5"/>'+
    '<circle cx="475" cy="348" r="5"/><circle cx="538" cy="213" r="4"/><circle cx="571" cy="242" r="4"/></g></svg>';
}
