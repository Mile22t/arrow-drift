const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),P=require('./dist/puzzle.js'),events=new Map(),els=new Map(),capture=new Set();function el(){return{textContent:'',value:'',style:{},children:[],addEventListener:(n,f)=>events.set(n,f),setAttribute(){},append(o){this.children.push(o)},replaceChildren(){this.children=[]},getContext(){return{setTransform(){}}},getBoundingClientRect(){return{width:800,height:620,left:0,top:0}},setPointerCapture:id=>capture.add(id),hasPointerCapture:id=>capture.has(id),releasePointerCapture:id=>capture.delete(id)}}const c=vm.createContext({Puzzle3D:P,crypto:require('crypto').webcrypto,document:{getElementById(id){if(!els.has(id))els.set(id,el());return els.get(id)},createElement:el},window:{devicePixelRatio:1},localStorage:{getItem:()=>null,setItem(){}},performance:{now:()=>1000},requestAnimationFrame:()=>1,ResizeObserver:class{observe(){}}});vm.runInContext(fs.readFileSync('dist/game.js','utf8'),c);const run=s=>vm.runInContext(s,c);run('var tapCount=0;release=()=>tapCount++');const e=(id,x,y)=>({pointerId:id,clientX:x,clientY:y,button:0,pointerType:'touch',preventDefault(){}}),send=(type,id,x,y)=>events.get(type)(e(id,x,y));
send('pointerdown',1,300,300);send('pointerdown',2,500,300);send('pointermove',1,250,300);send('pointermove',2,550,300);assert.equal(run('zoom'),1.5);assert.equal(run('yaw'),-.6);assert.equal(run('pitch'),.4);send('pointerup',2,550,300);send('pointermove',1,260,310);send('pointerup',1,260,310);assert.equal(run('tapCount'),0,'Pinch lift must not release a piece');
run('zoom=1;panX=0;panY=0');send('pointerdown',1,300,300);send('pointerdown',2,500,300);send('pointermove',1,350,340);send('pointermove',2,550,340);assert.equal(run('zoom'),1);assert.equal(run('panX'),50);assert.ok(Math.abs(run('panY')-40)<1e-8);send('pointercancel',1,350,340);send('pointerup',2,550,340);assert.equal(run('tapCount'),0);assert.equal(run('pointers.size'),0);
run('zoom=1');send('pointerdown',1,390,300);send('pointerdown',2,410,300);send('pointermove',1,0,300);send('pointermove',2,800,300);assert.equal(run('zoom'),3);send('pointerup',1,0,300);send('pointerup',2,800,300);run('zoom=1');send('pointerdown',1,200,300);send('pointerdown',2,600,300);send('pointermove',1,395,300);send('pointermove',2,405,300);assert.equal(run('zoom'),.65);send('pointerup',1,395,300);send('pointerup',2,405,300);assert.equal(run('tapCount'),0);
send('pointerdown',1,400,300);send('pointerup',1,400,300);assert.equal(run('tapCount'),1,'Single tap must still release');send('pointerdown',1,400,300);send('pointermove',1,450,300);send('pointerup',1,450,300);assert.equal(run('tapCount'),1);assert.equal(run('pointers.size'),0);const html=fs.readFileSync('dist/index.html','utf8');assert.ok(!html.includes('<aside>')&&!html.includes('class="instructions"')&&!html.includes('<footer>'));console.log('PASS: two-finger zoom/pan, zoom limits, pinch-to-one-finger transition, cancellation, no accidental piece release, single taps and explanation removal.');

// Alternating turns must always use screen axes and keep the puzzle pivot fixed.
run('orientation=null;yaw=-.6;pitch=.4');
for(let turn=0;turn<12;turn++){const horizontal=turn%2===0,axis=horizontal?'horizontal':'vertical',point='camera([2,3,7])',before=run(point);send('pointerdown',1,300,300);send('pointermove',1,horizontal?380:300,horizontal?300:380);send('pointerup',1,horizontal?380:300,horizontal?300:380);const after=run(point);assert.ok(Math.abs(before[horizontal?1:0]-after[horizontal?1:0])<1e-10,'Must rotate about screen '+axis+' axis after alternating turns');assert.ok(Math.hypot(...after.map((v,i)=>v-before[i]))>.1);assert.ok(run('camera([0,0,0]).every(v=>v===0)'),'Puzzle center stays fixed');const back=run('uncamera(camera([2,3,7]))');[2,3,7].forEach((v,i)=>assert.ok(Math.abs(back[i]-v)<1e-10));run("rotateScreen('"+axis+"',-.92)");const reversed=run(point);before.forEach((v,i)=>assert.ok(Math.abs(reversed[i]-v)<1e-10));run("rotateScreen('"+axis+"',.92)")}
console.log('PASS: alternating screen-axis turns, reverse drags, fixed puzzle center and inverse picking.');

run('orientation=null;yaw=0;pitch=0');
const front=()=>run('camera([0,0,1])');
send('pointerdown',1,300,300);
send('pointermove',1,350,350);
const diagonal=front();
assert.ok(diagonal[0]>.3 && diagonal[1]<-.3);
send('pointermove',1,350,400);
assert.ok(Math.abs(front()[0]-diagonal[0])<1e-10 && front()[1]<diagonal[1]);
send('pointermove',1,350,350);
send('pointermove',1,300,300);
send('pointerup',1,300,300);
assert.ok(Math.abs(front()[2]-1)<1e-10);
assert.equal(run('tapCount'),1);
console.log('PASS: diagonal, changing direction mid-drag and retracing without a tap');
