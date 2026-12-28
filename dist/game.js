'use strict';
const {directions:DIR,names,generate,flipArrows}=Puzzle3D;
const $=id=>document.getElementById(id),canvas=$('canvas'),renderer=typeof DepthRenderer==='function'?new DepthRenderer(canvas):null;
const CAMERA_DISTANCE=48;
function randomSeed(){const data=new Uint32Array(1);crypto.getRandomValues(data);return data[0]}
let blocks=[],initial=[],dims=[8,8,16],total=1024,shuffles=5,usedShuffles=0,startedAt=null,finishedMs=null,best=null,yaw=-.6,pitch=-1.2,zoom=1,panX=0,panY=0,width=600,height=600,faces=[],selectedId=null,hoverId=null,locked=false,frame=0;
const normals=DIR;
const bases=[[[0,0,1],[0,1,0]],[[0,0,1],[0,1,0]],[[1,0,0],[0,0,1]],[[1,0,0],[0,0,1]],[[1,0,0],[0,1,0]],[[1,0,0],[0,1,0]]];
const add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
// Orientation maps puzzle-centered coordinates into screen coordinates.
let orientation=null,orientationYaw=null,orientationPitch=null;
function viewMatrix(){if(!orientation||orientationYaw!==yaw||orientationPitch!==pitch){const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch);orientation=[[c,-s,0],[a*s,a*c,-b],[b*s,b*c,a]];orientationYaw=yaw;orientationPitch=pitch}return orientation}
function camera(p){return viewMatrix().map(row=>dot(row,p))}
// The stack's long axis projects upward when -sin(pitch) is positive.
function spinDirection(tilt){
  return Math.sin(tilt)>1e-10 ? -1 : 1;
}
function turnStack(axis,angle){
  if(axis==='horizontal')yaw+=angle*spinDirection(pitch);
  else pitch+=angle;
}
let cachedScale=1;
function computeScale(){return Math.min(width,height)*.78/Math.hypot(...dims)*zoom}
function scale(){return cachedScale}
function project(p){const q=camera(p),distance=CAMERA_DISTANCE-q[2],s=cachedScale*CAMERA_DISTANCE/Math.max(1,distance);return [width/2+panX+q[0]*s,height*.49+panY-q[1]*s,q[2]]}
function uncamera(q){const m=viewMatrix();return[0,1,2].map(i=>q.reduce((sum,v,j)=>sum+v*m[j][i],0))}

