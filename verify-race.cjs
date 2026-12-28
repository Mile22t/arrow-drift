const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),P=require('./dist/puzzle.js');let now=0;const storage=new Map(),elements=new Map();function el(){return {textContent:'',value:'',style:{},disabled:false,children:[],replaceChildren(){this.children=[]},append(o){this.children.push(o)},addEventListener(){},setAttribute(){},getBoundingClientRect(){return{width:800,height:620,left:0,top:0}},getContext(){return{setTransform(){}}},showModal(){this.open=true},close(){this.open=false}}}const context=vm.createContext({setTimeout,clearTimeout,Puzzle3D:P,crypto:require('node:crypto').webcrypto,document:{getElementById(id){if(!elements.has(id))elements.set(id,el());return elements.get(id)},createElement:el},window:{devicePixelRatio:1},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},performance:{now:()=>now},requestAnimationFrame:()=>1,ResizeObserver:class{observe(){}},console});vm.runInContext(fs.readFileSync('dist/game.js','utf8'),context);const run=s=>vm.runInContext(s,context);
assert.equal(run('elapsed()'),0);now=1000;run('beginRun()');now=2500;assert.equal(run('elapsed()'),1500);let count=run('blocks.length');run('release(blocks.find(b=>!canExit(b,blocks)))');run('var flash=moves.values().next().value');assert.ok(run('flash.distance>0'));assert.equal(run('blockedOffset(flash,flash.start+flash.out)'),run('flash.distance'));assert.equal(run('blockedOffset(flash,flash.start+flash.out+flash.back)'),0);now+=run('flash.out+flash.back');run('paint()');assert.equal(run('moves.size'),0);assert.equal(run('blocks.length'),count);assert.equal(run('locked'),false);assert.equal(run('elapsed()'),now-1000);const frozen=run('elapsed()');
for(let i=0;i<5;i++){
  elements.get('shuffle').onclick();
  now+=420;
  run('paint()');
  assert.ok(run('faces[0].size<.12'));
  assert.equal(run('elapsed()'),frozen);
  now+=340;
  run('paint()');
  assert.ok(run('shufflePose(performance.now()).spread>1'));
  now+=240;
  run('paint()');
  assert.equal(run('elapsed()'),frozen);
}
elements.get('shuffle').onclick();assert.equal(run('shuffles'),0);assert.equal(elements.get('shuffle').disabled,true);assert.equal(run('elapsed()'),frozen);run('restart()');assert.equal(run('shuffles'),5);assert.equal(run('elapsed()'),0);assert.equal(run('startedAt'),null);
now=3000;run('beginRun();blocks=[{id:77,p:[0,0,0],s:[2,2,1],d:1}]');now=8123;run('release(blocks[0])');assert.equal(run('finishedMs'),5123);now=9000;run('finish()');assert.equal(run('best'),5123);assert.equal(elements.get('modal').open,true);assert.equal(elements.get('timer').textContent,'00:00.0');run('restart()');assert.equal(run('best'),5123);assert.equal(elements.get('best').textContent,'00:05.1');now=10000;run('beginRun()');now=17000;run('finish()');assert.equal(run('best'),5123);console.log('PASS: clock start/reset/freeze, blocked move without penalty, five-shuffle cap, unchanged running timer, saved best and slower-run protection.');

const boardA=run('JSON.stringify(initial)');run('restart()');assert.notEqual(run('JSON.stringify(initial)'),boardA,'New round uses fresh geometry and arrows');assert.equal(run('bestKey()'),'arrow-drift-random-race-hard-8x8x16-v3');assert.equal(run('elapsed()'),0);assert.equal(run('shuffles'),5);
run('yaw=0;pitch=0;zoom=1;cachedScale=computeScale()');const near=run('project([1,0,8])[0]-project([0,0,8])[0]'),far=run('project([1,0,-8])[0]-project([0,0,-8])[0]');assert.ok(near>far,'Farther objects must project smaller');const baseScale=run('computeScale()');run('yaw=2;pitch=-1.3');assert.equal(run('computeScale()'),baseScale,'Orbit must not auto-resize the grid');const point=[2,3,-4];run('yaw=.7;pitch=-.5');const roundtrip=run('uncamera(camera([2,3,-4]))');for(let i=0;i<3;i++)assert.ok(Math.abs(roundtrip[i]-point[i])<1e-10);run('blocks=[{id:9,p:[3,3,15],s:[2,2,1],d:4}];yaw=0;pitch=0;cachedScale=computeScale()');assert.equal(run('hit(width/2,height*.49).id'),9);assert.equal(run('hit(-1000,-1000)'),null);console.log('PASS: fresh random rounds, single personal-best category, perspective depth scaling, fixed orbit scale, inverse camera and 3D ray picking.');

run('restart()');assert.equal(run('hints'),3);for(let i=0;i<4;i++)elements.get('hint').onclick();assert.equal(run('hints'),0);assert.equal(elements.get('hint').disabled,true);run('restart()');assert.equal(run('hints'),3);assert.equal(run('shuffles'),5);console.log('PASS: three-hint cap, disabled hint button, fresh-run lifeline reset and separate hard-mode records.');

run(`resetRound();
blocks=[
  {id:1,p:[2,2,2],s:[1,1,1],d:0,solution:1},
  {id:2,p:[2,0,2],s:[1,1,1],d:2},
  {id:3,p:[6,2,2],s:[1,1,1],d:1,solution:0},
  {id:4,p:[7,7,7],s:[1,1,1],d:0}
];
release(blocks[0]);`);
assert.ok(Number.isFinite(run('clearance(blocks[1])')));
now+=120;
run('paint();release(blocks[1]);release(blocks.find(b=>b.id===4))');
assert.equal(run('moves.size'),3);
assert.equal(run('blocks.length'),2);
assert.ok(run('moves.get(2).exiting'));
now+=100;
run('paint()');
assert.ok(run('moves.get(1).offset>=1'));
now+=500;
run('paint()');
now+=800;
run('paint()');
assert.equal(run('moves.size'),0);
assert.equal(run('position(blocks[0])[0]'),2);
assert.ok(run('noticeActive && shuffles===preferences.shuffleLimit && blocks.some(b=>canExit(b,blocks))'));
run('clearTimeout(noticeTimer)');
console.log('PASS: temporary gap, two simultaneous exits and safe return');

for(let direction=0;direction<6;direction++){
  run('resetRound()');
  const step=P.directions[direction];
  const row=[0,1,2].map(id=>({
    id,d:direction,s:[1,1,1],p:step.map(v=>4-id*v)
  }));
  context.row=row;
  run('blocks=row.slice()');
  for(const piece of row){
    run('release(blocks[0])');
    now+=35;
    run('advanceMoves(performance.now())');
  }
  assert.equal(run('blocks.length'),0,'Every follower should exit immediately');
  assert.equal(run('moves.size'),3);
  assert.ok(run('moves.get(2).offset>0 && moves.get(2).offset<moves.get(1).offset'));
}
console.log('PASS: three rapid consecutive exits in all six directions');
