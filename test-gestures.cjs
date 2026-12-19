const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const code=html.slice(html.indexOf('function pageZoomed()'),html.indexOf('function fullLabels()'));
function setup(native=true,width=600,height=500){
 const state={ratios:[1.2,1.2],fixedRatio:[false,false],m:[0,0,3.6],j:[0,0,3.6],c:[.2,.3],family:'mandelbrot'},nodes={cross:{style:{}},stat0:{},stat1:{}},transforms=[];
 const ctx={save(){},restore(){},fillRect(){},setTransform(...v){transforms.push(v)},drawImage(){}};
 const planes=[0,1].map(i=>({r:{left:100+i*700,top:50,width,height},handlers:{},getBoundingClientRect(){return this.r},append(){},addEventListener(t,f){this.handlers[t]=f}}));
 nodes.cross.parentElement=planes[0];
 const canvases=planes.map(p=>({width,height,closest:selector=>selector==='.scene'?{classList:{contains:()=>false}}:p,getBoundingClientRect:()=>p.r,getContext:()=>ctx,setPointerCapture(){},addEventListener(){},classList:{remove(){},toggle(){}}}));
 const viewport={scale:1,addEventListener(type,listener){this[type]=listener}};
 const sandbox={state,canvases,window:native?{ontouchstart:null}:{},document:{documentElement:{classList:{toggle(name,on){nodes[name]=on}}},createElement:()=>({style:{},getContext:()=>ctx})},activeGestures:new Set(),renderers:[{dispose(){}},{dispose(){}}],lastRender:['',''],$:id=>nodes[id],flushHistory(){},syncRatio(i){nodes.updatedRatio=i},locale:()=> 'en',change(){},draw(){},notice(){},zoom(){}};
 sandbox.window.visualViewport=viewport;
 vm.createContext(sandbox);const cross=html.slice(html.indexOf('function updateCross()'),html.indexOf('function draw()'));const coordinates=html.slice(html.indexOf('function position('),html.indexOf('function point('));vm.runInContext(cross+coordinates+code,sandbox);
 const t=(id,x,y)=>({identifier:id,clientX:x,clientY:y});
 const send=(i,type,current,changed)=>{
  let prevented=false;
  planes[i].handlers[type]({target:{closest:()=>null},touches:current,changedTouches:changed,cancelable:true,preventDefault(){prevented=true}});
  return prevented;
 };
 return {state,nodes,sandbox,send,t,canvases,transforms};
}
for(const i of [0,1]){
 const {sandbox,nodes,send,t}=setup(),viewport=sandbox.window.visualViewport;
 const fingers=[t(1,300+i*700,300),t(2,500+i*700,300)];
 viewport.scale=3;viewport.resize();
 assert.equal(nodes['page-zoomed'],true);
 for(const type of ['touchstart','touchmove','gesturestart','gesturechange','gestureend','touchend']){
  assert.equal(send(i,type,fingers,fingers),false,type+' should allow browser zoom');
 }
 assert.equal(sandbox.activeGestures.size,0);
 viewport.scale=1;viewport.resize();
 assert.equal(nodes['page-zoomed'],false);
 assert.equal(send(i,'touchstart',fingers,fingers),true);
 assert.ok(sandbox.activeGestures.has(i));
 send(i,'touchend',[],fingers);
}
for(const i of [0,1]){
 const {state,nodes,sandbox,send,t}=setup(),k=i?'j':'m',offset=i*700;
 const start=[t(1,300+offset,300),t(2,500+offset,300)],end=[t(1,200+offset,300),t(2,600+offset,300)];
 send(i,'touchstart',[start[0]],[start[0]]);send(i,'touchstart',start,[start[1]]);send(i,'touchmove',end,end);
 assert.equal(state[k][2],1.8);assert.equal(state[k][0],0);assert.deepEqual(state.c,[.2,.3]);
 if(i===0){assert.ok(Math.abs(parseFloat(nodes.cross.style.left)-(50+.2/1.8*100))<1e-10);assert.ok(Math.abs(parseFloat(nodes.cross.style.top)-30)<1e-10)}
 send(i,'touchend',[end[0]],[end[1]]);send(i,'touchend',[],[end[0]]);
 assert.equal(state[k][2],1.8);assert.deepEqual(state.c,[.2,.3]);assert.equal(sandbox.activeGestures.size,0);
 // Off-center pinch, then pan with the remaining finger.
 send(i,'touchstart',start,start);const wide=[start[0],t(2,700+offset,300)];send(i,'touchmove',wide,wide);send(i,'touchend',[wide[0]],[wide[1]]);
 const moved=t(1,360+offset,350);send(i,'touchmove',[moved],[moved]);send(i,'touchend',[],[moved]);
 assert.ok(Math.abs(state[k][0]+.24)<1e-12);assert.ok(Math.abs(state[k][1]-.075)<1e-12);assert.deepEqual(state.c,[.2,.3]);
 send(i,'touchstart',start,start);send(i,'touchcancel',[],start);assert.equal(sandbox.activeGestures.size,0);
}
for(const i of [0,1]){
 const {state,canvases}=setup(),c=canvases[i],offset=i*700,k=i?'j':'m';
 const e=(x,y,shiftKey=false)=>({pointerType:'mouse',isPrimary:true,button:0,pointerId:1,clientX:x+offset,clientY:y,shiftKey});
 c.onpointerdown(e(250,175));c.onpointermove(e(550,425));c.onpointerup(e(550,425));assert.equal(state[k][2],1.8);assert.equal(state[k][0],0);assert.deepEqual(state.c,[.2,.3]);
 c.onpointerdown(e(300,300,true));c.onpointermove(e(360,350,true));c.onpointerup(e(360,350,true));assert.ok(Math.abs(state[k][0]+.18)<1e-12);assert.ok(Math.abs(state[k][1]-.15)<1e-12);
}
{
 const {state,nodes,send,t}=setup(true,390,844);
 const start=[t(1,180,400),t(2,340,400)],end=[t(1,140,500),t(2,380,500)];
 send(0,'touchstart',start,start);send(0,'touchmove',end,end);send(0,'touchend',[],end);
 assert.equal(state.m[2],2.4);
 assert.ok(Math.abs(state.m[1]-326.4/390)<1e-12);
 assert.ok(Math.abs(parseFloat(nodes.cross.style.top)-(50-(.3-state.m[1])/(2.4*844/390)*100))<1e-10);
}
// Dragging a rectangle sets a custom shape on just the selected panel.
for(const i of [0,1]){
 const {state,canvases,nodes}=setup(),c=canvases[i],k=i?'j':'m';
 function select(width,height){
  const event=(x,y)=>({pointerType:'mouse',isPrimary:true,button:0,pointerId:1,clientX:200+i*700+x,clientY:100+y});
  c.onpointerdown(event(0,0));c.onpointermove(event(width,height));c.onpointerup(event(width,height));
 }
 select(150,200);
 assert.equal(state.fixedRatio[i],false);assert.equal(state.fixedRatio[1-i],false);
 assert.equal(state.ratios[i],.75);assert.equal(state.ratios[1-i],1.2);
 assert.equal(nodes.updatedRatio,i);assert.equal(state[k][2],.9);
 select(400,100);assert.equal(state.ratios[i],2);
 select(60,300);assert.equal(state.ratios[i],.5);
 select(120,120);assert.equal(state.ratios[i],1);
 state.fixedRatio[i]=true;state.ratios[i]=1.2;
 const span=state[k][2];
 select(150,200);assert.equal(state.ratios[i],1.2);
 assert.ok(Math.abs(state[k][2]-span/4)<1e-10);
}
{
 const state={ratios:[1,1],m:[0,0,3],j:[0,0,4]};
 const box={state};
 vm.runInNewContext(html.slice(html.indexOf('const ratioFrames='),html.indexOf('const initial=')),box);
 box.fitRatio(0,2);assert.equal(state.m[2],6);
 box.fitRatio(0,.5);assert.equal(state.m[2],3);
 box.fitRatio(0,1);assert.equal(state.m[2],3);
 state.m=[1,2,1];
 box.fitRatio(0,2);assert.deepEqual([...state.m],[1,2,2]);
 assert.deepEqual(state.j,[0,0,4]);
}
console.log('PASS: custom zoom rectangles, browser zoom recovery, both panels pinch and release, off-center anchor, remaining-finger pan, cancellation, actual pin coordinates, mouse rectangle and Shift-pan');
