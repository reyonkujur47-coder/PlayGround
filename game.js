(() => {
  const canvas = document.getElementById('world'), ctx = canvas.getContext('2d');
  const mini = document.getElementById('minimap'), mctx = mini.getContext('2d');
  const big = document.getElementById('bigmap'), bctx = big.getContext('2d');
  const W = 2600, H = 2050, roadW = 116, step = 440;
  const roadsX = [220,660,1100,1540,1980,2420], roadsY = [220,660,1100,1540,1920];
  let vw=innerWidth, vh=innerHeight, dpr=1, last=0, started=false, cash=2450, toastTimer=0, completionTimer=0;
  let camera={x:0,y:0};
  const player={x:1090,y:1100,angle:-Math.PI/2,speed:0,onBike:false,footSpeed:190,bikeSpeed:415};
  const missions=[
    {x:1980,y:1540,title:'The Long Way Home',desc:'Ride to the waterfront and meet Nia.',reward:250},
    {x:660,y:660,title:'Coffee, On The Run',desc:'Pick up a little something for the studio.',reward:400},
    {x:1540,y:220,title:'Last Light Delivery',desc:'Get the parcel to the hilltop before sunset.',reward:550}
  ]; let missionIndex=0;
  const bikes=[{x:1090,y:1100,color:'#e9bf79',angle:.1},{x:2060,y:1120,color:'#e76851',angle:Math.PI},{x:630,y:1540,color:'#3f837b',angle:0}];
  const colors=['#d9bda0','#c9d2c3','#d8c6a9','#a9beb2','#d8b7a4','#b9c9c4','#d4c398','#b4c6bc'];
  const buildings=[], trees=[], cars=[];
  let seed=38127; const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  function resize(){vw=innerWidth;vh=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(vw*dpr);canvas.height=Math.round(vh*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
  addEventListener('resize',resize);resize();
  // Blocks, courtyard gardens, palms and parked traffic give every district a distinct rhythm.
  for(let ix=0;ix<roadsX.length-1;ix++) for(let iy=0;iy<roadsY.length-1;iy++){
    const left=roadsX[ix]+roadW/2+13, top=roadsY[iy]+roadW/2+13, bw=roadsX[ix+1]-roadsX[ix]-roadW-26, bh=roadsY[iy+1]-roadsY[iy]-roadW-26;
    if(ix===0&&iy===3) continue;
    const count=2+Math.floor(rand()*3);
    for(let n=0;n<count;n++){
      const cols=2, rows=2, cw=bw/cols, ch=bh/rows, col=n%2,row=Math.floor(n/2);
      let x=left+col*cw+10+rand()*12,y=top+row*ch+10+rand()*12,w=cw-25-rand()*12,h=ch-25-rand()*12;
      if(rand()<.18){w*=.64;h*=.72;x+=12;y+=9}
      buildings.push({x,y,w,h,color:colors[Math.floor(rand()*colors.length)],height:18+rand()*37,roof:rand()});
    }
    for(let t=0;t<5;t++) trees.push({x:left+rand()*bw,y:top+rand()*bh,size:9+rand()*6,palm:rand()>.42});
  }
  // The waterfront boardwalk, light park and marina.
  const park={x:50,y:1690,w:550,h:250};
  for(let i=0;i<32;i++) trees.push({x:park.x+rand()*park.w,y:park.y+rand()*park.h,size:9+rand()*8,palm:i%3===0});
  for(let i=0;i<20;i++){
    const ry=roadsY[Math.floor(rand()*roadsY.length)], rx=roadsX[Math.floor(rand()*roadsX.length)];
    cars.push({x:rx+(rand()-.5)*roadW*.55,y:ry+(rand()-.5)*roadW*.55,a:rand()<.5?0:Math.PI/2,c:['#d9e0d5','#d99b69','#677d78','#e9c47d'][Math.floor(rand()*4)]});
  }
  const keys={};
  addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(e.key.toLowerCase()==='e'||e.key===' ')interact();if(e.key.toLowerCase()==='m')toggleMap()});
  addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
  const $=id=>document.getElementById(id);
  $('start-button').onclick=()=>{started=true;$('start-overlay').classList.add('hidden');if(innerWidth<700)$('mobile-controls').style.display='block'};
  $('map-button').onclick=toggleMap;$('close-map').onclick=toggleMap;
  $('sound-button').onclick=()=>{const s=$('sound-button');s.classList.toggle('muted');s.innerHTML=s.classList.contains('muted')?'♫ <span>SOUND OFF</span>':'♫ <span>SOUND ON</span>';showToast(s.classList.contains('muted')?'Ambient sound muted':'Ambient sound on')};
  function toggleMap(){ $('map-overlay').classList.toggle('show'); if($('map-overlay').classList.contains('show'))drawMap(bctx,900,620,true); }
  function showToast(text){const t=$('toast');t.textContent=text;t.classList.add('show');toastTimer=2.2}
  function interact(){if(!started)return; if(player.onBike){player.onBike=false;player.speed=0;showToast('Parked up. Take in the view.');return}let nearest=null,dist=100;for(const b of bikes){const d=Math.hypot(player.x-b.x,player.y-b.y);if(d<dist){dist=d;nearest=b}}if(nearest){player.onBike=true;player.x=nearest.x;player.y=nearest.y;player.angle=nearest.angle;showToast('Bike acquired — ride safe!')}else{const m=missions[missionIndex];if(Math.hypot(player.x-m.x,player.y-m.y)<90)completeMission();else showToast('Nothing to interact with nearby')}}
  $('action-button').addEventListener('pointerdown',e=>{e.preventDefault();interact()});
  let joy={x:0,y:0,active:false};const stick=$('stick'),knob=$('stick-knob');
  stick.addEventListener('pointerdown',e=>{e.preventDefault();stick.setPointerCapture(e.pointerId);joy.active=true;moveJoy(e)});
  stick.addEventListener('pointermove',e=>{if(joy.active)moveJoy(e)});
  stick.addEventListener('pointerup',()=>{joy.active=false;joy.x=joy.y=0;knob.style.transform='translate(0,0)'});
  function moveJoy(e){const r=stick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),max=39,k=Math.min(1,max/(len||1));joy.x=dx*k/max;joy.y=dy*k/max;knob.style.transform=`translate(${dx*k}px,${dy*k}px)`}
  $('run-button').addEventListener('pointerdown',()=>keys.shift=true);$('run-button').addEventListener('pointerup',()=>keys.shift=false);$('run-button').addEventListener('pointercancel',()=>keys.shift=false);
  function completeMission(){const m=missions[missionIndex];cash+=m.reward;missionIndex=(missionIndex+1)%missions.length;$('cash').textContent='$ '+cash.toLocaleString();$('mission-complete').classList.add('show');completionTimer=2.3;showToast('New destination added to your map');updateMission()}
  function updateMission(){const m=missions[missionIndex];$('mission-title').textContent=m.title;$('mission-description').textContent=m.desc;$('mission-number').textContent=String(missionIndex+1).padStart(2,'0')+' / 03';$('mission-reward').textContent='$'+m.reward}
  function roundRect(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
  function drawWorld(){
    const c=ctx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,vw,vh);
    camera.x=Math.max(0,Math.min(W-vw,player.x-vw*.5));camera.y=Math.max(0,Math.min(H-vh,player.y-vh*.5));
    c.save();c.translate(-camera.x,-camera.y);
    // warm coastal land and layered water
    c.fillStyle='#9db9a0';c.fillRect(0,0,W,H);
    c.fillStyle='#71a9a0';c.fillRect(0,1810,W,240);
    c.fillStyle='#80b5a8';c.beginPath();c.moveTo(0,1775);c.bezierCurveTo(450,1755,640,1808,1050,1775);c.bezierCurveTo(1500,1740,1950,1794,2600,1750);c.lineTo(2600,1830);c.bezierCurveTo(2000,1860,1500,1802,1050,1842);c.bezierCurveTo(650,1880,430,1820,0,1850);c.closePath();c.fill();
    c.fillStyle='#d9c99e';c.fillRect(0,1793,W,17);c.fillStyle='#f0d7a8';c.fillRect(0,1794,W,4);
    // parks
    c.fillStyle='#7fa78a';roundRect(c,park.x,park.y,park.w,park.h,28);
    c.fillStyle='#b9c9a1';c.globalAlpha=.55;for(let i=0;i<8;i++){c.beginPath();c.arc(park.x+35+i*66,park.y+125+Math.sin(i)*28,33,0,7);c.fill()}c.globalAlpha=1;
    // roadbeds
    c.fillStyle='#687a73';for(const x of roadsX)c.fillRect(x-roadW/2-5,0,roadW+10,H);for(const y of roadsY)c.fillRect(0,y-roadW/2-5,W,roadW+10);
    c.fillStyle='#465650';for(const x of roadsX)c.fillRect(x-roadW/2,0,roadW,H);for(const y of roadsY)c.fillRect(0,y-roadW/2,W,roadW);
    // sidewalks and lane markings
    c.fillStyle='#b5b59d';for(const x of roadsX){c.fillRect(x-roadW/2-4,0,4,H);c.fillRect(x+roadW/2,0,4,H)}for(const y of roadsY){c.fillRect(0,y-roadW/2-4,W,4);c.fillRect(0,y+roadW/2,W,4)}
    c.strokeStyle='#d9c48e';c.lineWidth=2;c.setLineDash([17,18]);for(const x of roadsX){c.beginPath();c.moveTo(x,0);c.lineTo(x,H);c.stroke()}for(const y of roadsY){c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke()}c.setLineDash([]);
    // zebra crossings at intersections
    c.fillStyle='#d6d3bb';for(const x of roadsX)for(const y of roadsY){for(let i=-4;i<=4;i++){c.fillRect(x-57+i*13,y-roadW/2+6,7,17);c.fillRect(x-57+i*13,y+roadW/2-23,7,17);c.fillRect(x-roadW/2+6,y-57+i*13,17,7);c.fillRect(x+roadW/2-23,y-57+i*13,17,7)}}
    // plazas and painted parking bays
    c.strokeStyle='#b7b69e';c.lineWidth=1.5;for(const x of roadsX)for(const y of roadsY){c.beginPath();c.arc(x,y,28,0,Math.PI*2);c.stroke()}
    for(const car of cars)drawCar(car);
    // building shadows, foundations and sunlit roofs
    for(const b of buildings){c.fillStyle='#334a43';roundRect(c,b.x+9,b.y+12,b.w,b.h,7);c.fillStyle='#72877b';roundRect(c,b.x-3,b.y-3,b.w+6,b.h+6,7);c.fillStyle=b.color;roundRect(c,b.x,b.y,b.w,b.h,6);
      c.fillStyle='rgba(255,244,211,.23)';c.fillRect(b.x+7,b.y+6,b.w-14,4);
      c.fillStyle='#87988b';if(b.roof>.45){roundRect(c,b.x+b.w*.28,b.y+b.h*.28,b.w*.38,b.h*.3,4);c.fillStyle='#c1b695';c.fillRect(b.x+b.w*.34,b.y+b.h*.34,b.w*.25,4)}else{c.fillRect(b.x+b.w*.12,b.y+b.h*.25,b.w*.25,5);c.fillRect(b.x+b.w*.56,b.y+b.h*.62,b.w*.28,4)}
      c.fillStyle='rgba(235,220,183,.55)';for(let j=0;j<Math.floor(b.w/24);j++){c.fillRect(b.x+13+j*24,b.y+b.h-6,9,2)} }
    for(const t of trees)drawTree(t);
    // outdoor cafe furniture and planters along promenade
    c.fillStyle='#ead8b4';for(let i=0;i<9;i++){c.beginPath();c.arc(100+i*55,1778,9,0,7);c.fill();c.fillStyle='#8c6950';c.fillRect(95+i*55,1790,10,3);c.fillStyle='#ead8b4'}
    // mission beacon and route ribbon
    const m=missions[missionIndex], d=Math.hypot(m.x-player.x,m.y-player.y);
    c.save();c.setLineDash([8,12]);c.strokeStyle='rgba(245,207,137,.7)';c.lineWidth=3;c.beginPath();c.moveTo(player.x,player.y);c.lineTo(m.x,m.y);c.stroke();c.restore();
    const pulse=1+Math.sin(performance.now()/270)*.12;c.fillStyle='rgba(240,193,118,.2)';c.beginPath();c.arc(m.x,m.y,32*pulse,0,7);c.fill();c.fillStyle='#f1c47b';c.beginPath();c.arc(m.x,m.y,9,0,7);c.fill();c.fillStyle='#fff2d6';c.beginPath();c.arc(m.x,m.y,3,0,7);c.fill();
    // other small pedestrians
    for(let i=0;i<8;i++){const px=350+i*262,py=330+(i%3)*410;if(Math.hypot(px-player.x,py-player.y)>80){c.fillStyle='#556d65';c.beginPath();c.ellipse(px+2,py+5,5,3,0,0,7);c.fill();c.fillStyle=['#e59b72','#445f80','#f0dfb2'][i%3];c.beginPath();c.arc(px,py,4,0,7);c.fill()}}
    drawPlayer();c.restore();
    $('mission-distance').textContent=Math.round(d/1.5)+' m';$('progress-fill').style.width=Math.max(0,Math.min(100,(1-d/1200)*100))+'%';
    $('mode-label').textContent=player.onBike?'ON BIKE':'ON FOOT';$('speed-label').textContent=Math.round(Math.abs(player.speed)*.22)+' KM/H';$('action-button').querySelector('small').textContent=player.onBike?'PARK':'INTERACT';
    drawMap(mctx,168,142,false);
  }
  function drawTree(t){const c=ctx;c.fillStyle='rgba(30,53,43,.22)';c.beginPath();c.ellipse(t.x+5,t.y+8,t.size*1.35,t.size*.78,0,0,7);c.fill();c.fillStyle='#755f45';c.fillRect(t.x-2,t.y-1,4,9);const g=c.createRadialGradient(t.x-3,t.y-5,2,t.x,t.y,t.size);g.addColorStop(0,t.palm?'#769b76':'#729077');g.addColorStop(1,t.palm?'#3e705f':'#456d59');c.fillStyle=g;c.beginPath();c.arc(t.x,t.y,t.size,0,7);c.fill();if(t.palm){c.strokeStyle='#a1b77f';c.lineWidth=1.3;for(let i=0;i<5;i++){const a=i*Math.PI*2/5;c.beginPath();c.moveTo(t.x,t.y);c.quadraticCurveTo(t.x+Math.cos(a)*t.size*.65,t.y+Math.sin(a)*t.size*.5,t.x+Math.cos(a)*t.size*1.3,t.y+Math.sin(a)*t.size*1.05);c.stroke()}}}
  function drawCar(car){const c=ctx;c.save();c.translate(car.x,car.y);c.rotate(car.a);c.fillStyle='#263a35';roundRect(c,-17,-10,37,22,6);c.fillStyle=car.c;roundRect(c,-19,-12,38,22,6);c.fillStyle='#526e68';roundRect(c,-9,-9,16,16,4);c.fillStyle='#d9e0ca';c.fillRect(15,-7,3,4);c.fillRect(15,3,3,4);c.fillStyle='#303c38';c.fillRect(-12,-14,8,3);c.fillRect(7,-14,8,3);c.fillRect(-12,10,8,3);c.fillRect(7,10,8,3);c.restore()}
  function drawPlayer(){const c=ctx;c.save();c.translate(player.x,player.y);c.rotate(player.angle);c.scale(1.35,1.35);c.fillStyle='rgba(24,44,37,.32)';c.beginPath();c.ellipse(4,8,15,9,0,0,7);c.fill();if(player.onBike){c.fillStyle='#202e2c';roundRect(c,-17,-7,34,14,7);c.fillStyle='#d8a85f';roundRect(c,-7,-6,16,12,5);c.fillStyle='#d2d7bf';c.beginPath();c.arc(15,0,4,0,7);c.fill();c.fillStyle='#38413a';c.beginPath();c.arc(-15,0,4,0,7);c.fill();c.fillStyle='#283b38';c.beginPath();c.arc(1,0,5,0,7);c.fill();c.fillStyle='#edc18a';c.beginPath();c.arc(5,0,3.8,0,7);c.fill();c.fillStyle='#334d53';roundRect(c,-3,-5,9,10,3);c.fillStyle='#dbc59f';c.beginPath();c.arc(9,0,2.4,0,7);c.fill()}else{c.fillStyle='#293e3b';c.beginPath();c.ellipse(0,6,6,8,0,0,7);c.fill();c.fillStyle='#e3b579';c.beginPath();c.arc(0,-2,5,0,7);c.fill();c.fillStyle='#d9e2d4';roundRect(c,-4,-1,8,10,3);c.fillStyle='#344d4a';roundRect(c,-4,8,3,5,1);roundRect(c,2,8,3,5,1);c.fillStyle='#e9c181';c.beginPath();c.arc(0,-4,5,Math.PI,0);c.fill()}c.restore()}
  function drawMap(c,w,h,large){c.clearRect(0,0,w,h);c.fillStyle='#94b39b';c.fillRect(0,0,w,h);const sx=w/W,sy=h/H;c.save();c.scale(sx,sy);c.fillStyle='#73aaa0';c.fillRect(0,1810,W,240);c.fillStyle='#dac99c';c.fillRect(0,1793,W,17);c.fillStyle='#7fa78a';c.fillRect(park.x,park.y,park.w,park.h);c.fillStyle='#4b6058';for(const x of roadsX)c.fillRect(x-roadW/2,0,roadW,H);for(const y of roadsY)c.fillRect(0,y-roadW/2,W,roadW);c.fillStyle='#d5c293';for(const b of buildings)c.fillRect(b.x,b.y,b.w,b.h);const m=missions[missionIndex];c.strokeStyle='rgba(244,199,125,.65)';c.lineWidth=large?5:9;c.setLineDash([22,22]);c.beginPath();c.moveTo(player.x,player.y);c.lineTo(m.x,m.y);c.stroke();c.setLineDash([]);c.fillStyle='#efc27b';c.beginPath();c.arc(m.x,m.y,large?19:32,0,7);c.fill();c.fillStyle='#fff0d4';c.beginPath();c.arc(m.x,m.y,large?8:13,0,7);c.fill();c.fillStyle='#f7f4e8';c.beginPath();c.arc(player.x,player.y,large?17:28,0,7);c.fill();c.strokeStyle='#233b37';c.lineWidth=large?5:10;c.stroke();c.restore();if(large){c.fillStyle='rgba(8,24,24,.75)';c.font='500 15px DM Mono';c.fillText('OLD TOWN',w*.42,h*.32);c.fillText('WATERFRONT',w*.07,h*.91);c.fillText('PORT AZURE',w*.68,h*.55);c.fillStyle='#eed19a';c.font='500 12px DM Mono';c.fillText('NEXT STOP',m.x/W*w+13,m.y/H*h-12)}}
  function blocked(x,y,r){if(x<20||y<20||x>W-20||y>1818)return true;for(const b of buildings){if(x+r>b.x&&x-r<b.x+b.w&&y+r>b.y&&y-r<b.y+b.h)return true}return false}
  function update(dt){if(!started||$('map-overlay').classList.contains('show'))return;let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+joy.x,dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+joy.y;const len=Math.hypot(dx,dy);if(len>1){dx/=len;dy/=len}const moving=len>.08;let max=player.onBike?player.bikeSpeed:player.footSpeed*(keys.shift?1.55:1);if(player.onBike){const target=moving?max:0;player.speed+=(target-player.speed)*Math.min(1,dt*2.7);if(moving)player.angle=Math.atan2(dy,dx)}else{player.speed=moving?max:0;if(moving)player.angle=Math.atan2(dy,dx)}
    const speed=player.onBike?player.speed:max, nx=player.x+dx*speed*dt,ny=player.y+dy*speed*dt,r=player.onBike?13:8;if(!blocked(nx,player.y,r))player.x=nx;if(!blocked(player.x,ny,r))player.y=ny;
    if(Math.hypot(player.x-missions[missionIndex].x,player.y-missions[missionIndex].y)<56)completeMission();
    if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('show')}if(completionTimer>0){completionTimer-=dt;if(completionTimer<=0)$('mission-complete').classList.remove('show')}
  }
  function frame(t){const dt=Math.min(.04,(t-last)/1000||0);last=t;update(dt);drawWorld();requestAnimationFrame(frame)}
  mini.height=142;$('map-card')?.addEventListener('click',toggleMap);
  $('map-button').addEventListener('click',e=>e.stopPropagation());
  requestAnimationFrame(frame);
})();