function exposedFace(b,f,map){if(moves.has(b.id))return true;const n=normals[f],axis=n.findIndex(v=>v!==0),other=[0,1,2].filter(i=>i!==axis),p=[...b.p];p[axis]+=n[axis]>0?b.s[axis]:-1;for(let a=0;a<b.s[other[0]];a++)for(let c=0;c<b.s[other[1]];c++){p[other[0]]=b.p[other[0]]+a;p[other[1]]=b.p[other[1]]+c;if(!map.has(p.join(',')))return true}return false}
// Freeze a single clock shared by the timer, shuffles and moving pieces.
let settingsOpened=null;
let pausedDuration=0;
function gameNow(){
  return (settingsOpened??performance.now())-pausedDuration;
}
function resumeGame(){
  if(settingsOpened===null)return;
  pausedDuration+=performance.now()-settingsOpened;
  settingsOpened=null;
  applyAppearance(preferences);
  requestPaint();
}
function closeSettings(){
  $('settings').close();
  resumeGame();
}
let shuffleAnimation=null;
const shuffleDuration=1000;
function smooth(t){
  return t*t*(3-2*t);
}
function shufflePose(now){
  if(!shuffleAnimation)return {spread:1,size:1};
  const t=(now-shuffleAnimation.start)/shuffleDuration;
  if(t>=1){
    if(startedAt!==null)startedAt+=shuffleDuration;
    shuffleAnimation=null;
    update();
    return {spread:1,size:1};
  }
  // Contract into a small cluster, spring apart, then settle into the grid.
  if(t<.42){
    const pull=Math.pow(t/.42,2);
    return {spread:1-.89*pull,size:1-.91*pull};
  }
  if(t<.76){
    const burst=1-Math.pow(1-(t-.42)/.34,3);
    return {spread:.11+1.18*burst,size:.09+.87*burst};
  }
  const settle=smooth((t-.76)/.24);
  return {spread:1.29-.29*settle,size:.96+.04*settle};
}
function applyShuffle(next){
  const changed=new Set(next.filter((b,i)=>b.d!==blocks[i].d).map(b=>b.id));
  blocks=next;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  shuffleAnimation=reduced?null:{changed,start:gameNow()};
  requestPaint();
}
function arrowAngle(block,now){
  if(!shuffleAnimation?.changed.has(block.id)||moves.has(block.id))return 0;
  const delay=310+block.p[2]*8;
  const t=Math.max(0,Math.min(1,(now-shuffleAnimation.start-delay)/320));
  return Math.PI*(1-t*t*(3-2*t));
}
function paint(){frame=0;cachedScale=computeScale();advanceMoves(gameNow());
const now=gameNow();
const pose=shufflePose(now);
const map=Puzzle3D.occupancy(blocks.filter(b=>!moves.has(b.id)));faces=[];
for(const b of visibleBlocks()){
  const turn=arrowAngle(b,now);
  const center=mul(position(b).map((v,i)=>v+(b.s[i]-1)/2-(dims[i]-1)/2),pose.spread);
  for(let f=0;f<6;f++){const normal=normals[f],trans=camera(normal),[u,v]=bases[f],c=add(center,normal.map((v,i)=>v*((b.s[i]/2-.035)*pose.size))),q=camera(c);if(dot(trans,[-q[0],-q[1],CAMERA_DISTANCE-q[2]])<=.001)continue;let rgb=blockRGB;if(b.id===selectedId)rgb=[255,220,110];if(b.id===hoverId)rgb=rgb.map(v=>Math.min(255,v+15));const shade=1-shadowStrength*(1-Math.max(0,dot(trans,[-.28,.42,.86])));faces.push({size:pose.size,b,c,u,v,normal,hu:u.reduce((s,x,i)=>s+Math.abs(x)*(b.s[i]/2-.035),0),hv:v.reduce((s,x,i)=>s+Math.abs(x)*(b.s[i]/2-.035),0),rgb:rgb.map(x=>x*shade),turn,direction:DIR[b.d],exposed:!!shuffleAnimation||exposedFace(b,f,map)})}}
if(renderer)renderer.render(faces,{camera,width,height,panX,panY,focal:cachedScale*CAMERA_DISTANCE,distance:CAMERA_DISTANCE});
if(settingsOpened===null&&(moves.size||shuffleAnimation))requestPaint();
}
function requestPaint(){if(!frame)frame=requestAnimationFrame(paint)}
function resize(){const r=canvas.getBoundingClientRect();width=r.width;height=r.height;const dpr=Math.min(2,window.devicePixelRatio||1);if(renderer)renderer.resize(width,height,dpr);requestPaint()}
function hit(x,y){const focal=cachedScale*CAMERA_DISTANCE,origin=uncamera([0,0,CAMERA_DISTANCE]),direction=uncamera([(x-width/2-panX)/focal,-(y-height*.49-panY)/focal,-1]);let closest=Infinity,found=null;for(const b of blocks){const pos=position(b);let enter=0,exit=Infinity;for(let i=0;i<3;i++){const low=pos[i]-dims[i]/2+.035,high=low+b.s[i]-.07;if(Math.abs(direction[i])<1e-9){if(origin[i]<low||origin[i]>high){enter=Infinity;break}}else{let t0=(low-origin[i])/direction[i],t1=(high-origin[i])/direction[i];if(t0>t1)[t0,t1]=[t1,t0];enter=Math.max(enter,t0);exit=Math.min(exit,t1)}}if(enter<=exit&&exit>0&&enter<closest){closest=enter;found=b}}return found}

