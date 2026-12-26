import React, { useEffect, useRef } from 'react';

// A pair of four-sided pyramids sharing a base, projected into the video frame.
const vertices = [[0,-1.45,0],[.62,0,0],[0,0,.62],[-.62,0,0],[0,0,-.62],[0,1.45,0]];
const faces = [[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]];
const clip = value => Math.max(0, Math.min(1, value));

function projectCrystal(ctx, x, y, depth, spin, tilt, size) {
  const sin = Math.sin(spin), cos = Math.cos(spin);
  const s = Math.sin(tilt), c = Math.cos(tilt);
  const points = vertices.map(([a,b,d]) => {
    const u = a*cos - d*sin, v = a*sin + d*cos;
    const z = depth + size*(b*s + v*c);
    const scale = 800/(800-z);
    return [450+(x+size*u)*scale, 485+(y+size*(b*c-v*s))*scale, z];
  });
  for (const [i,j,k] of faces) {
    const [a,b,d] = [points[i],points[j],points[k]];
    const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
    const vx=d[0]-a[0], vy=d[1]-a[1], vz=d[2]-a[2];
    const nz=ux*vy-uy*vx;
    if (nz <= 0) continue;
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz;
    const light=clip((-.45*nx-.72*ny+.51*nz)/Math.hypot(nx,ny,nz));
    ctx.fillStyle = 'hsl('+(32+20*light)+' 98% '+(34+58*light)+'%)';
    ctx.beginPath();
    ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(d[0],d[1]);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

export default function RankCrystals({ videoRef }) {
  const canvas = useRef(null);
  useEffect(() => {
    const video = videoRef.current;
    const ctx = canvas.current.getContext('2d');
    if (!video || !ctx) return;
    let frame;
    function paint() {
      cancelAnimationFrame(frame);
      ctx.clearRect(0,0,900,1120);
      // The promotion happens 1.2 seconds into every clip.
      const t = video.currentTime - 1.2;
      if (t >= 0 && t < 2.25) {
        ctx.save();
        ctx.beginPath(); ctx.rect(0,0,900,835); ctx.clip();
        ctx.strokeStyle = '#ffeab199';
        for (let i=0; i<24; i++) {
          const phase = i*2.4, age=t-(i%5)*.035;
          if (age<=0) continue;
          const side = i%2 ? -1 : 1;
          const x = side*(110+(235+77*Math.cos(phase))*(1-Math.exp(-3.5*age)));
          const y = 32-(235+198*Math.sin(phase))*age+220*age*age;
          const depth = (i-12)*15 + 50*Math.sin(phase+age);
          ctx.globalAlpha = clip(age*7)*clip((2.2-age)/.62)*clip((800-y-485)/80);
          projectCrystal(ctx,x,y,depth,phase+age*4,phase+age*5.4,7+(i%4)*3);
        }
        ctx.restore();
      }
      if (!video.paused && !video.ended && t<2.25) frame=requestAnimationFrame(paint);
    }
    video.addEventListener('playing',paint);
    video.addEventListener('seeked',paint);
    paint();
    return () => {
      cancelAnimationFrame(frame);
      video.removeEventListener('playing',paint);
      video.removeEventListener('seeked',paint);
    };
  }, [videoRef]);
  return <canvas ref={canvas} width="900" height="1120" aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none" />;
}
