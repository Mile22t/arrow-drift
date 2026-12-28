const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),P=require('./dist/puzzle.js'),events=new Map(),els=new Map(),capture=new Set();function el(){return{textContent:'',value:'',style:{},children:[],addEventListener:(n,f)=>events.set(n,f),setAttribute(){},append(o){this.children.push(o)},replaceChildren(){this.children=[]},getContext(){return{setTransform(){}}},getBoundingClientRect(){return{width:800,height:620,left:0,top:0}},setPointerCapture:id=>capture.add(id),hasPointerCapture:id=>capture.has(id),releasePointerCapture:id=>capture.delete(id)}}const c=vm.createContext({Puzzle3D:P,crypto:require('crypto').webcrypto,document:{getElementById(id){if(!els.has(id))els.set(id,el());return els.get(id)},createElement:el},window:{devicePixelRatio:1},localStorage:{getItem:()=>null,setItem(){}},performance:{now:()=>1000},requestAnimationFrame:()=>1,ResizeObserver:class{observe(){}}});vm.runInContext(fs.readFileSync('dist/game.js','utf8'),c);const run=s=>vm.runInContext(s,c);run('var tapCount=0;release=()=>tapCount++');const e=(id,x,y)=>({pointerId:id,clientX:x,clientY:y,button:0,pointerType:'touch',preventDefault(){}}),send=(type,id,x,y)=>events.get(type)(e(id,x,y));
send('pointerdown',1,300,300);send('pointerdown',2,500,300);send('pointermove',1,250,300);send('pointermove',2,550,300);assert.equal(run('zoom'),1.5);assert.equal(run('yaw'),-.6);assert.equal(run('pitch'),-1.2);send('pointerup',2,550,300);send('pointermove',1,260,310);send('pointerup',1,260,310);assert.equal(run('tapCount'),0,'Pinch lift must not release a piece');
run('zoom=1;panX=0;panY=0');send('pointerdown',1,300,300);send('pointerdown',2,500,300);send('pointermove',1,350,340);send('pointermove',2,550,340);assert.equal(run('zoom'),1);assert.equal(run('panX'),50);assert.ok(Math.abs(run('panY')-40)<1e-8);send('pointercancel',1,350,340);send('pointerup',2,550,340);assert.equal(run('tapCount'),0);assert.equal(run('pointers.size'),0);
run('zoom=1');send('pointerdown',1,390,300);send('pointerdown',2,410,300);send('pointermove',1,0,300);send('pointermove',2,800,300);assert.equal(run('zoom'),3);send('pointerup',1,0,300);send('pointerup',2,800,300);run('zoom=1');send('pointerdown',1,200,300);send('pointerdown',2,600,300);send('pointermove',1,395,300);send('pointermove',2,405,300);assert.equal(run('zoom'),.65);send('pointerup',1,395,300);send('pointerup',2,405,300);assert.equal(run('tapCount'),0);
send('pointerdown',1,400,300);send('pointerup',1,400,300);assert.equal(run('tapCount'),1,'Single tap must still release');send('pointerdown',1,400,300);send('pointermove',1,450,300);send('pointerup',1,450,300);assert.equal(run('tapCount'),1);assert.equal(run('pointers.size'),0);const html=fs.readFileSync('dist/index.html','utf8');assert.ok(!html.includes('<aside>')&&!html.includes('class="instructions"')&&!html.includes('<footer>'));console.log('PASS: two-finger zoom/pan, zoom limits, pinch-to-one-finger transition, cancellation, no accidental piece release, single taps and explanation removal.');


function swipe(x,y){
  send('pointerdown',1,300,300);send('pointermove',1,300+x,300+y);send('pointerup',1,300+x,300+y);
}
for(const tilt of [-1.2,0,.65,Math.PI]){
  run('pitch='+tilt+';yaw=0');
  const ends=()=>run('[-8,8].map(z=>project([0,0,z]))');
  const before=ends(),corner=()=>run('camera([4,4,8])'),start=corner();
  swipe(90,0);
  assert.deepEqual(ends(),before);
  assert.ok(Math.abs(corner()[0]-start[0])>1);
  swipe(0,55);
  assert.notDeepEqual(ends(),before);
  swipe(0,-55);
  swipe(-90,0);
  swipe(90,55);
  swipe(-90,-55);
  start.forEach((v,i)=>assert.ok(Math.abs(corner()[i]-v)<1e-9));
}
assert.equal(run('tapCount'),1);
console.log('PASS: both ends fixed during spin, vertical flip, diagonal return');

for(const tilt of [-1.2,1.2,Math.PI+1.2,-Math.PI-1.2]){
  for(const dx of [-45,45]){
    run('pitch='+tilt+';yaw=0');
    const front=[0,Math.sign(Math.sin(tilt))*4,0];
    const screenX=()=>run('project(['+front.join(',')+'])[0]');
    const start=screenX();
    swipe(dx,0);
    assert.ok((screenX()-start)*dx>0,'Front face must follow drag at tilt '+tilt);
    swipe(-dx,0);
    assert.ok(Math.abs(screenX()-start)<1e-8);
  }
}
console.log('PASS: front face follows left and right drags upright and upside down.');