function timeText(ms){const tenth=Math.floor(ms/100),seconds=Math.floor(tenth/10);return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')+'.'+tenth%10}
function elapsed(){return finishedMs??(startedAt===null?0:(shuffleAnimation?.start??gameNow())-startedAt)}
function beginRun(){if(!locked&&startedAt===null){startedAt=gameNow();$('startTimer').textContent='Run in progress';$('startTimer').disabled=true}}
let blockRGB=[255,255,255];
let shadowStrength=.32;
const preferences={blockColor:"#ffffff",shadow:32,speed:150,mode:'race',minutes:15,dark:false,background:"sage",shuffleLimit:5};
const settingsKey='arrow-drift-settings';
try{
  const saved=JSON.parse(localStorage.getItem(settingsKey));
  if(Array.from($('blockColor').options||[]).some(option=>option.value===saved?.blockColor)){
    preferences.blockColor=saved.blockColor;
  }
  if(Number.isInteger(saved?.shadow)&&saved.shadow>=0&&saved.shadow<=60)preferences.shadow=saved.shadow;
  preferences.dark=saved?.dark===true;
  if(Array.from($('background').options||[]).some(option=>option.value===saved?.background))preferences.background=saved.background;
  if(Number.isInteger(saved?.shuffleLimit)&&saved.shuffleLimit>=0&&saved.shuffleLimit<=99)preferences.shuffleLimit=saved.shuffleLimit;
  if([75,150,300].includes(saved?.speed))preferences.speed=saved.speed;
  if(saved?.mode==='trial')preferences.mode='trial';
  if(Number.isInteger(saved?.minutes)&&saved.minutes>=1&&saved.minutes<=120)preferences.minutes=saved.minutes;
}catch{}
const isTrial=()=>preferences.mode==='trial';
const limitMs=()=>preferences.minutes*60000;
function expireRound(){
  if(!isTrial()||locked||finishedMs!==null||elapsed()<limitMs())return false;
  finishedMs=limitMs();
  locked=true;
  $('resultLabel').textContent='TIME TRIAL';
  $('result').textContent='Time’s up';
  $('resultText').textContent=blocks.length+' pieces left.';
  $('continue').textContent='Try a new puzzle';
  $('continue').onclick=()=>{$('modal').close();restart()};
  if($('settings').open)closeSettings();
  $('modal').showModal();
  update();
  return true;
}
function clock(){
  expireRound();
  $('timer').textContent=timeText(isTrial()?Math.max(0,limitMs()-elapsed()):elapsed());
  requestAnimationFrame(clock);
}
function applyAppearance({dark,background,shadow,blockColor}){
  blockRGB=[1,3,5].map(index=>parseInt(blockColor.slice(index,index+2),16));
  shadowStrength=shadow/100;
  $('shadowValue').textContent=shadow+'%';
  const page=document.documentElement;
  if(!page)return;
  page.classList.toggle('dark',dark);
  page.dataset.background=background;
  page.style.setProperty('--block-color',blockColor);
  page.style.setProperty('--shadow',shadowStrength);
  requestPaint();
  document.querySelector('meta[name="theme-color"]').content=dark?'#101815':'#f5f6f0';
}
function selectedAppearance(){
  return {blockColor:$('blockColor').value,shadow:Number($('shadow').value),dark:$('dark').checked,background:$('background').value};
}
applyAppearance(preferences);
$('blockColor').onchange=$('shadow').oninput=$('dark').onchange=$('background').onchange=()=>applyAppearance(selectedAppearance());
$('settings').onclose=()=>{if(!$('settings').open)resumeGame()};
$('settings').oncancel=event=>{event.preventDefault();closeSettings()};
function openSettings(){
  if(expireRound()||settingsOpened!==null)return;
  settingsOpened=performance.now();
  $('blockColor').value=preferences.blockColor;
  $('shadow').value=preferences.shadow;
  $('dark').checked=preferences.dark;
  $('background').value=preferences.background;
  $('shuffleLimit').value=preferences.shuffleLimit;
  $('exitSpeed').value=preferences.speed;
  $('mode').value=preferences.mode;
  $('limit').value=preferences.minutes;
  toggleLimit();
  $('settings').showModal();
}
function toggleLimit(){
  const countdown=$('mode').value==='trial';
  $('limitRow').hidden=!countdown;
  $('limit').disabled=!countdown;
}
$('gear').onclick=openSettings;
$('mode').onchange=toggleLimit;
$('cancelSettings').onclick=closeSettings;
$('settingsForm').onsubmit=event=>{
  event.preventDefault();
  const mode=$('mode').value;
  const minutes=mode==='trial'?Number($('limit').value):preferences.minutes;
  const reset=mode!==preferences.mode||minutes!==preferences.minutes;
  preferences.shuffleLimit=Number($('shuffleLimit').value);
  shuffles=Math.max(0,preferences.shuffleLimit-usedShuffles);
  Object.assign(preferences,selectedAppearance(),{speed:Number($('exitSpeed').value),mode,minutes});
  try{localStorage.setItem(settingsKey,JSON.stringify(preferences))}catch{}
  closeSettings();
  if(reset)resetRound();else update();
};
function bestKey(){return 'arrow-drift-random-race-hard-8x8x16-v3'+(isTrial()?'-trial-'+preferences.minutes:'')}
function readBest(){try{const v=Number(localStorage.getItem(bestKey()));best=Number.isFinite(v)&&v>0?v:null}catch{best=null}$('best').textContent=best===null?'—':timeText(best)}
function update(){
  if(startedAt!==null)$('startTimer').textContent=shuffleAnimation?'Shuffling…':'Run in progress';
 $('level').textContent=isTrial()?'Countdown time trial':'Hard time trial';$('dimension').textContent=noticeActive?'Auto-shuffled · No moves left':'8 × 8 × 16 GRID';$('remaining').textContent=blocks.length+' PIECES LEFT';$('progress').style.width=(100*(total-blocks.length)/total)+'%';$('shuffle').textContent='⤨ Shuffle · '+shuffles+'/'+preferences.shuffleLimit;$('shuffle').disabled=shuffles===0||locked||!!shuffleAnimation||moves.size>0;const selected=$('cubeSelect').value;$('cubeSelect').textContent='';for(const b of blocks){const o=document.createElement('option');o.value=b.id;o.textContent=b.p.map(v=>v+1).join(', ')+' · '+b.s.join('×')+' → '+names[b.d];$('cubeSelect').append(o)}if(blocks.some(b=>String(b.id)===selected))$('cubeSelect').value=selected;$('release').disabled=!!shuffleAnimation||!blocks.length;}
function start(){restart()}
function restart(){const puzzle=generate(randomSeed());dims=puzzle.dimensions;initial=flipArrows(puzzle.blocks,randomSeed(),.12);total=initial.length;resetRound()}
function resetRound(){shuffleAnimation=null;noticeActive=false;blocks=initial.map(b=>({...b,p:[...b.p],s:[...b.s]}));usedShuffles=0;shuffles=preferences.shuffleLimit;startedAt=null;finishedMs=null;moves.clear();selectedId=null;locked=false;$('startTimer').disabled=false;$('startTimer').textContent='Start timer';readBest();update();$('status').textContent='';requestPaint()}
function blockedOffset(move,now){
  const elapsed=Math.max(0,now-move.start);
  if(elapsed<move.out)return move.distance*elapsed/move.out;
  const t=Math.min(1,(elapsed-move.out)/move.back);
  return move.distance*(1-t*t*(3-2*t));
}
let noticeTimer,noticeActive=false;
const moves=new Map();
function visibleBlocks(){
  const visible=blocks.slice();
  for(const move of moves.values())if(move.exiting)visible.push(move.block);
  return visible;
}
function position(block){
  const move=moves.get(block.id);
  if(!move)return block.p;
  return add(block.p,mul(DIR[block.d],move.offset));
}

// Check every lane of the leading face against the actual, fractional positions.
function clearance(block){
  const axis=block.d>>1;
  const sign=DIR[block.d][axis];
  let nearest=Infinity;
  for(const other of visibleBlocks()){
    if(other.id===block.id)continue;
    // A departing leader opens its lane immediately. Returning pieces still block it.
    if(other.d===block.d && moves.get(other.id)?.exiting)continue;
    const p=position(other);
    const overlaps=block.p.every((v,i)=>i===axis||
      (v+.07<p[i]+other.s[i] && p[i]+.07<v+block.s[i]));
    if(!overlaps)continue;
    const gap=sign>0?p[axis]-block.p[axis]-block.s[axis]:
      block.p[axis]-p[axis]-other.s[axis];
    if(gap>=-.070001)nearest=Math.min(nearest,Math.max(0,gap+.07));
  }
  return nearest;
}

// Reserve the remaining path so two crossing moves never pass through each other.
function corridor(move,remaining=false){
  const block=move.block;
  const a=move.exiting||remaining?position(block):block.p;
  const b=add(block.p,mul(DIR[block.d],move.distance));
  return a.map((v,i)=>[Math.min(v,b[i])+.035,Math.max(v,b[i])+block.s[i]-.035]);
}
function intersects(a,b){
  return a.every(([low,high],i)=>low<b[i][1]-1e-6 && high>b[i][0]+1e-6);
}
function advanceMoves(now){
  let changed=false;
  for(const [id,move] of moves){
    const delta=now-move.last;
    move.last=now;
    const waiting=[...move.waitFor].filter(other=>
      moves.get(other.block.id)===other && intersects(corridor(move),corridor(other)));
    if(waiting.length){
      if(move.exiting || move.elapsed>=move.out ||
         waiting.some(other=>intersects(corridor(move,true),corridor(other))))continue;
      move.elapsed=Math.min(move.out,move.elapsed+delta);
    }else{
      move.waitFor.clear();
      move.elapsed+=delta;
    }
    // Leaders update first. Keep the original spacing even if the speed changes.
    for(const leader of move.leaders){
      if(moves.get(leader.block.id)===leader){
        move.elapsed=Math.min(move.elapsed,move.duration*leader.elapsed/leader.duration);
      }
    }
    const t=Math.min(1,move.elapsed/move.duration);
    move.offset=move.exiting?move.distance*t*t:blockedOffset(move,move.elapsed);
    if(t>=1){
      moves.delete(id);
      changed=true;
    }
  }
  if(changed){
    if(!moves.size&&!locked){
      if(!blocks.length)finish();
      else{
        const map=Puzzle3D.occupancy(blocks);
        if(!blocks.some(b=>Puzzle3D.canExitMap(b,map))){
          applyShuffle(flipArrows(blocks,randomSeed()));
          selectedId=null;
          $('status').textContent='No moves left. Arrows reshuffled.';
          noticeActive=true;
          clearTimeout(noticeTimer);
          noticeTimer=setTimeout(()=>{noticeActive=false;$('dimension').textContent='8 × 8 × 16 GRID'},2000);
          requestPaint();
        }
      }
    }
    update();
  }
}
function release(b){
  if(shuffleAnimation||expireRound()||locked||!b||moves.has(b.id)||!blocks.includes(b))return;
  beginRun();
  selectedId=null;
  const gap=clearance(b);
  const exiting=!Number.isFinite(gap);
  const out=exiting?0:Math.max(160,gap*preferences.speed/3);
  const back=out+300;
  const move={block:b,exiting,distance:exiting?30:gap,out,back,
    duration:exiting?preferences.speed*3:out+back,
    last:gameNow(),elapsed:0,start:0,offset:0,leaders:[],waitFor:new Set()};
  for(const other of moves.values()){
    if(!intersects(corridor(move),corridor(other)))continue;
    if(other.exiting && other.block.d===b.d && exiting)move.leaders.push(other);
    else if(other.exiting)move.waitFor.add(other);
    else other.waitFor.add(move);
  }
  moves.set(b.id,move);
  if(exiting){
    blocks=blocks.filter(c=>c.id!==b.id);
    if(!blocks.length)finishedMs=elapsed();
  }
  $('status').textContent=exiting?'':'Blocked';
  update();
  requestPaint();
}
function finish(){locked=true;if(finishedMs===null)finishedMs=elapsed();const record=best===null||finishedMs<best;if(record){best=finishedMs;try{localStorage.setItem(bestKey(),String(best))}catch{}}readBest();$('resultLabel').textContent=record?'NEW PERSONAL BEST':'CHALLENGE COMPLETE';$('result').textContent=timeText(finishedMs);$('resultText').textContent='All '+total+' pieces cleared. '+usedShuffles+' shuffles used. Personal best: '+timeText(best??finishedMs)+'.';$('continue').textContent='Race a new random puzzle';$('continue').onclick=()=>{$('modal').close();restart()};$('modal').showModal();update()}
$('shuffle').onclick=()=>{
  if(shuffleAnimation||expireRound()||locked||moves.size||shuffles<=0)return;
  const next=flipArrows(blocks,randomSeed(),.65);
  if(!next.some((b,i)=>b.d!==blocks[i].d))return;
  beginRun();
  applyShuffle(next);
  usedShuffles++;
  shuffles--;
  selectedId=null;
  update();
  $('status').textContent='Shuffled';
  requestPaint();
};
$('startTimer').onclick=beginRun;

// Spin about the 16-cell Z axis before tipping around screen X.
function dragTurn(dx,dy){
  yaw+=dx*.0115*spinDirection(pitch+dy*.0115/2);
  pitch+=dy*.0115;
}
const pointers=new Map();let pinch=null;
function pinchSnapshot(){const pair=[...pointers.values()].slice(0,2);if(pair.length<2){pinch=null;return}const [a,b]=pair;pinch={distance:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2,zoom,panX,panY}}
function preventGestureTap(){for(const p of pointers.values()){p.suppress=true;p.moved=true;p.lastX=p.x;p.lastY=p.y}}
canvas.addEventListener('pointerdown',e=>{e.preventDefault();beginRun();const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;pointers.set(e.pointerId,{x,y,startX:x,startY:y,lastX:x,lastY:y,moved:false,suppress:false,pan:e.button===2});canvas.setPointerCapture(e.pointerId);if(pointers.size>1){preventGestureTap();pinchSnapshot()}});
canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,p=pointers.get(e.pointerId);if(!p){if(e.pointerType==='touch')return;const b=hit(x,y);if(hoverId!==(b?.id??null)){hoverId=b?.id??null;requestPaint()}return}e.preventDefault();p.x=x;p.y=y;if(pointers.size>=2){if(!pinch)pinchSnapshot();const [a,b]=[...pointers.values()],distance=Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),midX=(a.x+b.x)/2,midY=(a.y+b.y)/2;zoom=Math.min(3,Math.max(.65,pinch.zoom*distance/pinch.distance));const ratio=zoom/pinch.zoom;panX=midX-width/2-(pinch.x-width/2-pinch.panX)*ratio;panY=midY-height*.49-(pinch.y-height*.49-pinch.panY)*ratio;cachedScale=computeScale();preventGestureTap();requestPaint();return}if(!p.moved&&Math.hypot(x-p.startX,y-p.startY)>6){p.moved=true;p.lastX=p.startX;p.lastY=p.startY}if(p.moved){const dx=x-p.lastX,dy=y-p.lastY;if(e.shiftKey||p.pan){panX+=dx;panY+=dy}else if(!p.suppress){dragTurn(dx,dy)}requestPaint()}p.lastX=x;p.lastY=y});
function finishPointer(e,cancelled=false){const p=pointers.get(e.pointerId);if(!p)return;const isTap=!cancelled&&pointers.size===1&&!p.suppress&&!p.moved;pointers.delete(e.pointerId);if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);if(pointers.size){preventGestureTap();pinchSnapshot()}else pinch=null;if(isTap)release(hit(p.x,p.y))}
canvas.addEventListener('pointerup',e=>finishPointer(e));canvas.addEventListener('pointercancel',e=>finishPointer(e,true));canvas.addEventListener('lostpointercapture',e=>finishPointer(e,true));canvas.addEventListener('pointerleave',()=>{hoverId=null;requestPaint()});
canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('wheel',e=>{e.preventDefault();beginRun();zoom=Math.min(3,Math.max(.65,zoom-e.deltaY*.001));requestPaint()},{passive:false});canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();beginRun();if(e.key==='ArrowLeft')turnStack('horizontal',-.18);if(e.key==='ArrowRight')turnStack('horizontal',.18);if(e.key==='ArrowUp')turnStack('vertical',.18);if(e.key==='ArrowDown')turnStack('vertical',-.18);requestPaint()}});
$('restart').onclick=()=>{
  closeSettings();
  restart();
};
$('release').onclick=()=>release(blocks.find(b=>b.id===Number($('cubeSelect').value)));$('cubeSelect').onchange=()=>{beginRun();selectedId=Number($('cubeSelect').value);requestPaint()};$('modal').addEventListener('cancel',e=>e.preventDefault());new ResizeObserver(resize).observe(canvas);start();resize();clock();


