'use strict';
const {directions:DIR,names,canExit,generate,shuffle:shuffleDirections}=Puzzle3D;
const $=id=>document.getElementById(id),canvas=$('canvas'),renderer=typeof DepthRenderer==='function'?new DepthRenderer(canvas):null;
const CAMERA_DISTANCE=48;
function randomSeed(){const data=new Uint32Array(1);crypto.getRandomValues(data);return data[0]}
let blocks=[],initial=[],dims=[8,8,16],total=1024,shuffles=5,hints=3,startedAt=null,finishedMs=null,best=null,yaw=-.6,pitch=.4,zoom=1,panX=0,panY=0,width=600,height=600,faces=[],flight=null,flash=null,hintId=null,hoverId=null,locked=false,frame=0;
const colors=[[203,221,177],[203,221,177],[239,206,158],[239,206,158],[174,211,210],[174,211,210]];
const normals=DIR;
const bases=[[[0,0,1],[0,1,0]],[[0,0,1],[0,1,0]],[[1,0,0],[0,0,1]],[[1,0,0],[0,0,1]],[[1,0,0],[0,1,0]],[[1,0,0],[0,1,0]]];
const add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
// Orientation maps puzzle-centered coordinates into screen coordinates.
let orientation=null,orientationYaw=null,orientationPitch=null;
function viewMatrix(){if(!orientation||orientationYaw!==yaw||orientationPitch!==pitch){const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch);orientation=[[c,s*b,s*a],[0,a,-b],[-s,c*b,c*a]];orientationYaw=yaw;orientationPitch=pitch}return orientation}
function camera(p){return viewMatrix().map(row=>dot(row,p))}
function rotateScreen(axis,angle){const m=viewMatrix(),c=Math.cos(angle),s=Math.sin(angle),r=axis==='horizontal'?[[c,0,s],[0,1,0],[-s,0,c]]:[[1,0,0],[0,c,-s],[0,s,c]];orientation=r.map(row=>[0,1,2].map(j=>row.reduce((sum,v,i)=>sum+v*m[i][j],0)))}
let cachedScale=1;
function computeScale(){return Math.min(width,height)*.78/Math.hypot(...dims)*zoom}
function scale(){return cachedScale}
function project(p){const q=camera(p),distance=CAMERA_DISTANCE-q[2],s=cachedScale*CAMERA_DISTANCE/Math.max(1,distance);return [width/2+panX+q[0]*s,height*.49+panY-q[1]*s,q[2]]}
function uncamera(q){const m=viewMatrix();return[0,1,2].map(i=>q.reduce((sum,v,j)=>sum+v*m[j][i],0))}

