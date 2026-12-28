(function(root){
const dimensions=[8,8,16],directions=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const names=['right (+X)','left (−X)','up (+Y)','down (−Y)','front (+Z)','back (−Z)'];
const key=p=>p.join(',');
function occupiedCells(b){const a=[];for(let x=0;x<b.s[0];x++)for(let y=0;y<b.s[1];y++)for(let z=0;z<b.s[2];z++)a.push([b.p[0]+x,b.p[1]+y,b.p[2]+z]);return a}
function occupancy(blocks){const map=new Map();for(const b of blocks)for(const c of occupiedCells(b))map.set(key(c),b.id);return map}
function allowed(b,d){return !b.s.includes(2)||b.s[d>>1]===2}
function travelLimit(b,map){
  if(!allowed(b,b.d))return 0;
  const direction=directions[b.d],axis=b.d>>1,sign=direction[axis];
  const other=[0,1,2].filter(index=>index!==axis);
  const start=sign>0?b.p[axis]+b.s[axis]:b.p[axis]-1;
  for(let position=start;position>=0&&position<dimensions[axis];position+=sign){
    for(let a=0;a<b.s[other[0]];a++)for(let c=0;c<b.s[other[1]];c++){
      const cell=[...b.p];
      cell[axis]=position;
      cell[other[0]]+=a;
      cell[other[1]]+=c;
      const id=map.get(key(cell));
      if(id!==undefined&&id!==b.id)return Math.abs(position-start)+.07;
    }
  }
  return Infinity;
}
function canExitMap(b,map){return travelLimit(b,map)===Infinity}
function canExit(b,blocks){return canExitMap(b,occupancy(blocks))}
function rng(seed){let state=seed>>>0;return()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296}}
function shuffled(a,random){for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

function rayBlockers(b,d,map){const vector=directions[d],axis=vector.findIndex(v=>v!==0),sign=vector[axis],other=[0,1,2].filter(a=>a!==axis),ids=new Set();for(let a=0;a<b.s[other[0]];a++)for(let c=0;c<b.s[other[1]];c++){const p=[...b.p];p[other[0]]+=a;p[other[1]]+=c;for(p[axis]=sign>0?b.p[axis]+b.s[axis]:b.p[axis]-1;p[axis]>=0&&p[axis]<dimensions[axis];p[axis]+=sign){const id=map.get(key(p));if(id!==undefined&&id!==b.id)ids.add(id)}}return [...ids]}

function pieceLines(blocks,map){const lines=new Map(blocks.map(b=>[b.id,[]]));for(let axis=0;axis<3;axis++){const other=[0,1,2].filter(i=>i!==axis);for(let a=0;a<dimensions[other[0]];a++)for(let b=0;b<dimensions[other[1]];b++){const line=[],p=[0,0,0];p[other[0]]=a;p[other[1]]=b;for(let c=0;c<dimensions[axis];c++){p[axis]=c;const id=map.get(key(p));if(!line.length||line[line.length-1]!==id)line.push(id)}for(let i=0;i<line.length;i++)if(line[i]!==undefined)lines.get(line[i]).push({line,index:i})}}return lines}
function runAllowed(id,d,assigned,lines){for(const {line,index} of lines.get(id)){let count=1;for(const step of [-1,1])for(let i=index+step;i>=0&&i<line.length;i+=step){if(line[i]===undefined||assigned.get(line[i])!==d)break;if(++count>3)return false}}return true}
function assignDirections(blocks,random,fresh=false){const result=blocks.map(b=>({...b,p:[...b.p],s:[...b.s]})),map=occupancy(result),lines=pieceLines(result,map),rays=new Map(result.map(b=>[b.id,directions.map((_,d)=>allowed(b,d)?rayBlockers(b,d,map):null)]));
let stuck;for(let attempt=0;attempt<4;attempt++){const active=new Set(result.map(b=>b.id)),depth=new Map(),assigned=new Map(),pending=[...result];while(pending.length){let best=null,bestScore=-Infinity;for(let i=0;i<pending.length;i++){const b=pending[i],routes=rays.get(b.id);for(let d=0;d<6;d++){const blockers=routes[d];if(!blockers||blockers.some(id=>active.has(id))||!runAllowed(b.id,d,assigned,lines))continue;const dependencyDepth=blockers.reduce((m,id)=>Math.max(m,depth.get(id)||0),0);const score=dependencyDepth*1000+blockers.length*3+random()*(attempt?1200:1);if(score>bestScore){bestScore=score;best={b,i,d,dependencyDepth}}}}if(!best)break;best.b.d=best.d;assigned.set(best.b.id,best.d);depth.set(best.b.id,best.dependencyDepth+1);active.delete(best.b.id);pending.splice(best.i,1)}if(!pending.length)return result;if(!stuck||pending.length<stuck.length)stuck=pending}
// A crossing group of bars can interlock. Only repair geometry before play.
if(!fresh){
  // Preserve the existing solution, changing only arrows with an immediate exit.
  const assigned=new Map(blocks.map(b=>[b.id,b.d]));
  return blocks.map(b=>{
    const choices=rays.get(b.id).map((ray,d)=>d).filter(d=>d!==b.d&&rays.get(b.id)[d]?.length===0&&runAllowed(b.id,d,assigned,lines));
    const d=choices.length?choices[Math.floor(random()*choices.length)]:b.d;
    assigned.set(b.id,d);
    return {...b,d};
  });
}
for(const piece of stuck){
  if(!piece.s.includes(2))continue;
  const cells=occupiedCells(piece);
  piece.s=[1,1,1];
  for(const p of cells.slice(1))result.push({id:result.length,p,s:[1,1,1],d:0});
}
if(result.length===blocks.length)throw Error('Unable to assign puzzle directions');
return assignDirections(result,random,true)}
function generate(level){const random=rng(level*7919),map=new Set(),blocks=[];for(let z=0;z<16;z++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){const p=[x,y,z];if(map.has(key(p)))continue;const r=random(),bars=shuffled([[2,1,1],[1,2,1],[1,1,2]],random),slabs=shuffled([[2,2,1],[2,1,2],[1,2,2]],random),sizes=r<.24?[...slabs,...bars,[1,1,1]]:r<.55?[...bars,[1,1,1]]:[[1,1,1]];let s=sizes.find(s=>p.every((v,i)=>v+s[i]<=dimensions[i])&&occupiedCells({p,s}).every(c=>!map.has(key(c))));const b={id:blocks.length,p,s,d:0};blocks.push(b);for(const c of occupiedCells(b))map.add(key(c))}return{dimensions:[...dimensions],blocks:assignDirections(blocks,random,true)}}
function shuffle(blocks,seed){return assignDirections(blocks,rng(seed))}
// Store the original solvable signs so any subset can recover on the same axes.
function flipArrows(blocks,seed,fraction=0.5){
  const random=rng(seed);
  const map=occupancy(blocks);
  const lines=pieceLines(blocks,map);
  const assigned=new Map(blocks.map(b=>[b.id,b.d]));
  const result=blocks.map(b=>({...b,solution:b.solution??b.d}));
  const exits=new Set(result.filter(b=>canExitMap(b,map)).map(b=>b.id));
  for(const b of shuffled([...result],random)){
    const reverse=b.d^1;
    const opens=canExitMap({...b,d:reverse},map);
    if(exits.size===1 && exits.has(b.id) && !opens)continue;
    if(random()>=fraction || !runAllowed(b.id,reverse,assigned,lines))continue;
    b.d=reverse;
    assigned.set(b.id,reverse);
    if(opens)exits.add(b.id);
    else exits.delete(b.id);
  }
  if(!exits.size)for(const b of result)b.d=b.solution;
  return result;
}
const api={flipArrows,dimensions,directions,names,key,occupiedCells,occupancy,travelLimit,canExitMap,canExit,generate,shuffle,pieceLines,runAllowed};root.Puzzle3D=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
