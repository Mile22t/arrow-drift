/* WebGL 1 renderer: depth is resolved for every pixel, never by face-center sorting. */
(function(root){
'use strict';
const add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,s)=>a.map(v=>v*s);
function mesh(faces,camera){const base=[],detail=[];function vertex(out,p,rgb){const q=camera(p);out.push(q[0],q[1],q[2],rgb[0]/255,rgb[1]/255,rgb[2]/255)}function tri(out,a,b,c,rgb){vertex(out,a,rgb);vertex(out,b,rgb);vertex(out,c,rgb)}
for(const f of faces){const {c,u,v,normal,size=1}=f,hu=f.hu,hv=f.hv,color=f.rgb,corner=(x,y,lift=0)=>add(add(c,mul(normal,lift*size)),add(mul(u,x*size),mul(v,y*size))),quad=(out,x0,y0,x1,y1,rgb,lift=0)=>{const a=corner(x0,y0,lift),b=corner(x1,y0,lift),d=corner(x0,y1,lift),e=corner(x1,y1,lift);tri(out,a,b,d,rgb);tri(out,d,b,e,rgb)};
quad(base,-hu,-hv,hu,hv,color);
if(f.exposed===false)continue;
const edge=color.map(x=>x*.78),line=(a,b,width,rgb)=>{const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);if(!length)return;const nx=-dy/length*width/2,ny=dx/length*width/2,p=[corner(a[0]+nx,a[1]+ny,.003),corner(b[0]+nx,b[1]+ny,.003),corner(b[0]-nx,b[1]-ny,.003),corner(a[0]-nx,a[1]-ny,.003)];tri(detail,p[0],p[1],p[2],rgb);tri(detail,p[0],p[2],p[3],rgb)};
quad(detail,-hu,-hv,hu,-hv+.012,edge,.002);quad(detail,-hu,hv-.012,hu,hv,edge,.002);quad(detail,-hu,-hv,-hu+.012,hv,edge,.002);quad(detail,hu-.012,-hv,hu,hv,edge,.002);
const d=f.direction,parallel=d.reduce((s,x,i)=>s+x*normal[i],0),brightness=.213*color[0]+.715*color[1]+.072*color[2];
const ink=brightness<118?[255,255,255]:[0,0,0];
if(Math.abs(parallel)<.5){
  const dx=d.reduce((s,n,i)=>s+n*u[i],0);
  const dy=d.reduce((s,n,i)=>s+n*v[i],0);
  const angle=f.turn||0;
  const x=dx*Math.cos(angle)-dy*Math.sin(angle);
  const y=dx*Math.sin(angle)+dy*Math.cos(angle);
  const nx=-y,ny=x;
  line([-.25*x,-.25*y],[.14*x,.14*y],.035,ink);tri(detail,corner(.27*x,.27*y,.003),corner(.05*x+.13*nx,.05*y+.13*ny,.003),corner(.05*x-.13*nx,.05*y-.13*ny,.003),ink)}
}return{base:new Float32Array(base),detail:new Float32Array(detail)}}
class DepthRenderer {
constructor(canvas){this.canvas=canvas;const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:false});if(!gl)throw Error('This device could not initialize WebGL');this.gl=gl;
const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader};
const vs=compile(gl.VERTEX_SHADER,'attribute vec3 position;attribute vec3 color;uniform vec2 viewport;uniform vec2 pan;uniform float focal;uniform float distance;varying vec3 tint;void main(){float w=distance-position.z;float near=1.0;float far=200.0;gl_Position=vec4(2.0*focal*position.x/viewport.x+2.0*pan.x/viewport.x*w,2.0*focal*position.y/viewport.y+(0.02-2.0*pan.y/viewport.y)*w,((far+near)/(far-near))*w-2.0*far*near/(far-near),w);tint=color;}');
const fs=compile(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.0);}');this.program=gl.createProgram();gl.attachShader(this.program,vs);gl.attachShader(this.program,fs);gl.linkProgram(this.program);if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(this.program));this.buffer=gl.createBuffer();this.position=gl.getAttribLocation(this.program,'position');this.color=gl.getAttribLocation(this.program,'color');this.uniforms={};for(const name of ['viewport','pan','focal','distance'])this.uniforms[name]=gl.getUniformLocation(this.program,name);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);gl.clearDepth(1);canvas.addEventListener('webglcontextlost',e=>e.preventDefault());canvas.addEventListener('webglcontextrestored',()=>{root.location.reload()});}
resize(width,height,dpr){this.canvas.width=Math.round(width*dpr);this.canvas.height=Math.round(height*dpr);this.gl.viewport(0,0,this.canvas.width,this.canvas.height)}
render(faces,options){const gl=this.gl,geometry=mesh(faces,options.camera);gl.useProgram(this.program);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform2f(this.uniforms.viewport,options.width,options.height);gl.uniform2f(this.uniforms.pan,options.panX,options.panY);gl.uniform1f(this.uniforms.focal,options.focal);gl.uniform1f(this.uniforms.distance,options.distance);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.enableVertexAttribArray(this.position);gl.enableVertexAttribArray(this.color);gl.vertexAttribPointer(this.position,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(this.color,3,gl.FLOAT,false,24,12);const draw=data=>{if(data.length){gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,data.length/6)}};gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);draw(geometry.base);gl.disable(gl.POLYGON_OFFSET_FILL);draw(geometry.detail);}
}
DepthRenderer.mesh=mesh;root.DepthRenderer=DepthRenderer;if(typeof module!=='undefined')module.exports=DepthRenderer;
})(globalThis);