function exposedFace(b,f,map){if(flight&&b.id===flight.block.id)return true;const n=normals[f],axis=n.findIndex(v=>v!==0),other=[0,1,2].filter(i=>i!==axis),p=[...b.p];p[axis]+=n[axis]>0?b.s[axis]:-1;for(let a=0;a<b.s[other[0]];a++)for(let c=0;c<b.s[other[1]];c++){p[other[0]]=b.p[other[0]]+a;p[other[1]]=b.p[other[1]]+c;if(!map.has(p.join(',')))return true}return false}
function paint(){frame=0;cachedScale=computeScale();const now=performance.now(),map=Puzzle3D.occupancy(blocks);faces=[];
for(const b of blocks.concat(flight?[flight.block]:[])){let center=b.p.map((v,i)=>v+(b.s[i]-1)/2-(dims[i]-1)/2);if(flight&&b.id===flight.block.id){const t=Math.min(1,(now-flight.start)/150);center=add(center,mul(DIR[b.d],t*t*30))}if(flash&&flash.id===b.id&&now-flash.start<380)center=add(center,mul(DIR[b.d],Math.sin((now-flash.start)/380*Math.PI*4)*.09));for(let f=0;f<6;f++){const normal=normals[f],trans=camera(normal),[u,v]=bases[f],c=add(center,normal.map((v,i)=>v*(b.s[i]/2-.035))),q=camera(c);if(dot(trans,[-q[0],-q[1],CAMERA_DISTANCE-q[2]])<=.001)continue;let rgb=colors[b.d];if(b.id===hintId)rgb=[255,220,110];if(b.id===hoverId)rgb=rgb.map(v=>Math.min(255,v+15));if(flash&&b.id===flash.id&&now-flash.start<380)rgb=[238,141,112];const shade=.68+.32*Math.max(0,dot(normal,[-.25,.85,.46]));faces.push({b,c,u,v,normal,hu:u.reduce((s,x,i)=>s+Math.abs(x)*(b.s[i]/2-.035),0),hv:v.reduce((s,x,i)=>s+Math.abs(x)*(b.s[i]/2-.035),0),rgb:rgb.map(x=>x*shade),direction:DIR[b.d],exposed:exposedFace(b,f,map)})}}
if(renderer)renderer.render(faces,{camera,width,height,panX,panY,focal:cachedScale*CAMERA_DISTANCE,distance:CAMERA_DISTANCE});
if(flight||flash&&now-flash.start<380)requestPaint();if(flight&&now-flight.start>=150){flight=null;if(!blocks.length)finish();update();requestPaint()}}
function requestPaint(){if(!frame)frame=requestAnimationFrame(paint)}
function resize(){const r=canvas.getBoundingClientRect();width=r.width;height=r.height;const dpr=Math.min(2,window.devicePixelRatio||1);if(renderer)renderer.resize(width,height,dpr);requestPaint()}
function hit(x,y){const focal=cachedScale*CAMERA_DISTANCE,origin=uncamera([0,0,CAMERA_DISTANCE]),direction=uncamera([(x-width/2-panX)/focal,-(y-height*.49-panY)/focal,-1]);let closest=Infinity,found=null;for(const b of blocks){let enter=0,exit=Infinity;for(let i=0;i<3;i++){const low=b.p[i]-dims[i]/2+.035,high=low+b.s[i]-.07;if(Math.abs(direction[i])<1e-9){if(origin[i]<low||origin[i]>high){enter=Infinity;break}}else{let t0=(low-origin[i])/direction[i],t1=(high-origin[i])/direction[i];if(t0>t1)[t0,t1]=[t1,t0];enter=Math.max(enter,t0);exit=Math.min(exit,t1)}}if(enter<=exit&&exit>0&&enter<closest){closest=enter;found=b}}return found}

function timeText(ms){const tenth=Math.floor(ms/100),seconds=Math.floor(tenth/10);return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')+'.'+tenth%10}
function elapsed(){return finishedMs??(startedAt===null?0:performance.now()-startedAt)}
function beginRun(){if(!locked&&startedAt===null){startedAt=performance.now();$('startTimer').textContent='Run in progress';$('startTimer').disabled=true}}
function clock(){ $('timer').textContent=timeText(elapsed());requestAnimationFrame(clock)}
function bestKey(){return 'arrow-drift-random-race-hard-8x8x16-v3'}
function readBest(){try{const v=Number(localStorage.getItem(bestKey()));best=Number.isFinite(v)&&v>0?v:null}catch{best=null}$('best').textContent=best===null?'—':timeText(best)}
function update(){ $('level').textContent='Hard time trial';$('dimension').textContent='8 × 8 × 16 GRID';$('remaining').textContent=blocks.length+' PIECES LEFT';$('progress').style.width=(100*(total-blocks.length)/total)+'%';$('shuffle').textContent='⤨ Shuffle · '+shuffles+'/5';$('shuffle').disabled=shuffles===0||locked||!!flight;$('hint').textContent='✧ Hint · '+hints+'/3';$('hint').disabled=hints===0||locked||!!flight;const selected=$('cubeSelect').value;$('cubeSelect').textContent='';for(const b of blocks){const o=document.createElement('option');o.value=b.id;o.textContent=b.p.map(v=>v+1).join(', ')+' · '+b.s.join('×')+' → '+names[b.d];$('cubeSelect').append(o)}if(blocks.some(b=>String(b.id)===selected))$('cubeSelect').value=selected;$('release').disabled=!blocks.length;}
function start(){restart()}
function restart(){const puzzle=generate(randomSeed());dims=puzzle.dimensions;initial=puzzle.blocks;total=initial.length;resetRound()}
function resetRound(){blocks=initial.map(b=>({...b,p:[...b.p],s:[...b.s]}));shuffles=5;hints=3;startedAt=null;finishedMs=null;flight=null;flash=null;hintId=null;locked=false;$('startTimer').disabled=false;$('startTimer').textContent='Start timer';readBest();update();$('status').textContent='';requestPaint()}
function release(b){if(locked||flight||!b||!blocks.some(c=>c.id===b.id))return;beginRun();hintId=null;if(!canExit(b,blocks)){flash={id:b.id,start:performance.now()};$('status').textContent='Blocked';requestPaint();return}blocks=blocks.filter(c=>c.id!==b.id);flight={block:b,start:performance.now()};if(!blocks.length)finishedMs=elapsed();$('status').textContent='';update();requestPaint()}
function finish(){locked=true;if(finishedMs===null)finishedMs=elapsed();const record=best===null||finishedMs<best;if(record){best=finishedMs;try{localStorage.setItem(bestKey(),String(best))}catch{}}readBest();$('resultLabel').textContent=record?'NEW PERSONAL BEST':'CHALLENGE COMPLETE';$('result').textContent=timeText(finishedMs);$('resultText').textContent='All '+total+' pieces cleared. '+(5-shuffles)+' of 5 shuffles used. Personal best: '+timeText(best??finishedMs)+'.';$('continue').textContent='Race a new random puzzle';$('continue').onclick=()=>{$('modal').close();restart()};$('modal').showModal();update()}
$('shuffle').onclick=()=>{if(locked||flight||shuffles<=0)return;beginRun();blocks=shuffleDirections(blocks,Math.floor(Math.random()*4294967296));shuffles--;hintId=null;flash=null;update();$('status').textContent='Shuffled';requestPaint()};
$('startTimer').onclick=beginRun;

// Rotate around the screen-plane axis perpendicular to each drag segment.
const dragSpeed=.0115;
function dragTurn(dx,dy){
  const length=Math.hypot(dx,dy);
  if(!length)return;
  const x=dy/length,y=dx/length,angle=length*dragSpeed;
  const c=Math.cos(angle),s=Math.sin(angle),t=1-c;
  const r=[[c+x*x*t,x*y*t,y*s],[x*y*t,c+y*y*t,-x*s],[-y*s,x*s,c]];
  const m=viewMatrix();
  orientation=r.map(row=>[0,1,2].map(j=>row[0]*m[0][j]+row[1]*m[1][j]+row[2]*m[2][j]));
}
const pointers=new Map();let pinch=null;
function pinchSnapshot(){const pair=[...pointers.values()].slice(0,2);if(pair.length<2){pinch=null;return}const [a,b]=pair;pinch={distance:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2,zoom,panX,panY}}
function preventGestureTap(){for(const p of pointers.values()){p.suppress=true;p.moved=true;p.lastX=p.x;p.lastY=p.y}}
canvas.addEventListener('pointerdown',e=>{e.preventDefault();beginRun();const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;pointers.set(e.pointerId,{x,y,startX:x,startY:y,lastX:x,lastY:y,moved:false,suppress:false,pan:e.button===2});canvas.setPointerCapture(e.pointerId);if(pointers.size>1){preventGestureTap();pinchSnapshot()}});
canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,p=pointers.get(e.pointerId);if(!p){if(e.pointerType==='touch')return;const b=hit(x,y);if(hoverId!==(b?.id??null)){hoverId=b?.id??null;requestPaint()}return}e.preventDefault();p.x=x;p.y=y;if(pointers.size>=2){if(!pinch)pinchSnapshot();const [a,b]=[...pointers.values()],distance=Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),midX=(a.x+b.x)/2,midY=(a.y+b.y)/2;zoom=Math.min(3,Math.max(.65,pinch.zoom*distance/pinch.distance));const ratio=zoom/pinch.zoom;panX=midX-width/2-(pinch.x-width/2-pinch.panX)*ratio;panY=midY-height*.49-(pinch.y-height*.49-pinch.panY)*ratio;cachedScale=computeScale();preventGestureTap();requestPaint();return}if(!p.moved&&Math.hypot(x-p.startX,y-p.startY)>6){p.moved=true;p.lastX=p.startX;p.lastY=p.startY}if(p.moved){const dx=x-p.lastX,dy=y-p.lastY;if(e.shiftKey||p.pan){panX+=dx;panY+=dy}else if(!p.suppress){dragTurn(dx,dy)}requestPaint()}p.lastX=x;p.lastY=y});
function finishPointer(e,cancelled=false){const p=pointers.get(e.pointerId);if(!p)return;const isTap=!cancelled&&pointers.size===1&&!p.suppress&&!p.moved;pointers.delete(e.pointerId);if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);if(pointers.size){preventGestureTap();pinchSnapshot()}else pinch=null;if(isTap)release(hit(p.x,p.y))}
canvas.addEventListener('pointerup',e=>finishPointer(e));canvas.addEventListener('pointercancel',e=>finishPointer(e,true));canvas.addEventListener('lostpointercapture',e=>finishPointer(e,true));canvas.addEventListener('pointerleave',()=>{hoverId=null;requestPaint()});
canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('wheel',e=>{e.preventDefault();beginRun();zoom=Math.min(3,Math.max(.65,zoom-e.deltaY*.001));requestPaint()},{passive:false});canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();beginRun();if(e.key==='ArrowLeft')rotateScreen('horizontal',-.18);if(e.key==='ArrowRight')rotateScreen('horizontal',.18);if(e.key==='ArrowUp')rotateScreen('vertical',.18);if(e.key==='ArrowDown')rotateScreen('vertical',-.18);requestPaint()}});
$('left').onclick=()=>{beginRun();rotateScreen('horizontal',-Math.PI/2);requestPaint()};$('right').onclick=()=>{beginRun();rotateScreen('horizontal',Math.PI/2);requestPaint()};$('up').onclick=()=>{beginRun();rotateScreen('vertical',Math.PI/4);requestPaint()};$('down').onclick=()=>{beginRun();rotateScreen('vertical',-Math.PI/4);requestPaint()};$('home').onclick=()=>{orientation=null;yaw=-.6;pitch=.4;zoom=1;panX=0;panY=0;requestPaint()};$('zoomIn').onclick=()=>{beginRun();zoom=Math.min(3,zoom+.2);requestPaint()};$('zoomOut').onclick=()=>{beginRun();zoom=Math.max(.65,zoom-.2);requestPaint()};$('restart').onclick=()=>{if(!locked&&!flight)restart()};$('hint').onclick=()=>{if(locked||flight||hints<=0)return;beginRun();const b=blocks.find(b=>canExit(b,blocks));if(b){hints--;hintId=b.id;update();const d=DIR[b.d];orientation=null;yaw=-Math.atan2(d[0],d[2])+.38;pitch=d[1]?(d[1]*Math.PI/2-.35):.35;$('cubeSelect').value=b.id;$('status').textContent='Highlighted';requestPaint()}};$('release').onclick=()=>release(blocks.find(b=>b.id===Number($('cubeSelect').value)));$('cubeSelect').onchange=()=>{beginRun();hintId=Number($('cubeSelect').value);requestPaint()};$('modal').addEventListener('cancel',e=>e.preventDefault());new ResizeObserver(resize).observe(canvas);start();resize();clock();


