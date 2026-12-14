import {compileH3} from "./h3-v2.js";
var e=1.1,t=.2,n=3.6,r=.1;function i(e){let t=Math.max(0,Math.min(1,(e-1)/2));return 2*Math.PI*t**3*(10+t*(-15+6*t))}var a={inputEnc0W:0,inputEnc0B:2112,inputEnc2W:2208,inputEnc2B:11424,norm1W:11520,norm1B:11616,projW:11712,projB:20928,norm2W:21024,norm2B:21120,mlp0W:21216,mlp0B:58080,mlp2W:58464,mlp2B:95328,outNormW:95424,outNormB:95520,dir0W:95616,dir0B:104832,dir2W:104928,dir2B:105216,scale0W:105219,scale0B:114435,scale2W:114531,scale2B:114627,totalParams:114628};function o(e){let t=e.slice(),n=[[a.inputEnc2W,96,96],[a.projW,96,96],[a.mlp0W,96,384],[a.mlp2W,384,96],[a.dir0W,96,96]];for(let[r,i,a]of n){let n=r;for(let o=0;o<a;o+=32)for(let a=0;a<i;a++)for(let s=0;s<16;s++){let c=r+(o+s)*i+a;t[n++]=e[c],t[n++]=e[c+16*i]}}return t}var s=new Float32Array(1),c=new Uint32Array(s.buffer);function l(e){let t=new Uint16Array(e.length);for(let n=0;n<e.length;n++){s[0]=e[n];let r=c[0],i=r>>>16&32768,a=(r>>>23&255)-127,o=r&8388607;if(a===128)t[n]=i|31744|(o?512:0);else if(a>15)t[n]=i|31744;else if(a>=-14){let e=o+4096>>>13;t[n]=i|(a+15<<10)+e}else if(a>=-24){let e=-14-a,r=(8388608|o)>>>e+13;t[n]=i|r}else t[n]=i}return t}function u(e){let t=new Float32Array(e.length);for(let n=0;n<e.length;n++){let r=e[n],i=(r&32768)<<16,a=r>>>10&31,o=r&1023;if(a===0){if(o===0)c[0]=i;else{let e=o,t=-14;for(;!(e&1024);)e<<=1,t--;c[0]=i|t+127<<23|(e&1023)<<13}}else c[0]=a===31?i|2139095040|o<<13:i|a+112<<23|o<<13;t[n]=s[0]}return t}async function d(e,t){let n=await fetch(e,{signal:t});if(!n.ok)throw Error(`Failed to fetch ${e}: HTTP ${n.status}`);let r=await n.arrayBuffer();t?.throwIfAborted();let i=new Uint8Array(r);if(i.length>=2&&i[0]===31&&i[1]===139){if(typeof DecompressionStream>`u`)throw Error(`DecompressionStream is not supported in this browser`);let e=new DecompressionStream(`gzip`),n=new Blob([i]).stream().pipeThrough(e),r=await new Response(n).arrayBuffer();return t?.throwIfAborted(),r}return r}async function f(e,t){let n=await d(e,t),r=new DataView(n),i=String.fromCharCode(r.getUint8(0),r.getUint8(1),r.getUint8(2),r.getUint8(3));if(i!==`NEDO`)throw Error(`Invalid mesh asset header: ${i}`);let a=r.getUint32(4,!0);if(a!==1)throw Error(`Unsupported mesh asset version: ${a}`);let o=r.getUint32(8,!0),s=r.getUint32(12,!0),c=o*3*4,l=s*4*4;if(n.byteLength!==16+c+l)throw Error(`Unexpected mesh asset byte size: ${n.byteLength}`);return{vertexCount:o,tetCount:s,restPositions:new Float32Array(n,16,o*3),tets:new Uint32Array(n,16+c,s*4)}}async function p(e,t){let n=await d(e,t),r=new DataView(n),i=String.fromCharCode(r.getUint8(0),r.getUint8(1),r.getUint8(2),r.getUint8(3));if(i!==`NEDW`)throw Error(`Invalid weights asset header: ${i}`);let o=r.getUint32(4,!0);if(o!==1&&o!==2)throw Error(`Unsupported weights asset version: ${o}`);let s=r.getUint32(8,!0),c=r.getFloat32(12,!0),l=r.getFloat32(16,!0),u=o===2;if(s!==a.totalParams||n.byteLength!==20+s*(u?2:4))throw Error(`Unexpected weights asset size: ${s} params`);return{paramCount:s,contactScale:c,initialScale:l,weights:u?new Uint16Array(n,20,s):new Float32Array(n,20,s),isF16:u}}function m(e,t){let n=(1+Math.sqrt(5))/2,r=(e,t,n)=>{let r=Math.hypot(e,t,n);return[e/r,t/r,n/r]},i=[[-1,n,0],[1,n,0],[-1,-n,0],[1,-n,0],[0,-1,n],[0,1,n],[0,-1,-n],[0,1,-n],[n,0,-1],[n,0,1],[-n,0,-1],[-n,0,1]].map(([e,t,n])=>r(e,t,n)),a=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]],o=new Map,s=(e,t)=>{let n=e<t?e*65536+t:t*65536+e,a=o.get(n);if(a!==void 0)return a;let s=i[e],c=i[t],l=i.push(r(s[0]+c[0],s[1]+c[1],s[2]+c[2]))-1;return o.set(n,l),l};for(let e=0;e<t;e++){let e=Array(a.length*4),t=0;for(let n=0;n<a.length;n++){let[r,i,o]=a[n],c=s(r,i),l=s(i,o),u=s(o,r);e[t++]=[r,c,u],e[t++]=[c,i,l],e[t++]=[u,l,o],e[t++]=[c,l,u]}a=e}let c=new Uint16Array(a.length*3);for(let e=0;e<a.length;e++){let t=a[e];c[3*e]=t[0],c[3*e+1]=t[1],c[3*e+2]=t[2]}let l=new Float32Array(i.length*6);for(let t=0;t<i.length;t++){let[n,r,a]=i[t],o=t*6;l[o]=e*n,l[o+1]=e*(1+r),l[o+2]=e*a,l[o+3]=n,l[o+4]=r,l[o+5]=a}return{renderVertices:l,indices:c}}function h(e,t,n){let r=t.length/n,i=new Uint32Array(r),a=new Uint32Array(r);for(let i=0;i<3;i++){let o=1/0,s=-1/0;for(let t=i;t<e.length;t+=3)o=Math.min(o,e[t]),s=Math.max(s,e[t]);let c=s>o?1023/(s-o):0;for(let s=0;s<r;s++){let r=0;for(let a=0;a<n;a++)r+=e[t[s*n+a]*3+i];let l=Math.round((r/n-o)*c);for(let e=0;e<10;e++)a[s]|=(l>>>e&1)<<e*3+i}}for(let e=0;e<r;e++)i[e]=e;return i.sort((e,t)=>a[e]-a[t])}function g(e){let t=1;for(;t<e;)t<<=1;return t}function _(e,t=1e3){let n=e.vertexCount,r=e.tetCount,i=e.restPositions,a=e.tets,o=new Float32Array(r*9),s=new Float32Array(r),c=new Float32Array(n),l=new Uint32Array(n),u=0;for(let e=0;e<r;e++){let t=e*4,n=a[t],r=a[t+1],d=a[t+2],f=a[t+3];l[n]++,l[r]++,l[d]++,l[f]++;let p=i[n*3],m=i[n*3+1],h=i[n*3+2],g=i[r*3]-p,_=i[r*3+1]-m,v=i[r*3+2]-h,y=i[d*3]-p,b=i[d*3+1]-m,x=i[d*3+2]-h,S=i[f*3]-p,C=i[f*3+1]-m,w=i[f*3+2]-h,T=b*w-x*C,E=x*S-y*w,D=y*C-b*S,O=C*v-w*_,k=w*g-S*v,A=S*_-C*g,j=_*x-v*b,M=v*y-g*x,N=g*b-_*y,ee=g*T+_*E+v*D,te=ee/6;if(te<=0)throw Error(`Non-positive rest tet volume at tet ${e}: ${te}`);s[e]=te,u+=te;let ne=te*.25;c[n]+=ne,c[r]+=ne,c[d]+=ne,c[f]+=ne;let P=1/ee,F=e*9;o[F]=T*P,o[F+1]=O*P,o[F+2]=j*P,o[F+3]=E*P,o[F+4]=k*P,o[F+5]=M*P,o[F+6]=D*P,o[F+7]=A*P,o[F+8]=N*P}let d=new Float32Array(n);for(let e=0;e<n;e++)d[e]=c[e]*t;let f=new Uint32Array(n+1);for(let e=0;e<n;e++)f[e+1]=f[e]+l[e];let p=new Uint32Array(f.subarray(0,n)),m=new Uint32Array(r*4);for(let e=0;e<r;e++){let t=e*4;for(let n=0;n<4;n++){let r=a[t+n];m[p[r]++]=e<<2|n}}let h=new Float64Array(r*6),_=0;for(let e=0;e<r;e++){let t=e*4,r=a[t],i=a[t+1],o=a[t+2],s=a[t+3];h[_++]=r<i?r*n+i:i*n+r,h[_++]=r<o?r*n+o:o*n+r,h[_++]=r<s?r*n+s:s*n+r,h[_++]=i<o?i*n+o:o*n+i,h[_++]=i<s?i*n+s:s*n+i,h[_++]=o<s?o*n+s:s*n+o}let b=v(n,h),x=g(r*4*2),S=x-1,C=new Uint32Array(x),w=new Uint32Array(x),T=new Uint32Array(x),E=new Uint32Array(x),D=new Uint32Array(x),O=new Uint32Array(x),k=new Uint8Array(x),A=(e,t,n)=>{let r=e,i=t,a=n;if(r>i){let e=r;r=i,i=e}if(i>a){let e=i;i=a,a=e}if(r>i){let e=r;r=i,i=e}let o=(Math.imul(r,73856093)^Math.imul(i,19349663)^Math.imul(a,83492791))>>>0&S;for(;;){if(k[o]===0){k[o]=1,C[o]=r,w[o]=i,T[o]=a,E[o]=e,D[o]=t,O[o]=n;return}if(C[o]===r&&w[o]===i&&T[o]===a){k[o]=2;return}o=o+1&S}};for(let e=0;e<r;e++){let t=e*4,n=a[t],r=a[t+1],i=a[t+2],o=a[t+3];A(n,i,r),A(n,o,i),A(n,r,o),A(r,i,o)}let j=k.reduce((e,t)=>e+Number(t===1),0),M=new Uint32Array(j*3),N=0;for(let e=0;e<x;e++)k[e]===1&&(M[N++]=E[e],M[N++]=D[e],M[N++]=O[e]);return{vertexCount:n,tetCount:r,restPositions:i,tets:a,tetDmInv:o,tetVolume:s,vertexMass:d,vertexVolume:c,vTetRowPtr:f,vTetCorner:m,totalVolume:u,totalMass:u*t,...b,...y(n,M)}}function v(e,t){t.sort();let n=new Uint32Array(e);n.fill(1);let r=0,i=-1;for(let a=0;a<t.length;a++){let o=t[a];if(o!==i){i=o,r++;let t=Math.floor(o/e),a=o-t*e;n[t]++,n[a]++}}let a=new Uint32Array(e+1);for(let t=0;t<e;t++)a[t+1]=a[t]+n[t];let o=a[e],s=new Uint32Array(o),c=new Uint32Array(a.subarray(0,e));for(let t=0;t<e;t++)s[c[t]++]=t;i=-1;for(let n=0;n<t.length;n++){let r=t[n];if(r!==i){i=r;let t=Math.floor(r/e),n=r-t*e;s[c[t]++]=n,s[c[n]++]=t}}for(let t=0;t<e;t++)s.subarray(a[t],a[t+1]).sort();return{graphRowPtr:a,graphSrc:s,graphDirectedEdgeCount:o}}function y(e,t){let n=t.length/3,r=new Uint8Array(e);for(let e of t)r[e]=1;let i=0;for(let t=0;t<e;t++)r[t]&&i++;let a=new Uint32Array(i),o=new Int32Array(e);o.fill(-1);let s=0;for(let t=0;t<e;t++)r[t]&&(a[s]=t,o[t]=s,s++);let c=new Uint32Array(n*3),l=new Uint32Array(i);for(let e=0;e<t.length;e++){let n=o[t[e]];c[e]=n,l[n]++}let u=new Uint32Array(i+1);for(let e=0;e<i;e++)u[e+1]=u[e]+l[e];let d=new Uint32Array(u.subarray(0,i)),f=new Uint32Array(n*3);for(let e=0;e<n;e++){let t=c[e*3],n=c[e*3+1],r=c[e*3+2];f[d[t]++]=e,f[d[n]++]=e,f[d[r]++]=e}let p=g(n*4),m=p-1,h=new Uint32Array(p),_=new Uint32Array(p),v=new Uint8Array(p),y=new Uint32Array(p),b=new Uint32Array(p),x=new Uint32Array(p),S=new Uint32Array(p),C=(e,t,n)=>{let r=e<t?e:t,i=e<t?t:e,a=(Math.imul(r,73856093)^Math.imul(i,19349663))>>>0&m;for(;;){let e=v[a];if(e===0){h[a]=r,_[a]=i,y[a]=n,b[a]=4294967295,x[a]=4294967295,S[a]=4294967295,v[a]=1;return}if(h[a]===r&&_[a]===i){e===1?b[a]=n:e===2?x[a]=n:e===3&&(S[a]=n),e<4&&(v[a]=e+1);return}a=a+1&m}};for(let e=0;e<n;e++){let t=c[e*3],n=c[e*3+1],r=c[e*3+2];C(t,n,r),C(n,r,t),C(r,t,n)}let w=0,T=new Uint32Array(i);for(let e=0;e<p;e++)v[e]>0&&(w++,T[h[e]]++,T[_[e]]++);let E=new Uint32Array(w*2),D=new Uint32Array(w*2),O=new Uint32Array(w*4),k=new Uint32Array(i+1);for(let e=0;e<i;e++)k[e+1]=k[e]+T[e];let A=new Uint32Array(k.subarray(0,i)),j=new Uint32Array(w*2),M=0;for(let e=0;e<p;e++)if(v[e]>0){let t=h[e],n=_[e];E[M*2]=t,E[M*2+1]=n,D[M*2]=a[t],D[M*2+1]=a[n],O[M*4]=y[e],O[M*4+1]=b[e],O[M*4+2]=x[e],O[M*4+3]=S[e],j[A[t]++]=n,j[A[n]++]=t,M++}for(let e=0;e<i;e++)j.subarray(k[e],k[e+1]).sort();return{surfaceVertexCount:i,surfaceFaceCount:n,surfaceEdgeCount:w,surfaceIds:a,surfaceFacesGlobal:t,surfaceFacesLocal:c,surfaceEdgesGlobal:D,surfaceEdgesLocal:E,surfAdjRowPtr:k,surfAdjNeighbors:j,edgeOppsLocal:O,surfVFaceRowPtr:u,surfVFaceIds:f}}function b(){let n=new Float32Array(8649),r=new Uint32Array(16200),i=0;for(let a=0;a<3;a++){let o=2*t+.1+a*.008;for(let t=0;t<31;t++){let s=(t/30-.5)*e;for(let c=0;c<31;c++){let l=a*961+t*31+c;n[3*l]=s,n[3*l+1]=o,n[3*l+2]=(c/30-.5)*e,t+1<31&&c+1<31&&(r[i++]=l,r[i++]=l+31+1,r[i++]=l+31,r[i++]=l,r[i++]=l+1,r[i++]=l+31+1)}}}return{...x(n,r,.003),sphere:m(t,3)}}function x(e,t,n,r=.4){let i=e.length/3,a=y(i,t),{surfaceEdgesGlobal:o,edgeOppsLocal:s}=a,c=t.length/3,l=a.surfaceEdgeCount,u=0;for(let e=0;e<l;e++)s[4*e+1]!==4294967295&&u++;let d=c+u,f=new Uint32Array(d*4),p=new Float32Array(d),m=new Float32Array(c*4),h=new Float32Array(i),g=new Uint32Array(i),_=new Float64Array(l),b=0;for(let n=0;n<c;n++){let i=t[3*n],a=t[3*n+1],o=t[3*n+2],s=e[3*a]-e[3*i],c=e[3*a+1]-e[3*i+1],l=e[3*a+2]-e[3*i+2],u=e[3*o]-e[3*i],d=e[3*o+1]-e[3*i+1],_=e[3*o+2]-e[3*i+2],v=Math.hypot(s,c,l),y=(s*u+c*d+l*_)/v,x=Math.hypot(c*_-l*d,l*u-s*_,s*d-c*u)/v,S=.5*v*x,C=4*n;m[C]=1/v,m[C+1]=0,m[C+2]=-y/(v*x),m[C+3]=1/x;let w=4*b;f[w]=i,f[w+1]=a,f[w+2]=o,f[w+3]=i,p[b]=S,b++,g[i]++,g[a]++,g[o]++;let T=r*S/3;h[i]+=T,h[a]+=T,h[o]+=T}for(let t=0;t<l;t++){let r=o[2*t],c=o[2*t+1];if(_[t]=r*i+c,s[4*t+1]===4294967295)continue;let l=Math.hypot(e[3*r]-e[3*c],e[3*r+1]-e[3*c+1],e[3*r+2]-e[3*c+2]),u=a.surfaceIds[s[4*t]],d=a.surfaceIds[s[4*t+1]],m=4*b;f[m]=u,f[m+1]=d,f[m+2]=r,f[m+3]=c,p[b]=n*l,b++,g[u]++,g[d]++,g[r]++,g[c]++}let x=new Uint32Array(i+1);for(let e=0;e<i;e++)x[e+1]=x[e]+g[e];let S=new Uint32Array(x.subarray(0,i)),C=new Uint32Array(x[i]);for(let e=0;e<d;e++){let t=4*e,n=e<c?3:4;for(let e=0;e<n;e++){let n=f[t+e];C[S[n]++]=t+e}}return{vertexCount:i,restPositions:e,vertexMass:h,tetCount:0,shell:{indices:f,inverseRest:m,weights:p,rowPtr:x,corners:C},...a,...v(i,_)}}var S=.4,C=.1,w=.4,T=C*2;function E(){let e=S,t=T,n=w,r=[{normal:[0,1,0],corners:[[-.4,t,-.4],[-.4,t,n],[e,t,n],[e,t,-.4]]},{normal:[0,-1,0],corners:[[-.4,0,-.4],[e,0,-.4],[e,0,n],[-.4,0,n]]},{normal:[0,0,1],corners:[[-.4,0,n],[e,0,n],[e,t,n],[-.4,t,n]]},{normal:[0,0,-1],corners:[[e,0,-.4],[-.4,0,-.4],[-.4,t,-.4],[e,t,-.4]]},{normal:[1,0,0],corners:[[e,0,n],[e,0,-.4],[e,t,-.4],[e,t,n]]},{normal:[-1,0,0],corners:[[-.4,0,-.4],[-.4,0,n],[-.4,t,n],[-.4,t,-.4]]}],i=new Float32Array(r.length*4*6),a=new Uint16Array(r.length*6),o=0,s=0;for(let e=0;e<r.length;e++){let{normal:t,corners:n}=r[e],c=e*4;for(let e=0;e<4;e++){let r=n[e];i[o++]=r[0],i[o++]=r[1],i[o++]=r[2],i[o++]=t[0],i[o++]=t[1],i[o++]=t[2]}a[s++]=c,a[s++]=c+1,a[s++]=c+2,a[s++]=c,a[s++]=c+2,a[s++]=c+3}return{renderVertices:i,indices:a}}async function D(e,t){let n=await d(e,t);if(n.byteLength<16)throw Error(`Truncated manipulation scene asset`);let[r,i,a,o]=new Uint32Array(n,0,4),s=16+a*12+o*6;if(r!==1313686606||i!==1||!a||!o||n.byteLength!==s)throw Error(`Invalid manipulation scene asset`);let c=new Float32Array(n,16,a*3).slice(),l=new Uint16Array(n,16+a*12,o*3),u=new Uint32Array(l.length);for(let e=0;e<l.length;e++)u[e]=l[e];return{...x(c,u,.001*Math.sqrt(a/6436)),table:E()}}var O=`
struct SimUniforms {
    vertexCount: u32,
    tetCount: u32,
    surfVertexCount: u32,
    surfFaceCount: u32,

    surfEdgeCount: u32,
    maxVtPairs: u32,
    maxEePairs: u32,
    numPoolGroups: u32,

    dt: f32,
    invDt2: f32,
    gravity: f32,
    mu: f32,

    lam: f32,
    alpha: f32,
    bodyRadius: f32,
    bodyStiffness: f32,

    clothRadius: f32,
    clothStiffness: f32,
    friction: f32,
    frictionEps: f32,

    queryRadius: f32,
    restExclRadius: f32,
    datGamma: f32,
    datRadius: f32,

    edgeParallelEps: f32,
    groundHalfX: f32,
    groundHalfY: f32,
    groundHalfZ: f32,

    grabVertex: u32,
    grabStiffness: f32,
    grabRadius: f32,
    sphereRadius: f32,

    grabTargetX: f32,
    grabTargetY: f32,
    grabTargetZ: f32,
    sphereTurn: f32,

    maxContribs: u32,
    wgRefit: u32,
    bodyFriction: f32,
    topologicalRings: u32,

    massDamping: f32,
    relDamping: f32,
    sleepSpeed: f32,
    sleepFactor: f32,
};

struct SimScalars {
    _reservedPeak: u32,
    gradRms: f32,
    gradNormSq: f32,
    grabStartX: f32,

    logScaleX: f32,
    logScaleY: f32,
    logScaleZ: f32,
    grabStartY: f32,

    newLogScaleX: f32,
    newLogScaleY: f32,
    newLogScaleZ: f32,
    grabStartZ: f32,

    vtCount: atomic<u32>,
    eeCount: atomic<u32>,
    refreshFlag: atomic<u32>,
    predictorActive: u32,

    contribCount: atomic<u32>,
    contribOverflow: atomic<u32>,
    _res2: u32,
    _res3: u32,

    invertedTets: atomic<u32>,
    lowestYU32: atomic<u32>,
    maxSpeedSqU32: atomic<u32>,
    detectCount: atomic<u32>,

    vtOverflow: atomic<u32>,
    eeOverflow: atomic<u32>,
    _pad3: u32,
    _pad4: u32,
};

fn lengthSq(v: vec3<f32>) -> f32 {
    return dot(v, v);
}

fn maxComp(v: vec3<f32>) -> f32 {
    return max(v.x, max(v.y, v.z));
}

fn floatToOrderedU32(v: f32) -> u32 {
    let bits = bitcast<u32>(v);
    let mask = select(0x80000000u, 0xFFFFFFFFu, (bits & 0x80000000u) != 0u);
    return bits ^ mask;
}
`,k=`
struct TriClosestResult {
    closest: vec3<f32>,
    bary: vec3<f32>,
};

fn thinTriangleClosestPoint(a: vec3<f32>, b: vec3<f32>, c: vec3<f32>, p: vec3<f32>) -> TriClosestResult {
    var closest = a;
    var bary = vec3<f32>(1.0, 0.0, 0.0);
    var best = dot(p - a, p - a);
    let ab = b - a;
    let ac = c - a;
    let normal = cross(ab, ac);
    let areaSq = dot(normal, normal);
    if (areaSq > 0.0) {
        let v = dot(cross(p - a, ac), normal) / areaSq;
        let w = dot(cross(ab, p - a), normal) / areaSq;
        let u = 1.0 - v - w;
        if (u >= 0.0 && v >= 0.0 && w >= 0.0) {
            closest = a + v * ab + w * ac;
            bary = vec3<f32>(u, v, w);
            best = dot(p - closest, p - closest);
        }
    }
    for (var edge: u32 = 0u; edge < 3u; edge = edge + 1u) {
        var s = a;
        var e = b;
        var sId = 0u;
        var eId = 1u;
        if (edge == 1u) {
            s = a; e = c; sId = 0u; eId = 2u;
        } else if (edge == 2u) {
            s = b; e = c; sId = 1u; eId = 2u;
        }
        let dir = e - s;
        let sq = dot(dir, dir);
        var t = 0.0;
        if (sq > 0.0) {
            t = clamp(dot(p - s, dir) / sq, 0.0, 1.0);
        }
        let pt = s + t * dir;
        let d = dot(p - pt, p - pt);
        if (d < best) {
            best = d;
            closest = pt;
            var nb = vec3<f32>(0.0);
            nb[sId] = 1.0 - t;
            nb[eId] = t;
            bary = nb;
        }
    }
    return TriClosestResult(closest, bary);
}

fn triangleClosestPoint(a: vec3<f32>, b: vec3<f32>, c: vec3<f32>, p: vec3<f32>) -> TriClosestResult {
    let ab = b - a;
    let ac = c - a;
    let ap = p - a;
    let edgeSq = max(dot(ab, ab), max(dot(ac, ac), dot(c - b, c - b)));
    let cr = cross(ab, ac);
    if (dot(cr, cr) <= 1.0e-6 * edgeSq * edgeSq) {
        return thinTriangleClosestPoint(a, b, c, p);
    }

    let d1 = dot(ab, ap);
    let d2 = dot(ac, ap);
    if (d1 <= 0.0 && d2 <= 0.0) {
        return TriClosestResult(a, vec3<f32>(1.0, 0.0, 0.0));
    }

    let bp = p - b;
    let d3 = dot(ab, bp);
    let d4 = dot(ac, bp);
    if (d3 >= 0.0 && d4 <= d3) {
        return TriClosestResult(b, vec3<f32>(0.0, 1.0, 0.0));
    }

    let cp = p - c;
    let d5 = dot(ab, cp);
    let d6 = dot(ac, cp);
    if (d6 >= 0.0 && d5 <= d6) {
        return TriClosestResult(c, vec3<f32>(0.0, 0.0, 1.0));
    }

    let vc = d1 * d4 - d3 * d2;
    if (vc <= 0.0 && d1 >= 0.0 && d3 <= 0.0) {
        let v = d1 / (d1 - d3);
        return TriClosestResult(a + v * ab, vec3<f32>(1.0 - v, v, 0.0));
    }

    let vb = d5 * d2 - d1 * d6;
    if (vb <= 0.0 && d2 >= 0.0 && d6 <= 0.0) {
        let v = d2 / (d2 - d6);
        return TriClosestResult(a + v * ac, vec3<f32>(1.0 - v, 0.0, v));
    }

    let va = d3 * d6 - d5 * d4;
    if (va <= 0.0 && (d4 - d3) >= 0.0 && (d5 - d6) >= 0.0) {
        let v = (d4 - d3) / ((d4 - d3) + (d5 - d6));
        return TriClosestResult(b + v * (c - b), vec3<f32>(0.0, 1.0 - v, v));
    }

    if (va < 0.0 || vb < 0.0 || vc < 0.0 || (va + vb + vc) <= 0.0) {
        return thinTriangleClosestPoint(a, b, c, p);
    }
    let denom = 1.0 / (va + vb + vc);
    let v = vb * denom;
    let w = vc * denom;
    return TriClosestResult(a + v * ab + w * ac, vec3<f32>(1.0 - v - w, v, w));
}

fn diffProduct(a: f32, b: f32, c: f32, d: f32) -> f32 {
    let cd = c * d;
    return fma(a, b, -cd) + fma(-c, d, cd);
}

// Returns vec3(s, t, distanceSq) matching wp.closest_point_edge_edge (avoids sqrt)
fn closestPointEdgeEdge(
    p0: vec3<f32>,
    p1: vec3<f32>,
    q0: vec3<f32>,
    q1: vec3<f32>,
    eps: f32,
) -> vec3<f32> {
    let u = p1 - p0;
    let v = q1 - q0;
    let r = p0 - q0;
    let a = dot(u, u);
    let e = dot(v, v);
    let f = dot(v, r);
    let c = dot(u, r);
    let b = dot(u, v);

    var s = 0.0;
    var t = 0.0;
    if (a <= eps && e <= eps) {
        s = 0.0;
        t = 0.0;
    } else if (a <= eps) {
        s = 0.0;
        t = clamp(f / e, 0.0, 1.0);
    } else if (e <= eps) {
        t = 0.0;
        s = clamp(-c / a, 0.0, 1.0);
    } else {
        let denom = diffProduct(a, e, b, b);
        if (denom > 0.0) {
            s = clamp(diffProduct(b, f, c, e) / denom, 0.0, 1.0);
        } else {
            s = 0.0;
        }
        t = (b * s + f) / e;
        if (t < 0.0) {
            t = 0.0;
            s = clamp(-c / a, 0.0, 1.0);
        } else if (t > 1.0) {
            t = 1.0;
            s = clamp((b - c) / a, 0.0, 1.0);
        }
    }
    let sep = (p0 + s * u) - (q0 + t * v);
    return vec3<f32>(s, t, dot(sep, sep));
}

// Cubic contact potential matching leco/_src/solver/contact.py (body/cloth_contact_potential == "cubic")
fn contactLoadCubic(distance: f32, radius: f32, stiffness: f32) -> f32 {
    let pen = max(radius - distance, 0.0);
    return stiffness * (pen / radius) * pen;
}

// Smoothed Coulomb friction slip gradient matching leco/_src/solver/friction.py
fn frictionGradient(relative: vec3<f32>, normal: vec3<f32>, load: f32, eps: f32) -> vec3<f32> {
    if (load <= 0.0) {
        return vec3<f32>(0.0);
    }
    let tangent = relative - dot(relative, normal) * normal;
    let dist = length(tangent);
    if (dist <= 0.0) {
        return vec3<f32>(0.0);
    }
    let ratio = min(dist / eps, 1.0);
    let deriv = select(load, load * ratio * (2.0 - ratio), dist < eps);
    var grad = deriv * (tangent / dist);
    grad -= dot(grad, normal) * normal;
    return grad;
}
`,A=8,j=2336,M=`
struct Bounds { lo: vec3<f32>, hi: vec3<f32> };
// Keep the three levels dense: every query scans roots, only nearby roots need leaves.
fn clusterCount(faces: u32, edges: u32) -> u32 {
    return (faces + 63u) / 64u + (edges + 63u) / 64u;
}
fn leafBase(cluster: u32, total: u32) -> u32 { return total + 8u * cluster; }
fn primitiveBase(cluster: u32, total: u32) -> u32 { return 9u * total + 64u * cluster; }
`,N=`
${O}
@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read_write> scalars: SimScalars;
@group(0) @binding(2) var<storage, read_write> indirect: array<u32>;
@group(0) @binding(3) var<storage, read_write> predRefitIndirect: array<u32>;

fn setIndirect(slot: u32, x: u32) {
    let o = slot * 4u;
    indirect[o] = x;
    indirect[o + 1u] = 1u;
    indirect[o + 2u] = 1u;
    indirect[o + 3u] = 0u;
}

fn writePairDispatch() {
    let vt = min(atomicLoad(&scalars.vtCount), u.maxVtPairs);
    let ee = min(atomicLoad(&scalars.eeCount), u.maxEePairs);
    let vtWg = min((vt + 127u) / 128u, 32768u);
    let eeWg = min((ee + 127u) / 128u, 32768u);
    setIndirect(0u, vtWg);
    setIndirect(1u, eeWg);
    let isActive = scalars.predictorActive != 0u;
    setIndirect(2u, select(0u, (u.vertexCount + 63u) / 64u, isActive));
    setIndirect(3u, select(0u, vtWg, isActive));
    setIndirect(4u, select(0u, eeWg, isActive));
    predRefitIndirect[0] = select(0u, u.wgRefit, isActive);
    predRefitIndirect[1] = 1u;
    predRefitIndirect[2] = 1u;
    predRefitIndirect[3] = 0u;
}

@compute @workgroup_size(1)
fn update_pair_dispatch() {
    writePairDispatch();
}

@compute @workgroup_size(1)
fn end_predictor_cycle() {
    if (atomicLoad(&scalars.refreshFlag) == 0u) {
        scalars.predictorActive = 0u;
    }
    writePairDispatch();
}
`,ee=`
${O}
${M}
@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read_write> scalars: SimScalars;
@group(0) @binding(2) var<storage, read> positions: array<f32>;
@group(0) @binding(3) var<storage, read_write> snapshot: array<f32>;
@group(0) @binding(4) var<storage, read> faces: array<u32>;
@group(0) @binding(5) var<storage, read> edges: array<u32>;
@group(0) @binding(6) var<storage, read> order: array<u32>;
@group(0) @binding(7) var<storage, read_write> bounds: array<Bounds>;
@group(0) @binding(8) var<storage, read_write> dispatch: array<vec4<u32>>;

var<workgroup> refresh: u32;
var<workgroup> lows: array<vec3<f32>, 64>;
var<workgroup> highs: array<vec3<f32>, 64>;

fn readVertex(vertex: u32) -> vec3<f32> {
    let i = vertex * 3u;
    return vec3<f32>(positions[i], positions[i + 1u], positions[i + 2u]);
}

@compute @workgroup_size(64)
fn refit_snapshot(@builtin(workgroup_id) gid: vec3<u32>, @builtin(local_invocation_index) lane: u32) {
    if (lane == 0u) {
        refresh = atomicLoad(&scalars.refreshFlag);
        if (gid.x == 0u) {
            // A cached snapshot needs no query threads. Keep stale pair counts available for DAT.
            let vt = (u.surfVertexCount * ${A}u + 63u) / 64u;
            let ee = (u.surfEdgeCount * ${A}u + 63u) / 64u;
            dispatch[5] = vec4<u32>(select(0u, vt, refresh != 0u), 1u, 1u, 0u);
            dispatch[6] = vec4<u32>(select(0u, ee, refresh != 0u), 1u, 1u, 0u);
        }
    }
    if (workgroupUniformLoad(&refresh) == 0u) { return; }

    let vertex = gid.x * 64u + lane;
    if (vertex == 0u) {
        atomicAdd(&scalars.detectCount, 1u);
        atomicStore(&scalars.vtCount, 0u);
        atomicStore(&scalars.eeCount, 0u);
    }
    if (vertex < u.vertexCount) {
        let i = vertex * 3u;
        snapshot[i] = positions[i];
        snapshot[i + 1u] = positions[i + 1u];
        snapshot[i + 2u] = positions[i + 2u];
    }
    let faceGroups = (u.surfFaceCount + 63u) / 64u;
    if (gid.x >= faceGroups + (u.surfEdgeCount + 63u) / 64u) { return; }

    // Invalid lanes contribute an empty box to the reduction.
    var lo = vec3<f32>(3.402823e38);
    var hi = -lo;
    if (gid.x < faceGroups) {
        if (vertex < u.surfFaceCount) {
            let i = order[vertex] * 3u;
            let a = readVertex(faces[i]);
            let b = readVertex(faces[i + 1u]);
            let c = readVertex(faces[i + 2u]);
            lo = min(a, min(b, c));
            hi = max(a, max(b, c));
        }
    } else {
        let slot = (gid.x - faceGroups) * 64u + lane;
        if (slot < u.surfEdgeCount) {
            let i = order[u.surfFaceCount + slot] * 2u;
            let a = readVertex(edges[i]);
            let b = readVertex(edges[i + 1u]);
            lo = min(a, b);
            hi = max(a, b);
        }
    }
    let total = clusterCount(u.surfFaceCount, u.surfEdgeCount);
    bounds[primitiveBase(gid.x, total) + lane] = Bounds(lo, hi);
    lows[lane] = lo;
    highs[lane] = hi;
    workgroupBarrier();
    for (var stride = 1u; stride < 64u; stride *= 2u) {
        if ((lane % (stride * 2u)) == 0u) {
            lows[lane] = min(lows[lane], lows[lane + stride]);
            highs[lane] = max(highs[lane], highs[lane + stride]);
            if (stride == 4u) {
                bounds[leafBase(gid.x, total) + lane / 8u] = Bounds(lows[lane], highs[lane]);
            }
        }
        workgroupBarrier();
    }
    if (lane == 0u) {
        bounds[gid.x] = Bounds(lows[0], highs[0]);
    }
}
`,te=`
${O}
${k}
${M}
const QUERY_LANES: u32 = ${A}u;
struct TopoOffsets {
    surfaceIdsOff: u32,
    facesLocalOff: u32,
    edgesLocalOff: u32,
    surfAdjRowPtrOff: u32,
    surfAdjNeighborsOff: u32,
    edgeOppsLocalOff: u32,
    _pad0: u32,
    _pad1: u32,
};

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<uniform> topo: TopoOffsets;
@group(0) @binding(2) var<storage, read_write> scalars: SimScalars;
@group(0) @binding(3) var<storage, read> pos: array<f32>;
@group(0) @binding(4) var<storage, read> restPos: array<f32>;
@group(0) @binding(5) var<storage, read> topoU32: array<u32>;
@group(0) @binding(6) var<storage, read> bounds: array<Bounds>;
@group(0) @binding(7) var<storage, read> sortedPrims: array<u32>;
@group(1) @binding(0) var<storage, read_write> pairFirst: array<u32>;
@group(1) @binding(1) var<storage, read_write> pairSecond: array<u32>;

fn readPos(gIdx: u32) -> vec3<f32> {
    let o = gIdx * 3u;
    return vec3<f32>(pos[o], pos[o + 1u], pos[o + 2u]);
}

fn boxDistanceSq(lo: vec3<f32>, hi: vec3<f32>, box: Bounds) -> f32 {
    let gap = max(max(lo - box.hi, box.lo - hi), vec3<f32>(0.0));
    return dot(gap, gap);
}

fn readRest(gIdx: u32) -> vec3<f32> {
    let o = gIdx * 3u;
    return vec3<f32>(restPos[o], restPos[o + 1u], restPos[o + 2u]);
}

struct NeighborRow {
    begin: u32, end: u32, lowest: u32, highest: u32,
};

fn neighborRow(vertex: u32) -> NeighborRow {
    // Every surface vertex belongs to a face. Its sorted adjacency row is nonempty.
    let begin = topo.surfAdjNeighborsOff + topoU32[topo.surfAdjRowPtrOff + vertex];
    let end = topo.surfAdjNeighborsOff + topoU32[topo.surfAdjRowPtrOff + vertex + 1u];
    return NeighborRow(begin, end, topoU32[begin], topoU32[end - 1u]);
}

fn isSurfNeighbor(row: NeighborRow, targetVertex: u32) -> bool {
    if (targetVertex < row.lowest || targetVertex > row.highest) { return false; }
    for (var k = row.begin; k < row.end; k++) {
        let neighbor = topoU32[k];
        if (neighbor >= targetVertex) { return neighbor == targetVertex; }
    }
    return false;
}

@compute @workgroup_size(64)
fn query_vt(@builtin(global_invocation_id) gid: vec3<u32>) {
    if ((gid.x / QUERY_LANES) >= u.surfVertexCount) {
        return;
    }
    let sv = sortedPrims[u.surfFaceCount + u.surfEdgeCount + (gid.x / QUERY_LANES)];
    let neighbors = neighborRow(sv);
    let gv = topoU32[topo.surfaceIdsOff + sv];
    let p = readPos(gv);
    if (!(abs(p.x) < 1.0e4 && abs(p.y) < 1.0e4 && abs(p.z) < 1.0e4)) {
        return;
    }
    let total = clusterCount(u.surfFaceCount, u.surfEdgeCount);
    let radius = u.queryRadius;
    let radiusSq = radius * radius;
    let restExclSq = u.restExclRadius * u.restExclRadius;
    let aabbCutSq = (radius + 1.0e-6) * (radius + 1.0e-6);

    for (var group = gid.x % QUERY_LANES; group < (u.surfFaceCount + 63u) / 64u; group += QUERY_LANES) {
        if (boxDistanceSq(p, p, bounds[group]) > aabbCutSq) { continue; }
        for (var leaf = 0u; leaf < 8u; leaf++) {
            if (boxDistanceSq(p, p, bounds[leafBase(group, total) + leaf]) > aabbCutSq) { continue; }
            let begin = group * 64u + leaf * 8u;
            let end = min(begin + 8u, u.surfFaceCount);
            var hits = 0u;
            for (var slot = begin; slot < end; slot++) {
                if (boxDistanceSq(p, p, bounds[primitiveBase(group, total) + slot % 64u]) > aabbCutSq) { continue; }
                let face = sortedPrims[slot];
                let fo = topo.facesLocalOff + face * 3u;
                let la = topoU32[fo];
                let lb = topoU32[fo + 1u];
                let lc = topoU32[fo + 2u];
                if (sv == la || sv == lb || sv == lc) {
                    continue;
                }
                // Apply cheap 2-ring topological filter before reading positions & running closest-point math
                if (u.topologicalRings > 1u && (isSurfNeighbor(neighbors, la) || isSurfNeighbor(neighbors, lb) || isSurfNeighbor(neighbors, lc))) {
                    continue;
                }
                let ga = topoU32[topo.surfaceIdsOff + la];
                let gb = topoU32[topo.surfaceIdsOff + lb];
                let gc = topoU32[topo.surfaceIdsOff + lc];
                let a = readPos(ga);
                let b = readPos(gb);
                let c = readPos(gc);

                let tc = triangleClosestPoint(a, b, c, p);
                let diff = tc.closest - p;
                if (dot(diff, diff) >= radiusSq) {
                    continue;
                }
                // Rest-pose exclusion
                if (u.restExclRadius > 0.0) {
                    let rp = readRest(gv);
                    let rtc = triangleClosestPoint(readRest(ga), readRest(gb), readRest(gc), rp);
                    let rdiff = rtc.closest - rp;
                    if (dot(rdiff, rdiff) < restExclSq) {
                        continue;
                    }
                }
                hits |= 1u << (slot - begin);
            }
            if (hits == 0u) { continue; }
            let count = countOneBits(hits);
            var dst = atomicAdd(&scalars.vtCount, count);
            if (dst + count > u.maxVtPairs) { atomicStore(&scalars.vtOverflow, 1u); }
            while (hits != 0u && dst < u.maxVtPairs) {
                pairFirst[dst] = gv;
                pairSecond[dst] = sortedPrims[begin + firstTrailingBit(hits)];
                hits &= hits - 1u;
                dst++;
            }
        }
    }
}

fn oppositeOf(edge: u32, a: u32, b: u32) -> bool {
    let base = topo.edgeOppsLocalOff + edge * 4u;
    let opposite = vec4<u32>(topoU32[base], topoU32[base + 1u], topoU32[base + 2u], topoU32[base + 3u]);
    return any(opposite == vec4<u32>(a)) || any(opposite == vec4<u32>(b));
}

fn edgeWithinRadiusSq(a: vec3<f32>, b: vec3<f32>, c: vec3<f32>, d: vec3<f32>, radiusSq: f32) -> bool {
    return closestPointEdgeEdge(a, b, c, d, u.edgeParallelEps).z < radiusSq;
}

@compute @workgroup_size(64)
fn query_ee(@builtin(global_invocation_id) gid: vec3<u32>) {
    if ((gid.x / QUERY_LANES) >= u.surfEdgeCount) {
        return;
    }
    let sourceSlot = gid.x / QUERY_LANES;
    let e = sortedPrims[u.surfFaceCount + sourceSlot];
    let eo = topo.edgesLocalOff + e * 2u;
    let lu0 = topoU32[eo];
    let lu1 = topoU32[eo + 1u];
    let firstNeighbors = neighborRow(lu0);
    let secondNeighbors = neighborRow(lu1);
    let gu0 = topoU32[topo.surfaceIdsOff + lu0];
    let gu1 = topoU32[topo.surfaceIdsOff + lu1];
    let p0 = readPos(gu0);
    let p1 = readPos(gu1);
    let sourceValid = all(abs(p0) < vec3<f32>(1e4)) && all(abs(p1) < vec3<f32>(1e4));

    let total = clusterCount(u.surfFaceCount, u.surfEdgeCount);
    let radius = u.queryRadius;
    let radiusSq = radius * radius;
    let restExclSq = u.restExclRadius * u.restExclRadius;
    let aabbCutSq = (radius + 1.0e-6) * (radius + 1.0e-6);
    let loE = min(p0, p1);
    let hiE = max(p0, p1);

    // Visit each unordered pair once in the spatially sorted edge array.
    for (var group = sourceSlot / 64u + gid.x % QUERY_LANES; group < (u.surfEdgeCount + 63u) / 64u; group += QUERY_LANES) {
        let cluster = group + (u.surfFaceCount + 63u) / 64u;
        if (boxDistanceSq(loE, hiE, bounds[cluster]) > aabbCutSq) { continue; }
        for (var leaf = 0u; leaf < 8u; leaf++) {
            if (boxDistanceSq(loE, hiE, bounds[leafBase(cluster, total) + leaf]) > aabbCutSq) { continue; }
            let begin = group * 64u + leaf * 8u;
            let end = min(begin + 8u, u.surfEdgeCount);
            var forwardHits = 0u;
            var reverseHits = 0u;
            for (var slot = max(begin, sourceSlot + 1u); slot < end; slot++) {
                if (boxDistanceSq(loE, hiE, bounds[primitiveBase(cluster, total) + slot % 64u]) > aabbCutSq) { continue; }
                let other = sortedPrims[u.surfFaceCount + slot];
                let oeo = topo.edgesLocalOff + other * 2u;
                let lv0 = topoU32[oeo];
                let lv1 = topoU32[oeo + 1u];
                if (lu0 == lv0 || lu0 == lv1 || lu1 == lv0 || lu1 == lv1) {
                    continue;
                }
                // Apply cheap 2-ring topological & opposite-vertex filter before edge distance math
                var allowFwd = sourceValid;
                var allowRev = true;
                if (u.topologicalRings > 1u && (isSurfNeighbor(firstNeighbors, lv0) || isSurfNeighbor(firstNeighbors, lv1)
                    || isSurfNeighbor(secondNeighbors, lv0) || isSurfNeighbor(secondNeighbors, lv1))) {
                    allowFwd = allowFwd && oppositeOf(other, lu0, lu1);
                    allowRev = allowRev && oppositeOf(e, lv0, lv1);
                    if (!allowFwd && !allowRev) { continue; }
                }
                let gv0 = topoU32[topo.surfaceIdsOff + lv0];
                let gv1 = topoU32[topo.surfaceIdsOff + lv1];
                let q0 = readPos(gv0);
                let q1 = readPos(gv1);

                // The narrow phase is directed: nearly parallel edges can choose different
                // closest features, and the opposite-vertex exemption is directional too.
                var forward = allowFwd && edgeWithinRadiusSq(p0, p1, q0, q1, radiusSq);
                var reverse = allowRev && all(abs(q0) < vec3<f32>(1e4)) && all(abs(q1) < vec3<f32>(1e4))
                    && edgeWithinRadiusSq(q0, q1, p0, p1, radiusSq);
                if (!forward && !reverse) { continue; }
                if (u.restExclRadius > 0.0) {
                    let a = readRest(gu0); let b = readRest(gu1);
                    let c = readRest(gv0); let d = readRest(gv1);
                    forward = forward && !edgeWithinRadiusSq(a, b, c, d, restExclSq);
                    reverse = reverse && !edgeWithinRadiusSq(c, d, a, b, restExclSq);
                }
                let bit = 1u << (slot - begin);
                forwardHits |= select(0u, bit, forward);
                reverseHits |= select(0u, bit, reverse);
            }
            var hits = forwardHits | reverseHits;
            if (hits == 0u) { continue; }
            // All accepted directions in this eight-edge leaf share one global reservation.
            let count = countOneBits(forwardHits) + countOneBits(reverseHits);
            var dst = atomicAdd(&scalars.eeCount, count);
            if (dst + count > u.maxEePairs) { atomicStore(&scalars.eeOverflow, 1u); }
            while (hits != 0u) {
                let offset = firstTrailingBit(hits);
                let bit = 1u << offset;
                let other = sortedPrims[u.surfFaceCount + begin + offset];
                if ((forwardHits & bit) != 0u && dst < u.maxEePairs) {
                    pairFirst[dst] = e;
                    pairSecond[dst] = other;
                    dst++;
                }
                if ((reverseHits & bit) != 0u && dst < u.maxEePairs) {
                    pairFirst[dst] = other;
                    pairSecond[dst] = e;
                    dst++;
                }
                hits &= hits - 1u;
            }
        }
    }
}
`,ne=`
const SMALL_LENGTH_EPS: f32 = 1.0e-9;
const DAT_SEPARATION_EPS: f32 = 1.0e-6;
const FLOAT32_EPS: f32 = 1.1920929e-7;
const DAT_ULP_FACTOR: f32 = 4.0;

fn datSeparationEpsilon(coordScale: f32) -> f32 {
    return max(DAT_SEPARATION_EPS, DAT_ULP_FACTOR * FLOAT32_EPS * coordScale);
}

struct SepCert {
    valid: bool,
    n: vec3<f32>,
    softSupport: vec3<f32>,
    rigidSupport: vec3<f32>,
    gap: f32,
};

fn certifyPairSeparator(
    rawN: vec3<f32>,
    softV: mat3x3<f32>,
    softCount: u32,
    rigidV: mat3x3<f32>,
    rigidCount: u32,
) -> SepCert {
    let len = length(rawN);
    if (len <= SMALL_LENGTH_EPS) {
        return SepCert(false, vec3<f32>(0.0), softV[0], rigidV[0], 0.0);
    }
    let n = rawN / len;
    let origin = rigidV[0];
    var softSup = softV[0];
    var softProj = dot(n, softV[0] - origin);
    for (var i: u32 = 1u; i < softCount; i = i + 1u) {
        let v = softV[i];
        let proj = dot(n, v - origin);
        if (proj < softProj) {
            softProj = proj;
            softSup = v;
        }
    }
    var rigidSup = rigidV[0];
    var rigidProj = 0.0;
    for (var i: u32 = 1u; i < rigidCount; i = i + 1u) {
        let v = rigidV[i];
        let proj = dot(n, v - origin);
        if (proj > rigidProj) {
            rigidProj = proj;
            rigidSup = v;
        }
    }
    let gap = softProj - rigidProj;
    return SepCert(gap > 0.0, n, softSup, rigidSup, gap);
}

fn certifyUnorientedSeparator(
    axis: vec3<f32>,
    posV: mat3x3<f32>,
    posCount: u32,
    negV: mat3x3<f32>,
    negCount: u32,
) -> SepCert {
    let c1 = certifyPairSeparator(axis, posV, posCount, negV, negCount);
    if (c1.valid) {
        return c1;
    }
    return certifyPairSeparator(-axis, posV, posCount, negV, negCount);
}

fn normalizedFeatureCross(first: vec3<f32>, second: vec3<f32>) -> vec3<f32> {
    let l1 = dot(first, first);
    let l2 = dot(second, second);
    let eps2 = SMALL_LENGTH_EPS * SMALL_LENGTH_EPS;
    if (l1 <= eps2 || l2 <= eps2) {
        return vec3<f32>(0.0);
    }
    let cr = cross(first, second);
    let cr2 = dot(cr, cr);
    if (cr2 <= 1.0e-8 * l1 * l2) {
        return vec3<f32>(0.0);
    }
    return cr / sqrt(cr2);
}

fn closestPointOnSegmentStable(pt: vec3<f32>, segA: vec3<f32>, segB: vec3<f32>) -> vec3<f32> {
    let dir = segB - segA;
    let l2 = dot(dir, dir);
    if (l2 <= SMALL_LENGTH_EPS * SMALL_LENGTH_EPS) {
        return segA;
    }
    if (dot(pt - segA, pt - segA) <= dot(pt - segB, pt - segB)) {
        let t = clamp(dot(pt - segA, dir) / l2, 0.0, 1.0);
        return segA + t * dir;
    }
    let rdir = -dir;
    let t = clamp(dot(pt - segB, rdir) / l2, 0.0, 1.0);
    return segB + t * rdir;
}

fn findVTSeparator(
    vertex: vec3<f32>,
    ta: vec3<f32>,
    tb: vec3<f32>,
    tc: vec3<f32>,
    sepEps: f32,
) -> SepCert {
    let vPrim = mat3x3<f32>(vertex, vec3<f32>(0.0), vec3<f32>(0.0));
    let tri = mat3x3<f32>(ta, tb, tc);
    let cp = triangleClosestPoint(ta, tb, tc, vertex);
    let closestAxis = vertex - cp.closest;
    if (length(closestAxis) >= 2.0 * sepEps) {
        let cert = certifyPairSeparator(closestAxis, vPrim, 1u, tri, 3u);
        if (cert.valid && cert.gap >= 2.0 * sepEps) {
            return cert;
        }
    }
    let faceAxis = normalizedFeatureCross(tb - ta, tc - ta);
    var best = SepCert(false, vec3<f32>(0.0), vertex, ta, 0.0);
    for (var ci: u32 = 0u; ci < 5u; ci = ci + 1u) {
        var candAxis = closestAxis;
        if (ci == 1u) {
            candAxis = faceAxis;
        } else if (ci == 2u) {
            candAxis = cross(faceAxis, tb - ta);
        } else if (ci == 3u) {
            candAxis = cross(faceAxis, tc - ta);
        } else if (ci == 4u) {
            candAxis = cross(faceAxis, tc - tb);
        }
        let cert = certifyUnorientedSeparator(candAxis, vPrim, 1u, tri, 3u);
        if (cert.valid && (!best.valid || cert.gap > best.gap)) {
            best = cert;
        }
    }
    return best;
}

fn findEESeparator(
    e0a: vec3<f32>,
    e0b: vec3<f32>,
    e1a: vec3<f32>,
    e1b: vec3<f32>,
    sepEps: f32,
) -> SepCert {
    let e0V = mat3x3<f32>(e0a, e0b, vec3<f32>(0.0));
    let e1V = mat3x3<f32>(e1a, e1b, vec3<f32>(0.0));
    let edge0 = e0b - e0a;
    let edge1 = e1b - e1a;
    let ee = closestPointEdgeEdge(e0a, e0b, e1a, e1b, SMALL_LENGTH_EPS * SMALL_LENGTH_EPS);
    let genAxis = (e0a + ee.x * edge0) - (e1a + ee.y * edge1);

    var best = certifyUnorientedSeparator(genAxis, e0V, 2u, e1V, 2u);
    if (best.valid && best.gap >= 2.0 * sepEps) {
        return best;
    }

    let e0Len2 = dot(edge0, edge0);
    let e1Len2 = dot(edge1, edge1);
    let eps2 = SMALL_LENGTH_EPS * SMALL_LENGTH_EPS;
    let edgeCross = normalizedFeatureCross(edge1, edge0);

    for (var ci: u32 = 1u; ci < 8u; ci = ci + 1u) {
        var candAxis = edgeCross;
        if (ci == 2u) {
            candAxis = e0a - closestPointOnSegmentStable(e0a, e1a, e1b);
        } else if (ci == 3u) {
            candAxis = e0b - closestPointOnSegmentStable(e0b, e1a, e1b);
        } else if (ci == 4u) {
            candAxis = closestPointOnSegmentStable(e1a, e0a, e0b) - e1a;
        } else if (ci == 5u) {
            candAxis = closestPointOnSegmentStable(e1b, e0a, e0b) - e1b;
        } else if (ci == 6u) {
            candAxis = select(vec3<f32>(0.0), genAxis - (dot(genAxis, edge0) / e0Len2) * edge0, e0Len2 > eps2);
        } else if (ci == 7u) {
            candAxis = select(vec3<f32>(0.0), genAxis - (dot(genAxis, edge1) / e1Len2) * edge1, e1Len2 > eps2);
        }
        let cert = certifyUnorientedSeparator(candAxis, e0V, 2u, e1V, 2u);
        if (cert.valid && (!best.valid || cert.gap > best.gap)) {
            best = cert;
        }
    }
    return best;
}

fn placeDatDivisionPlane(
    n: vec3<f32>,
    negSupport: vec3<f32>,
    gap: f32,
    posApproach: f32,
    negApproach: f32,
    sepEps: f32,
) -> vec3<f32> {
    var lmbd = 0.5;
    if (gap >= 2.0 * sepEps) {
        let total = posApproach + negApproach;
        if (total > 0.0) {
            lmbd = negApproach / total;
        }
        let minFrac = max(0.05, sepEps / gap);
        lmbd = clamp(lmbd, minFrac, 1.0 - minFrac);
    }
    return negSupport + (lmbd * gap) * n;
}

fn planarTruncationT(
    v: vec3<f32>,
    dv: vec3<f32>,
    n: vec3<f32>,
    d: vec3<f32>,
    gammaR: f32,
    minSignedDist: f32,
) -> f32 {
    let s0 = dot(n, v - d) - minSignedDist;
    let nd = dot(n, dv);
    let s1 = s0 + nd;
    if (s0 < 0.0) {
        return select(0.0, 1.0, s1 >= s0);
    }
    if (s1 >= 0.0) {
        return 1.0;
    }
    let t = s0 / (s0 - s1);
    return clamp(t * gammaR, 0.0, 1.0);
}
`,P=`
${O}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read_write> scalars: SimScalars;
@group(0) @binding(2) var<storage, read> snapshotRef: array<f32>;
@group(0) @binding(3) var<storage, read> originPos: array<f32>;
@group(0) @binding(4) var<storage, read> proposedPos: array<f32>;
@group(0) @binding(5) var<storage, read_write> displacement: array<f32>;
@group(0) @binding(6) var<storage, read_write> fractions: array<atomic<u32>>;
@group(0) @binding(7) var<storage, read_write> candidate: array<f32>;
@group(0) @binding(8) var<storage, read> grad: array<f32>;
@group(0) @binding(9) var<storage, read_write> lastGrad: array<f32>;
@group(0) @binding(10) var<storage, read_write> lastUpdate: array<f32>;

@compute @workgroup_size(64)
fn dat_init(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i == 0u) {
        atomicStore(&scalars.refreshFlag, 0u);
    }
    if (i >= u.vertexCount) {
        return;
    }
    let o = i * 3u;
    displacement[o] = proposedPos[o] - originPos[o];
    displacement[o + 1u] = proposedPos[o + 1u] - originPos[o + 1u];
    displacement[o + 2u] = proposedPos[o + 2u] - originPos[o + 2u];
    atomicStore(&fractions[i], bitcast<u32>(1.0f));
}

// Specialized dat_init for advance_to_predictor: target = inertial - (0, g*dt^2, 0), origin = candidate
@compute @workgroup_size(64)
fn dat_init_predictor(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i == 0u) {
        atomicStore(&scalars.refreshFlag, 0u);
    }
    if (i >= u.vertexCount) {
        return;
    }
    let o = i * 3u;
    let gravDisp = u.gravity * u.dt * u.dt;
    displacement[o] = proposedPos[o] - originPos[o];
    displacement[o + 1u] = (proposedPos[o + 1u] - gravDisp) - originPos[o + 1u];
    displacement[o + 2u] = proposedPos[o + 2u] - originPos[o + 2u];
    atomicStore(&fractions[i], bitcast<u32>(1.0f));
}

// Incremental DAT sphere-budget projection matching leco/_src/solver/dat_kernels.py _apply_incremental
fn projectVertex(i: u32, pt: vec3<f32>) -> vec3<f32> {
    let o = i * 3u;
    let t = bitcast<f32>(atomicLoad(&fractions[i]));
    let disp = vec3<f32>(displacement[o], displacement[o + 1u], displacement[o + 2u]);
    let refP = vec3<f32>(snapshotRef[o], snapshotRef[o + 1u], snapshotRef[o + 2u]);

    let planar = pt + disp * t;
    let dir = planar - pt;
    let offset = pt - refP;
    let r = u.datRadius;
    let a = dot(dir, dir);
    let b = 2.0 * dot(offset, dir);
    let c = dot(offset, offset) - r * r;
    var budget = 1.0;
    if (length(offset + dir) > r && a > 0.0) {
        let disc = sqrt(max(b * b - 4.0 * a * c, 0.0));
        var root = 0.0;
        if (b >= 0.0) {
            root = -2.0 * c / max(b + disc, 1.0e-30);
        } else {
            root = (-b + disc) / max(2.0 * a, 1.0e-30);
        }
        budget = clamp(root, 0.0, 1.0);
    }
    let actualStep = dir * budget;
    let newPos = pt + actualStep;
    candidate[o] = newPos.x;
    candidate[o + 1u] = newPos.y;
    candidate[o + 2u] = newPos.z;

    if (budget < 1.0 || length(newPos - refP) >= r * (1.0 - 1.0e-6)) {
        atomicMax(&scalars.refreshFlag, 1u);
    }
    return actualStep;
}

@compute @workgroup_size(64)
fn dat_apply_incremental(@builtin(global_invocation_id) gid: vec3<u32>) {
    if (gid.x >= u.vertexCount) { return; }
    let o = gid.x * 3u;
    projectVertex(gid.x, vec3<f32>(originPos[o], originPos[o + 1u], originPos[o + 2u]));
}

// Pair-wise truncation is complete before these dispatches. Each lane can
// now read and replace its own vertex without an intermediate candidate.
fn projectCandidate(i: u32) -> vec3<f32> {
    let o = i * 3u;
    return projectVertex(i, vec3<f32>(candidate[o], candidate[o + 1u], candidate[o + 2u]));
}

@compute @workgroup_size(64)
fn dat_apply_predictor(@builtin(global_invocation_id) gid: vec3<u32>) {
    if (gid.x < u.vertexCount) { projectCandidate(gid.x); }
}

@compute @workgroup_size(64)
fn dat_commit_iteration(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i >= u.vertexCount) { return; }
    let step = projectCandidate(i);
    let o = i * 3u;
    for (var axis = 0u; axis < 3u; axis++) {
        let stride = u.vertexCount * 3u;
        for (var bank = 2u; bank > 0u; bank--) {
            let dest = bank * stride + o + axis;
            lastGrad[dest] = lastGrad[dest - stride];
            lastUpdate[dest] = lastUpdate[dest - stride];
        }
        lastGrad[o + axis] = grad[o + axis];
        lastUpdate[o + axis] = step[axis];
    }
    if (i == 0u) {
        scalars.logScaleX = scalars.newLogScaleX;
        scalars.logScaleY = scalars.newLogScaleY;
        scalars.logScaleZ = scalars.newLogScaleZ;
    }
}
`,F=`
${O}
${k}
${ne}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read_write> scalars: SimScalars;
@group(0) @binding(2) var<storage, read> originPos: array<f32>;
@group(0) @binding(3) var<storage, read> displacement: array<f32>;
@group(0) @binding(4) var<storage, read> prims: array<u32>; // facesGlobal [F*3] or edgesGlobal [E*2]
@group(0) @binding(5) var<storage, read> pairFirst: array<u32>;
@group(0) @binding(6) var<storage, read> pairSecond: array<u32>;
@group(0) @binding(7) var<storage, read_write> fractions: array<atomic<u32>>;

fn readOrig(idx: u32) -> vec3<f32> {
    let o = idx * 3u;
    return vec3<f32>(originPos[o], originPos[o + 1u], originPos[o + 2u]);
}

fn readDisp(idx: u32) -> vec3<f32> {
    let o = idx * 3u;
    return vec3<f32>(displacement[o], displacement[o + 1u], displacement[o + 2u]);
}

fn atomicMinFrac(vIdx: u32, t: f32) {
    if (t < 1.0) {
        atomicMin(&fractions[vIdx], bitcast<u32>(max(t, 0.0)));
    }
}

@compute @workgroup_size(128)
fn dat_truncate_vt(@builtin(global_invocation_id) gid: vec3<u32>, @builtin(num_workgroups) nwg: vec3<u32>) {
    let count = min(atomicLoad(&scalars.vtCount), u.maxVtPairs);
    let stride = nwg.x * 128u;
    var pair = gid.x;
    while (pair < count) {
        let v = pairFirst[pair];
        let face = pairSecond[pair];
        let fo = face * 3u;
        let a = prims[fo];
        let b = prims[fo + 1u];
        let c = prims[fo + 2u];

        let pv = readOrig(v);
        let pa = readOrig(a);
        let pb = readOrig(b);
        let pc = readOrig(c);

        let dv = readDisp(v);
        let da = readDisp(a);
        let db = readDisp(b);
        let dc = readDisp(c);

        var coordScale = 1.0;
        coordScale = max(coordScale, maxComp(abs(pv)));
        coordScale = max(coordScale, maxComp(abs(pa)));
        coordScale = max(coordScale, maxComp(abs(pb)));
        coordScale = max(coordScale, maxComp(abs(pc)));
        let sepEps = datSeparationEpsilon(coordScale);

        // Conservative swept-AABB early-out: if strictly separated along any axis by >= 2*sepEps
        // across all t in [0, 1], an axis-aligned plane certifies t = 1 for every vertex.
        let pv1 = pv + dv;
        let pa1 = pa + da;
        let pb1 = pb + db;
        let pc1 = pc + dc;
        let vLo = min(pv, pv1);
        let vHi = max(pv, pv1);
        let tLo = min(min(min(pa, pa1), min(pb, pb1)), min(pc, pc1));
        let tHi = max(max(max(pa, pa1), max(pb, pb1)), max(pc, pc1));
        let pad = vec3<f32>(2.0 * sepEps);
        if (any(vHi + pad < tLo) || any(tHi + pad < vLo)) {
            pair = pair + stride;
            continue;
        }

        let cert = findVTSeparator(pv, pa, pb, pc, sepEps);
        if (cert.valid) {
            let n = cert.n;
            let dvN = max(-dot(n, dv), 0.0);
            let dtN = max(max(dot(n, da), dot(n, db)), max(dot(n, dc), 0.0));
            let plane = placeDatDivisionPlane(n, cert.rigidSupport, cert.gap, dvN, dtN, sepEps);
            atomicMinFrac(v, planarTruncationT(pv, dv, n, plane, u.datGamma, sepEps));
            atomicMinFrac(a, planarTruncationT(pa, da, -n, plane, u.datGamma, sepEps));
            atomicMinFrac(b, planarTruncationT(pb, db, -n, plane, u.datGamma, sepEps));
            atomicMinFrac(c, planarTruncationT(pc, dc, -n, plane, u.datGamma, sepEps));
        }
        pair = pair + stride;
    }
}

@compute @workgroup_size(128)
fn dat_truncate_ee(@builtin(global_invocation_id) gid: vec3<u32>, @builtin(num_workgroups) nwg: vec3<u32>) {
    let count = min(atomicLoad(&scalars.eeCount), u.maxEePairs);
    let stride = nwg.x * 128u;
    var pair = gid.x;
    while (pair < count) {
        let e0 = pairFirst[pair];
        let e1 = pairSecond[pair];
        let a = prims[e0 * 2u];
        let b = prims[e0 * 2u + 1u];
        let c = prims[e1 * 2u];
        let d = prims[e1 * 2u + 1u];

        let pa = readOrig(a);
        let pb = readOrig(b);
        let pc = readOrig(c);
        let pd = readOrig(d);

        let da = readDisp(a);
        let db = readDisp(b);
        let dc = readDisp(c);
        let dd = readDisp(d);

        var coordScale = 1.0;
        coordScale = max(coordScale, maxComp(abs(pa)));
        coordScale = max(coordScale, maxComp(abs(pb)));
        coordScale = max(coordScale, maxComp(abs(pc)));
        coordScale = max(coordScale, maxComp(abs(pd)));
        let sepEps = datSeparationEpsilon(coordScale);

        // Conservative swept-AABB early-out
        let pa1 = pa + da;
        let pb1 = pb + db;
        let pc1 = pc + dc;
        let pd1 = pd + dd;
        let e0Lo = min(min(pa, pa1), min(pb, pb1));
        let e0Hi = max(max(pa, pa1), max(pb, pb1));
        let e1Lo = min(min(pc, pc1), min(pd, pd1));
        let e1Hi = max(max(pc, pc1), max(pd, pd1));
        let pad = vec3<f32>(2.0 * sepEps);
        if (any(e0Hi + pad < e1Lo) || any(e1Hi + pad < e0Lo)) {
            pair = pair + stride;
            continue;
        }

        let cert = findEESeparator(pa, pb, pc, pd, sepEps);
        if (cert.valid) {
            let n = cert.n;
            let de0 = max(max(-dot(n, da), -dot(n, db)), 0.0);
            let de1 = max(max(dot(n, dc), dot(n, dd)), 0.0);
            let plane = placeDatDivisionPlane(n, cert.rigidSupport, cert.gap, de0, de1, sepEps);
            atomicMinFrac(a, planarTruncationT(pa, da, n, plane, u.datGamma, sepEps));
            atomicMinFrac(b, planarTruncationT(pb, db, n, plane, u.datGamma, sepEps));
            atomicMinFrac(c, planarTruncationT(pc, dc, -n, plane, u.datGamma, sepEps));
            atomicMinFrac(d, planarTruncationT(pd, dd, -n, plane, u.datGamma, sepEps));
        }
        pair = pair + stride;
    }
}
`;function I(e,t){return`${t?`enable f16;
alias NetFloat = f16;`:`alias NetFloat = f32;`}\n${e}`}var re=`
const W_ENC0_W: u32 = ${a.inputEnc0W}u;
const W_ENC0_B: u32 = ${a.inputEnc0B}u;
const W_ENC2_W: u32 = ${a.inputEnc2W}u;
const W_ENC2_B: u32 = ${a.inputEnc2B}u;
const W_NORM1_W: u32 = ${a.norm1W}u;
const W_NORM1_B: u32 = ${a.norm1B}u;
const W_PROJ_W: u32 = ${a.projW}u;
const W_PROJ_B: u32 = ${a.projB}u;
const W_NORM2_W: u32 = ${a.norm2W}u;
const W_NORM2_B: u32 = ${a.norm2B}u;
const W_MLP0_W: u32 = ${a.mlp0W}u;
const W_MLP0_B: u32 = ${a.mlp0B}u;
const W_MLP2_W: u32 = ${a.mlp2W}u;
const W_MLP2_B: u32 = ${a.mlp2B}u;
const W_OUTN_W: u32 = ${a.outNormW}u;
const W_OUTN_B: u32 = ${a.outNormB}u;
const W_DIR0_W: u32 = ${a.dir0W}u;
const W_DIR0_B: u32 = ${a.dir0B}u;
const W_DIR2_W: u32 = ${a.dir2W}u;
const W_DIR2_B: u32 = ${a.dir2B}u;
const W_SCL0_W: u32 = ${a.scale0W}u;
const W_SCL0_B: u32 = ${a.scale0B}u;
const W_SCL2_W: u32 = ${a.scale2W}u;
const W_SCL2_B: u32 = ${a.scale2B}u;

const FLT_TINY: f32 = 1.17549435e-38;
const INV_SQRT2: f32 = 0.7071067811865475;

fn silu(x: f32) -> f32 {
    return x / (1.0 + exp(-x));
}

`,ie=`
${O}

const FLT_TINY: f32 = 1.17549435e-38;

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read_write> scalars: SimScalars;
@group(0) @binding(3) var<storage, read> partial: array<vec2<f32>>;
var<workgroup> scratch: array<f32, 64>;

@compute @workgroup_size(64)
fn rms_finalize(@builtin(local_invocation_index) lane: u32) {
    let groups = (u.vertexCount + 63u) / 64u;
    var localPeak = 0.0;
    for (var g = lane; g < groups; g += 64u) { localPeak = max(localPeak, partial[g].x); }
    scratch[lane] = localPeak;
    workgroupBarrier();
    for (var k = 32u; k > 0u; k /= 2u) {
        if (lane < k) { scratch[lane] = max(scratch[lane], scratch[lane + k]); }
        workgroupBarrier();
    }
    let peak = workgroupUniformLoad(&scratch[0]);
    var sum = 0.0;
    for (var g = lane; g < groups; g += 64u) {
        let p = partial[g];
        let ratio = p.x / max(peak, FLT_TINY);
        sum += p.y * ratio * ratio;
    }
    scratch[lane] = sum;
    workgroupBarrier();
    for (var k = 32u; k > 0u; k /= 2u) {
        if (lane < k) { scratch[lane] += scratch[lane + k]; }
        workgroupBarrier();
    }
    if (lane == 0u) {
        let meanSq = scratch[0] / (3.0 * f32(u.vertexCount));
        scalars.gradRms = max(peak * sqrt(max(meanSq, FLT_TINY)), FLT_TINY);
        scalars.gradNormSq = peak * peak * meanSq;
    }
}
`,L=`
fn weight(i: u32) -> f32 {
    return f32(weights[i / 2u][i % 2u]);
}

fn densePair(matrix: u32, inputs: u32, block: u32, k: u32, lane: u32) -> vec2<f32> {
    return vec2<f32>(weights[matrix / 2u + (block * inputs + k) * 16u + lane]);
}
`,R=`
// A register vector holds the same channel from four consecutive vertices.
// Sixteen lanes share their activations and reuse every weight across all four.
const VERTICES_PER_TILE = 16u;
var<workgroup> activations: array<vec4<NetFloat>, 384>; // 4 rows x 96 channels
var<workgroup> partial: array<vec4<f32>, 64>; // 4 rows x 16 lanes

fn projectPair(row: u32, lane: u32, matrix: u32, bias: u32, block: u32) -> array<vec4<NetFloat>, 2> {
    let channel = block * 32u + lane;
    var lo = vec4<f32>(weight(bias + channel));
    var hi = vec4<f32>(weight(bias + channel + 16u));
    for (var k = 0u; k < 96u; k++) {
        let x = vec4<f32>(activations[row * 96u + k]);
        let w = densePair(matrix, 96u, block, k, lane);
        lo = fma(x, vec4<f32>(w.x), lo);
        hi = fma(x, vec4<f32>(w.y), hi);
    }
    return array<vec4<NetFloat>, 2>(vec4<NetFloat>(lo), vec4<NetFloat>(hi));
}

// Keep the same 16-lane summation tree for all four vertices.
fn channelMean(sum: vec4<f32>, row: u32, lane: u32) -> vec4<f32> {
    let base = row * 16u;
    partial[base + lane] = sum;
    workgroupBarrier();
    for (var stride = 8u; stride >= 2u; stride /= 2u) {
        if (lane < stride) {
            partial[base + lane] += partial[base + lane + stride];
        }
        workgroupBarrier();
    }
    let mean = (partial[base] + partial[base + 1u]) / 96.0;
    workgroupBarrier();
    return mean;
}

fn normalize(hidden: array<vec4<NetFloat>, 6>, row: u32, lane: u32, scale: u32, bias: u32, valid: vec4<bool>) {
    var h: array<vec4<f32>, 6>;
    for (var r = 0u; r < 6u; r++) {
        h[r] = vec4<f32>(hidden[r]);
    }
    let mean = channelMean(h[0] + h[1] + h[2] + h[3] + h[4] + h[5], row, lane);
    var variance = vec4<f32>(0.0);
    for (var r = 0u; r < 6u; r++) {
        let d = h[r] - mean;
        variance = fma(d, d, variance);
    }
    let invStd = inverseSqrt(channelMean(variance, row, lane) + 1.0e-5);
    for (var r = 0u; r < 6u; r++) {
        let channel = r * 16u + lane;
        let result = (h[r] - mean) * invStd * weight(scale + channel) + weight(bias + channel);
        activations[row * 96u + channel] = vec4<NetFloat>(select(vec4<f32>(0.0), result, valid));
    }
    workgroupBarrier();
}

`,z=`
${O}
${re}

// 7 storage buffers (<= 8 WebGPU limit)
@group(0) @binding(0) var<uniform> u: SimUniforms;

@group(0) @binding(2) var<storage, read> weights: array<vec2<NetFloat>>;
${L}
@group(0) @binding(3) var<storage, read> node: array<f32>;
@group(0) @binding(6) var<storage, read_write> hiddenOut: array<NetFloat>; // [N * 96]
@group(0) @binding(7) var<storage, read_write> norm1Out: array<NetFloat>;  // [N * 96]

${R}
var<workgroup> features: array<vec4<NetFloat>, 88>; // 4 rows x 22 features

@compute @workgroup_size(16, 4)
fn nn_encode_norm1(@builtin(workgroup_id) group: vec3<u32>, @builtin(local_invocation_id) lid: vec3<u32>) {
    let lane = lid.x;
    let row = lid.y;
    let vertex = group.x * VERTICES_PER_TILE + row * 4u;
    let valid = vertex + vec4<u32>(0u, 1u, 2u, 3u) < vec4<u32>(u.vertexCount);
    for (var k = lane; k < 22u; k += 16u) {
        var feature = vec4f(0);
        for (var v = 0u; v < 4u; v++) {
            if (valid[v]) { feature[v] = node[(vertex + v) * 31u + 9u + k]; }
        }
        features[row * 22u + k] = vec4<NetFloat>(feature);
    }
    workgroupBarrier();

    for (var r = 0u; r < 6u; r++) {
        let oc = r * 16u + lane;
        var sum = vec4<f32>(weight(W_ENC0_B + oc));
        for (var k = 0u; k < 22u; k++) {
            sum = fma(vec4<f32>(features[row * 22u + k]), vec4<f32>(weight(W_ENC0_W + oc * 22u + k)), sum);
        }
        let x = vec4<f32>(vec4<NetFloat>(sum));
        activations[row * 96u + oc] = vec4<NetFloat>(x / (1.0 + exp(-x)));
    }
    workgroupBarrier();

    var h: array<vec4<NetFloat>, 6>;
    var hf: array<vec4<f32>, 6>;
    for (var block = 0u; block < 3u; block++) {
        let p = projectPair(row, lane, W_ENC2_W, W_ENC2_B, block);
        h[2u * block] = p[0];
        h[2u * block + 1u] = p[1];
        hf[2u * block] = vec4<f32>(p[0]);
        hf[2u * block + 1u] = vec4<f32>(p[1]);
    }
    let mean = channelMean(hf[0] + hf[1] + hf[2] + hf[3] + hf[4] + hf[5], row, lane);
    var variance = vec4<f32>(0.0);
    for (var r = 0u; r < 6u; r++) {
        let d = hf[r] - mean;
        variance = fma(d, d, variance);
    }
    let invStd = inverseSqrt(channelMean(variance, row, lane) + 1.0e-5);
    for (var r = 0u; r < 6u; r++) {
        let channel = r * 16u + lane;
        let normalized = vec4<NetFloat>((hf[r] - mean) * invStd * weight(W_NORM1_W + channel) + weight(W_NORM1_B + channel));
        for (var v = 0u; v < 4u; v++) {
            if (valid[v]) {
                let i = (vertex + v) * 96u + channel;
                hiddenOut[i] = h[r][v];
                norm1Out[i] = normalized[v];
            }
        }
    }
}
`,ae=`
${O}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read> norm1In: array<NetFloat>;   // [N * 96]
@group(0) @binding(2) var<storage, read> graphRowPtr: array<u32>; // [N + 1]
@group(0) @binding(3) var<storage, read> graphSrc: array<u32>;    // [E_dir]
@group(0) @binding(4) var<storage, read_write> meanOut: array<NetFloat>; // [N * 96]

// Compensate reciprocal rounding before storing the mean at network precision,
// as in leco/_src/nn/kernels.py.
fn neighborMean(total: f32, degree: f32, reciprocal: f32) -> NetFloat {
    let quotient = total * reciprocal;
    return NetFloat(fma(fma(-quotient, degree, total), reciprocal, quotient));
}

// 32 lanes across channels (3 channels/lane = 96), 4 vertices per workgroup -> 100% coalesced 128B loads!
@compute @workgroup_size(32, 4)
fn nn_csr_mean(
    @builtin(workgroup_id) wgid: vec3<u32>,
    @builtin(local_invocation_id) lid: vec3<u32>,
) {
    let v = wgid.x * 4u + lid.y;
    if (v >= u.vertexCount) {
        return;
    }
    let tx = lid.x; // 0..31
    let begin = graphRowPtr[v];
    let end = graphRowPtr[v + 1u];

    var s0 = 0.0;
    var s1 = 0.0;
    var s2 = 0.0;
    for (var e = begin; e < end; e = e + 1u) {
        let base = graphSrc[e] * 96u + tx;
        s0 += f32(norm1In[base]);
        s1 += f32(norm1In[base + 32u]);
        s2 += f32(norm1In[base + 64u]);
    }
    let deg = f32(max(end - begin, 1u));
    let invDeg = 1.0 / deg;
    let outBase = v * 96u + tx;
    meanOut[outBase] = neighborMean(s0, deg, invDeg);
    meanOut[outBase + 32u] = neighborMean(s1, deg, invDeg);
    meanOut[outBase + 64u] = neighborMean(s2, deg, invDeg);
}
`,B=`
${O}
${re}

// 6 storage buffers (<= 8 WebGPU limit)
@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read> weights: array<vec2<NetFloat>>;
${L}
@group(0) @binding(2) var<storage, read> hiddenIn: array<NetFloat>;  // [N * 96]
@group(0) @binding(3) var<storage, read> meanIn: array<NetFloat>;    // [N * 96]
@group(0) @binding(4) var<storage, read_write> dirOut: array<f32>;      // [N * 3]
@group(0) @binding(5) var<storage, read_write> poolPartial: array<f32>;
@group(0) @binding(6) var<storage, read> topo: array<u32>; // [numPoolGroups * 96]

${R}
var<workgroup> hiddenTile: array<vec4<NetFloat>, 384>; // 4 rows x 96 channels

fn gelu4(input: vec4<NetFloat>) -> vec4<NetFloat> {
    let x = vec4<f32>(input);
    let z = x * INV_SQRT2;
    let a = abs(z);
    let t = 1.0 / (1.0 + 0.3275911 * a);
    let poly = (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
    let erf = select(1.0 - poly * exp(-a * a), vec4<f32>(1.0), a >= vec4<f32>(6.0));
    return vec4<NetFloat>(0.5 * x * (1.0 + select(-erf, erf, z >= vec4<f32>(0.0))));
}

@compute @workgroup_size(16, 4)
fn nn_block_and_heads(@builtin(workgroup_id) group: vec3<u32>, @builtin(local_invocation_id) lid: vec3<u32>) {
    let lane = lid.x;
    let row = lid.y;
    let vertex = group.x * VERTICES_PER_TILE + row * 4u;
    let valid = vertex + vec4<u32>(0u, 1u, 2u, 3u) < vec4<u32>(u.vertexCount);
    var h: array<vec4<NetFloat>, 6>;
    for (var r = 0u; r < 6u; r++) {
        let channel = r * 16u + lane;
        var input = vec4<NetFloat>(0.0);
        var residual = vec4<NetFloat>(0.0);
        for (var v = 0u; v < 4u; v++) {
            if (valid[v]) {
                let i = (vertex + v) * 96u + channel;
                input[v] = meanIn[i];
                residual[v] = hiddenIn[i];
            }
        }
        activations[row * 96u + channel] = input;
        h[r] = residual;
    }
    workgroupBarrier();

    for (var block = 0u; block < 3u; block++) {
        let p = projectPair(row, lane, W_PROJ_W, W_PROJ_B, block);
        h[block * 2u] += p[0];
        h[block * 2u + 1u] += p[1];
    }
    normalize(h, row, lane, W_NORM2_W, W_NORM2_B, valid);

    // Stream the 384-wide MLP through 96 hidden channels at a time.
    var mlp: array<vec4<f32>, 6>;
    for (var r = 0u; r < 6u; r++) {
        mlp[r] = vec4<f32>(weight(W_MLP2_B + r * 16u + lane));
    }
    for (var tile = 0u; tile < 4u; tile++) {
        for (var part = 0u; part < 3u; part++) {
            let block = tile * 3u + part;
            let p = projectPair(row, lane, W_MLP0_W, W_MLP0_B, block);
            hiddenTile[row * 96u + part * 32u + lane] = gelu4(p[0]);
            hiddenTile[row * 96u + part * 32u + lane + 16u] = gelu4(p[1]);
        }
        workgroupBarrier();
        for (var b = 0u; b < 3u; b++) {
            var lo = mlp[b * 2u];
            var hi = mlp[b * 2u + 1u];
            for (var k = 0u; k < 96u; k++) {
                let x = vec4<f32>(hiddenTile[row * 96u + k]);
                let w = densePair(W_MLP2_W, 384u, b, tile * 96u + k, lane);
                lo = fma(x, vec4<f32>(w.x), lo);
                hi = fma(x, vec4<f32>(w.y), hi);
            }
            mlp[b * 2u] = lo;
            mlp[b * 2u + 1u] = hi;
        }
        workgroupBarrier();
    }
    for (var r = 0u; r < 6u; r++) {
        h[r] += vec4<NetFloat>(mlp[r]);
    }
    normalize(h, row, lane, W_OUTN_W, W_OUTN_B, valid);

    if (row == 0u) {
        for (var r = 0u; r < 6u; r++) {
            let channel = r * 16u + lane;
            for (var obj = 0u; obj < topo[0]; obj++) {
                var sum = 0.0;
                for (var rowIndex = 0u; rowIndex < 4u; rowIndex++) {
                    let x = vec4f(activations[rowIndex * 96u + channel]);
                    for (var v = 0u; v < 4u; v++) {
                        let vertex = group.x * 16u + rowIndex * 4u + v;
                        if (vertex < u.vertexCount && topo[topo[1] + vertex] == obj) { sum += x[v]; }
                    }
                }
                poolPartial[(obj * u.numPoolGroups + group.x) * 96u + channel] = sum;
            }
        }
    }

    for (var block = 0u; block < 3u; block++) {
        let p = projectPair(row, lane, W_DIR0_W, W_DIR0_B, block);
        for (var i = 0u; i < 2u; i++) {
            let x = vec4<f32>(p[i]);
            h[block * 2u + i] = vec4<NetFloat>(x / (1.0 + exp(-x)));
        }
    }
    workgroupBarrier();
    for (var r = 0u; r < 6u; r++) {
        activations[row * 96u + r * 16u + lane] = h[r];
    }
    workgroupBarrier();
    if (lane < 3u) {
        var s = vec4<f32>(weight(W_DIR2_B + lane));
        for (var k = 0u; k < 96u; k++) {
            s = fma(vec4<f32>(activations[row * 96u + k]), vec4<f32>(weight(W_DIR2_W + lane * 96u + k)), s);
        }
        let logits = vec4<f32>(vec4<NetFloat>(s));
        let dir = vec4<NetFloat>(tanh(logits));
        for (var v = 0u; v < 4u; v++) {
            if (valid[v]) {
                dirOut[(vertex + v) * 3u + lane] = f32(dir[v]);
            }
        }
    }
}
`,V=`
${O}
${re}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read_write> scalars: SimScalars;
@group(0) @binding(2) var<storage, read> weights: array<NetFloat>;
@group(0) @binding(3) var<storage, read> poolPartial: array<f32>;

@group(0) @binding(4) var<storage, read> topo: array<u32>;
@group(0) @binding(5) var<storage, read_write> state: array<vec2f>;
fn logOnePlus(x: f32) -> f32 {
    let y = 1.0 + x;
    if (y == 1.0) { return x; }
    return log(y) * (x / (y - 1.0));
}
var<workgroup> shPool: array<f32, 96>;
var<workgroup> shH1: array<f32, 96>;

@compute @workgroup_size(96)
fn nn_scale_head(@builtin(local_invocation_id) lid: vec3<u32>, @builtin(workgroup_id) gid: vec3u) {
    let c = lid.x; // 0..95
    var sum = 0.0;
    for (var g: u32 = 0u; g < u.numPoolGroups; g = g + 1u) {
        sum += poolPartial[(gid.x * u.numPoolGroups + g) * 96u + c];
    }
    shPool[c] = f32(NetFloat(sum / f32(topo[topo[2] + gid.x + 1u] - topo[topo[2] + gid.x])));
    workgroupBarrier();

    var h = f32(weights[W_SCL0_B + c]);
    let wBase = W_SCL0_W + c * 96u;
    for (var k: u32 = 0u; k < 96u; k = k + 1u) {
        h = fma(shPool[k], f32(weights[wBase + k]), h);
    }
    shH1[c] = f32(NetFloat(silu(f32(NetFloat(h)))));
    workgroupBarrier();

    if (c == 0u) {
        var raw = f32(weights[W_SCL2_B]);
        for (var k = 0u; k < 96u; k++) { raw = fma(shH1[k], f32(weights[W_SCL2_W + k]), raw); }
        let ctrl = f32(NetFloat(raw));
        let nextScale = state[gid.x].y + sign(ctrl) * logOnePlus(logOnePlus(abs(ctrl)));
        state[gid.x].y = nextScale;
        if (gid.x == 0u) {
            scalars.newLogScaleX = nextScale;
            scalars.newLogScaleY = nextScale;
            scalars.newLogScaleZ = nextScale;
        }
    }
}
`,H=`
${O}

// Combines update proposal + DAT initialization (zeroes refreshFlag, sets fractions=1, displacement = exp(newLogScale)*dir)
@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read_write> scalars: SimScalars;
@group(0) @binding(2) var<storage, read> dirIn: array<f32>;
@group(0) @binding(3) var<storage, read_write> displacement: array<f32>;
@group(0) @binding(4) var<storage, read_write> fractions: array<atomic<u32>>;

@group(0) @binding(5) var<storage, read> node: array<f32>;
@group(0) @binding(6) var<storage, read> topo: array<u32>;
@group(0) @binding(7) var<storage, read> state: array<vec2f>;
@compute @workgroup_size(64)
fn nn_propose_dat_init(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i == 0u) {
        atomicStore(&scalars.refreshFlag, 0u);
    }
    if (i >= u.vertexCount) {
        return;
    }
    let scale = exp(state[topo[topo[1] + i]].y);
    let o = i * 3u;
    let d = vec3f(dirIn[o], dirIn[o+1u], dirIn[o+2u]);
    let frame = i * 31u;
    for (var k = 0u; k < 3u; k++) {
        displacement[o+k] = scale * dot(d, vec3f(node[frame+k], node[frame+3u+k], node[frame+6u+k]));
    }
    atomicStore(&fractions[i], bitcast<u32>(1.0f));
}
`,oe=e=>`
${O}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read_write> scalars: SimScalars;
@group(0) @binding(2) var<storage, read_write> pos: array<f32>;
@group(0) @binding(3) var<storage, read_write> vel: array<f32>;
@group(0) @binding(4) var<storage, read_write> inertial: array<f32>;
@group(0) @binding(5) var<storage, read_write> candidate: array<f32>;
@group(0) @binding(6) var<storage, read_write> bodyContact: array<f32>; // [N * 6]: point.xyz, normal.xyz
@group(0) @binding(7) var<storage, read_write> rawVel: array<f32>; // scratch copy for race-free neighbor velocity damping

fn readPos(idx: u32) -> vec3<f32> {
    let o = idx * 3u;
    return vec3<f32>(pos[o], pos[o + 1u], pos[o + 2u]);
}

fn readVel(idx: u32) -> vec3<f32> {
    let o = idx * 3u;
    return vec3<f32>(vel[o], vel[o + 1u], vel[o + 2u]);
}

fn readCand(idx: u32) -> vec3<f32> {
    let o = idx * 3u;
    return vec3<f32>(candidate[o], candidate[o + 1u], candidate[o + 2u]);
}

// Exact signed closest point & outward normal on an axis-aligned box.
fn queryBox(p: vec3<f32>, c: vec3<f32>, b: vec3<f32>) -> array<vec3<f32>, 2> {
    let lp = p - c;
    let q = clamp(lp, -b, b);
    let diff = lp - q;
    let d2 = dot(diff, diff);
    if (d2 > 1.0e-18) {
        return array<vec3<f32>, 2>(c + q, diff * inverseSqrt(d2));
    }
    let dxPos = b.x - lp.x;
    let dxNeg = lp.x + b.x;
    let dyPos = b.y - lp.y;
    let dyNeg = lp.y + b.y;
    let dzPos = b.z - lp.z;
    let dzNeg = lp.z + b.z;

    var best = dyPos;
    var closest = vec3<f32>(p.x, c.y + b.y, p.z);
    var normal = vec3<f32>(0.0, 1.0, 0.0);

    if (dyNeg < best) { best = dyNeg; closest = vec3<f32>(p.x, c.y - b.y, p.z); normal = vec3<f32>(0.0, -1.0, 0.0); }
    if (dxPos < best) { best = dxPos; closest = vec3<f32>(c.x + b.x, p.y, p.z); normal = vec3<f32>(1.0, 0.0, 0.0); }
    if (dxNeg < best) { best = dxNeg; closest = vec3<f32>(c.x - b.x, p.y, p.z); normal = vec3<f32>(-1.0, 0.0, 0.0); }
    if (dzPos < best) { best = dzPos; closest = vec3<f32>(p.x, p.y, c.z + b.z); normal = vec3<f32>(0.0, 0.0, 1.0); }
    if (dzNeg < best) { closest = vec3<f32>(p.x, p.y, c.z - b.z); normal = vec3<f32>(0.0, 0.0, -1.0); }
    return array<vec3<f32>, 2>(closest, normal);
}

fn queryGroundBox(p: vec3<f32>) -> array<vec3<f32>, 2> {
    return queryBox(
        p,
        vec3<f32>(0.0, -u.groundHalfY, 0.0),
        vec3<f32>(u.groundHalfX, u.groundHalfY, u.groundHalfZ),
    );
}

${e===`cloth`?`
// Exact analytic closest point on sphere (center = (0, R, 0)) vs ground box.
fn closestBody(p: vec3<f32>) -> array<vec3<f32>, 2> {
    let ground = queryGroundBox(p);
    let groundSd = dot(p - ground[0], ground[1]);
    let center = vec3<f32>(0.0, u.sphereRadius, 0.0);
    let d = p - center;
    let d2 = dot(d, d);
    let dist = sqrt(d2);
    let sphereSd = dist - u.sphereRadius;
    if (sphereSd < groundSd) {
        let n = select(vec3<f32>(0.0, 1.0, 0.0), d / dist, d2 > 1.0e-18);
        return array<vec3<f32>, 2>(center + n * u.sphereRadius, n);
    }
    return ground;
}
`:e===`manipulation`?`
// Exact analytic tabletop box centered at (0, ${C}, 0) vs ground box.
fn closestBody(p: vec3<f32>) -> array<vec3<f32>, 2> {
    let ground = queryGroundBox(p);
    let table = queryBox(
        p,
        vec3<f32>(0.0, ${C}, 0.0),
        vec3<f32>(${S}, ${C}, ${w}),
    );
    let gSd = dot(p - ground[0], ground[1]);
    let tSd = dot(p - table[0], table[1]);
    if (tSd < gSd) {
        return table;
    }
    return ground;
}
`:``}

@compute @workgroup_size(64)
fn prepare_step(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i == 0u) {
        atomicStore(&scalars.invertedTets, 0u);
        atomicStore(&scalars.lowestYU32, floatToOrderedU32(1.0e9));
        atomicStore(&scalars.maxSpeedSqU32, 0u);
        atomicStore(&scalars.vtOverflow, 0u);
        atomicStore(&scalars.eeOverflow, 0u);
        atomicStore(&scalars.contribOverflow, 0u);
        atomicStore(&scalars.detectCount, 0u);
        atomicStore(&scalars.refreshFlag, 1u); // Trigger initial detect(positions)
        scalars.predictorActive = 1u;
        if (u.tetCount > 0u && u.grabVertex < u.vertexCount) {
            let start = readPos(u.grabVertex);
            scalars.grabStartX = start.x;
            scalars.grabStartY = start.y;
            scalars.grabStartZ = start.z;
        }
    }
    if (i >= u.vertexCount) {
        return;
    }
    let x = readPos(i);
    let v = readVel(i);
    let bo = i * 6u;
    // The ball rests on the half-space y <= 0. Keep the normal up at any depth.
    let bc = ${e===`ball`?`array<vec3<f32>, 2>(vec3f(x.x, 0.0, x.z), vec3f(0.0, 1.0, 0.0))`:`closestBody(x)`};
    bodyContact[bo] = bc[0].x;
    bodyContact[bo + 1u] = bc[0].y;
    bodyContact[bo + 2u] = bc[0].z;
    bodyContact[bo + 3u] = bc[1].x;
    bodyContact[bo + 4u] = bc[1].y;
    bodyContact[bo + 5u] = bc[1].z;

    let inert = x + u.dt * v;
    let o = i * 3u;
    inertial[o] = inert.x;
    inertial[o + 1u] = inert.y;
    inertial[o + 2u] = inert.z;
}

@compute @workgroup_size(64)
fn finish_step(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i >= u.vertexCount) {
        return;
    }
    let oldX = readPos(i);
    var newX = readCand(i);
    var newV = (newX - oldX) / u.dt;
    if (u.tetCount > 0u && u.grabStiffness > 0.0 && u.grabVertex < u.vertexCount) {
        // Close only the part of the drag the local solve could not follow.
        // A shared translation preserves all tet volumes and self-contact gaps.
        // Leave this position correction out of the release velocity.
        let start = vec3f(scalars.grabStartX, scalars.grabStartY, scalars.grabStartZ);
        let delta = vec3f(u.grabTargetX, u.grabTargetY, u.grabTargetZ) - start;
        let free = vec3f(delta.x, max(0.0, delta.y), delta.z);
        let distance = length(free);
        let direction = free / max(distance, 1e-8);
        let travel = dot(readCand(u.grabVertex) - start, direction);
        let requested = min(2.1, 16.8 * distance) * u.dt;
        newX += direction * clamp(requested - travel, 0.0, requested);
    }
    let prevV = readVel(i);

    // Mild high-frequency reversal damping (> 90 deg velocity flip in a single 3.3 ms step)
    if (u.relDamping > 0.0) {
        let newSq = dot(newV, newV);
        let prevSq = dot(prevV, prevV);
        if (newSq > 1.0e-12 && prevSq > 1.0e-12) {
            let cosAngle = dot(newV, prevV) * inverseSqrt(newSq * prevSq);
            let rev = max(0.0, -cosAngle);
            newV *= 1.0 - min(0.45, u.relDamping * 2.5) * rev;
        }
    }

    let o = i * 3u;
    vel[o] = newV.x;
    vel[o + 1u] = newV.y;
    vel[o + 2u] = newV.z;
    if (u.relDamping > 0.0 || u.sleepSpeed > 0.0) {
        rawVel[o] = newV.x;
        rawVel[o + 1u] = newV.y;
        rawVel[o + 2u] = newV.z;
    }
    pos[o] = newX.x;
    pos[o + 1u] = newX.y;
    pos[o + 2u] = newX.z;
}
`,se=`
${O}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read> rawVel: array<f32>;
@group(0) @binding(2) var<storage, read> graphRowPtr: array<u32>;
@group(0) @binding(3) var<storage, read> graphSrc: array<u32>;
@group(0) @binding(4) var<storage, read_write> vel: array<f32>;

@compute @workgroup_size(64)
fn damp_velocity(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i >= u.vertexCount) {
        return;
    }
    let o = i * 3u;
    var v = vec3<f32>(rawVel[o], rawVel[o + 1u], rawVel[o + 2u]);

    // 1. 1-ring relative velocity damping (preserves freefall & rigid translation,
    //    suppresses high-frequency elastic tentacle and cloth oscillation).
    if (u.relDamping > 0.0) {
        let begin = graphRowPtr[i];
        let end = graphRowPtr[i + 1u];
        var avg = vec3<f32>(0.0);
        for (var e = begin; e < end; e = e + 1u) {
            let nb = graphSrc[e] * 3u;
            avg += vec3<f32>(rawVel[nb], rawVel[nb + 1u], rawVel[nb + 2u]);
        }
        avg /= f32(max(end - begin, 1u));
        v = mix(v, avg, u.relDamping);
    }

    // 2. Quadratic-onset micro-settling damping:
    //    Zero slope at v = sleepSpeed (~5-7 cm/s) so visible bouncing decays smoothly
    //    without a sudden freeze, while strongly suppressing sub-2.5 cm/s resting jitter.
    if (u.sleepSpeed > 0.0) {
        let speed = length(v);
        let remain = 1.0 - smoothstep(0.0, u.sleepSpeed, speed);
        let w = remain * remain;
        v *= mix(1.0, u.sleepFactor, w);
    }

    vel[o] = v.x;
    vel[o + 1u] = v.y;
    vel[o + 2u] = v.z;
}
`,ce=`
${O}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read> x: array<f32>;
@group(0) @binding(2) var<storage, read> tets: array<u32>;
@group(0) @binding(3) var<storage, read> dmInv: array<f32>;
@group(0) @binding(4) var<storage, read> tetVol: array<f32>;
@group(0) @binding(5) var<storage, read_write> cornerGrad: array<f32>; // [T * 12]
@group(0) @binding(6) var<storage, read_write> scalars: SimScalars;

fn readV3(idx: u32) -> vec3<f32> {
    let o = idx * 3u;
    return vec3<f32>(x[o], x[o + 1u], x[o + 2u]);
}

// Stable Neo-Hookean elasticity matching leco/_src/solver/tet_elasticity.py
@compute @workgroup_size(64)
fn tet_elasticity(@builtin(global_invocation_id) gid: vec3<u32>) {
    let t = gid.x;
    if (t == 0u) {
        atomicStore(&scalars.contribCount, 0u);
    }
    if (t >= u.tetCount) {
        return;
    }
    let to = t * 4u;
    let i = tets[to];
    let j = tets[to + 1u];
    let k = tets[to + 2u];
    let l = tets[to + 3u];

    let xi = readV3(i);
    let ds = mat3x3<f32>(readV3(j) - xi, readV3(k) - xi, readV3(l) - xi);

    let mo = t * 9u;
    let dm = mat3x3<f32>(
        vec3<f32>(dmInv[mo], dmInv[mo + 1u], dmInv[mo + 2u]),
        vec3<f32>(dmInv[mo + 3u], dmInv[mo + 4u], dmInv[mo + 5u]),
        vec3<f32>(dmInv[mo + 6u], dmInv[mo + 7u], dmInv[mo + 8u]),
    );

    let f = ds * dm;
    let f0 = f[0];
    let f1 = f[1];
    let f2 = f[2];

    let c0 = cross(f1, f2);
    let c1 = cross(f2, f0);
    let c2 = cross(f0, f1);

    let detF = dot(f0, c0);
    let stretch = detF - u.alpha;
    let pressure = u.lam * stretch;

    let stress = mat3x3<f32>(
        u.mu * f0 + pressure * c0,
        u.mu * f1 + pressure * c1,
        u.mu * f2 + pressure * c2,
    );

    let vol = tetVol[t];
    let h = vol * (stress * transpose(dm));
    let gj = h[0];
    let gk = h[1];
    let gl = h[2];
    let gi = -gj - gk - gl;

    let co = t * 12u;
    cornerGrad[co] = gi.x;
    cornerGrad[co + 1u] = gi.y;
    cornerGrad[co + 2u] = gi.z;
    cornerGrad[co + 3u] = gj.x;
    cornerGrad[co + 4u] = gj.y;
    cornerGrad[co + 5u] = gj.z;
    cornerGrad[co + 6u] = gk.x;
    cornerGrad[co + 7u] = gk.y;
    cornerGrad[co + 8u] = gk.z;
    cornerGrad[co + 9u] = gl.x;
    cornerGrad[co + 10u] = gl.y;
    cornerGrad[co + 11u] = gl.z;
}
`,U=e=>`
${O}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read> x: array<f32>;
@group(0) @binding(2) var<storage, read_write> scalars: SimScalars;
@group(0) @binding(3) var<storage, read> velocity: array<f32>;
${e?`
@group(0) @binding(4) var<storage, read> tets: array<u32>;
@group(0) @binding(5) var<storage, read> dmInv: array<f32>;

fn readV3(idx: u32) -> vec3<f32> {
    let o = idx * 3u;
    return vec3<f32>(x[o], x[o + 1u], x[o + 2u]);
}
`:``}

@compute @workgroup_size(64)
fn measure_step(@builtin(global_invocation_id) gid: vec3<u32>) {
    if (gid.x < u.vertexCount) {
        let o = gid.x * 3u;
        let v = vec3<f32>(velocity[o], velocity[o + 1u], velocity[o + 2u]);
        atomicMin(&scalars.lowestYU32, floatToOrderedU32(x[o + 1u]));
        atomicMax(&scalars.maxSpeedSqU32, bitcast<u32>(dot(v, v)));
    }
${e?`
    let t = gid.x;
    if (t >= u.tetCount) {
        return;
    }
    let to = t * 4u;
    let xi = readV3(tets[to]);
    let ds = mat3x3<f32>(readV3(tets[to + 1u]) - xi, readV3(tets[to + 2u]) - xi, readV3(tets[to + 3u]) - xi);
    let mo = t * 9u;
    let dm = mat3x3<f32>(
        vec3<f32>(dmInv[mo], dmInv[mo + 1u], dmInv[mo + 2u]),
        vec3<f32>(dmInv[mo + 3u], dmInv[mo + 4u], dmInv[mo + 5u]),
        vec3<f32>(dmInv[mo + 6u], dmInv[mo + 7u], dmInv[mo + 8u]),
    );
    let f = ds * dm;
    let detF = dot(f[0], cross(f[1], f[2]));
    if (detF <= 0.0) {
        atomicAdd(&scalars.invertedTets, 1u);
    }
`:``}
}
`,W=`
struct ContactContribution {
    gradient: vec3<f32>,
    next: u32, // one-based record index, zero ends the list
};
`,le=`
${O}
${k}
${W}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read_write> scalars: SimScalars;
@group(0) @binding(2) var<storage, read> x: array<f32>;
@group(0) @binding(3) var<storage, read> currentPos: array<f32>;
@group(0) @binding(4) var<storage, read> prims: array<u32>; // facesGlobal [F*3] for VT, edgesGlobal [E*2] for EE
@group(0) @binding(5) var<storage, read> pairFirst: array<u32>;
@group(0) @binding(6) var<storage, read> pairSecond: array<u32>;
@group(0) @binding(7) var<storage, read_write> contactHeads: array<atomic<u32>>;
@group(0) @binding(8) var<storage, read_write> contributions: array<ContactContribution>;

fn readX(idx: u32) -> vec3<f32> {
    let o = idx * 3u;
    return vec3<f32>(x[o], x[o + 1u], x[o + 2u]);
}

fn readCur(idx: u32) -> vec3<f32> {
    let o = idx * 3u;
    return vec3<f32>(currentPos[o], currentPos[o + 1u], currentPos[o + 2u]);
}

// Allocate contribution records dynamically only for active contacts (dist < clothRadius).
fn recordContact(vertex: u32, gradient: vec3<f32>) {
    let valid = select(vec3<f32>(0.0), gradient, abs(gradient) < vec3<f32>(1.0e20));
    if (any(valid != vec3<f32>(0.0))) {
        let slot = atomicAdd(&scalars.contribCount, 1u);
        if (slot < u.maxContribs) {
            let next = atomicExchange(&contactHeads[vertex], slot + 1u);
            contributions[slot] = ContactContribution(valid, next);
        } else {
            atomicStore(&scalars.contribOverflow, 1u);
        }
    }
}

// Vertex-Triangle self-contact + friction matching leco/_src/solver/kernels.py cloth_energy (VT branch)
@compute @workgroup_size(128)
fn cloth_energy_vt(@builtin(global_invocation_id) gid: vec3<u32>, @builtin(num_workgroups) nwg: vec3<u32>) {
    let count = min(atomicLoad(&scalars.vtCount), u.maxVtPairs);
    let stride = nwg.x * 128u;
    var pair = gid.x;
    let radius = u.clothRadius;
    while (pair < count) {
        let v0 = pairFirst[pair];
        let face = pairSecond[pair];
        let fo = face * 3u;
        let v1 = prims[fo];
        let v2 = prims[fo + 1u];
        let v3 = prims[fo + 2u];

        let pt = readX(v0);
        let a = readX(v1);
        let b = readX(v2);
        let c = readX(v3);

        let lower = min(a, min(b, c));
        let upper = max(a, max(b, c));
        let mag = max(1.0, max(maxComp(abs(pt)), max(maxComp(abs(lower)), maxComp(abs(upper)))));
        let cutoff = radius + 40.0 * max(1.0e-6, 4.76837158203125e-7 * mag);
        let gap = max(max(lower - pt, pt - upper), vec3<f32>(0.0));
        if (dot(gap, gap) <= cutoff * cutoff) {
            let ab = b - a;
            let ac = c - a;
            let axis = cross(ab, ac);
            let axisSq = dot(axis, axis);
            let edgeSq = max(dot(ab, ab), max(dot(ac, ac), dot(c - b, c - b)));
            let ptAxis = dot(pt - a, axis);
            let bAxis = dot(ab, axis);
            let cAxis = dot(ac, axis);
            let loAxis = min(0.0, min(bAxis, cAxis));
            let hiAxis = max(0.0, max(bAxis, cAxis));
            let sepAxis = max(0.0, max(loAxis - ptAxis, ptAxis - hiAxis));
            if (!(axisSq > 1.0e-6 * edgeSq * edgeSq && sepAxis * sepAxis > cutoff * cutoff * axisSq)) {
                let tc = triangleClosestPoint(a, b, c, pt);
                let separation = pt - tc.closest;
                let dist = length(separation);
                if (dist < radius && dist > 0.0) {
                    let load = contactLoadCubic(dist, radius, u.clothStiffness);
                    let normal = separation / dist;
                    let w = vec4<f32>(1.0, -tc.bary.x, -tc.bary.y, -tc.bary.z);
                    let rel = w.x * (pt - readCur(v0))
                            + w.y * (a - readCur(v1))
                            + w.z * (b - readCur(v2))
                            + w.w * (c - readCur(v3));
                    let slipGrad = frictionGradient(rel, normal, u.friction * load, u.frictionEps);
                    let fBase = -load * normal + slipGrad;
                    recordContact(v0, w.x * fBase);
                    recordContact(v1, w.y * fBase);
                    recordContact(v2, w.z * fBase);
                    recordContact(v3, w.w * fBase);
                }
            }
        }
        pair = pair + stride;
    }
}

// Edge-Edge self-contact + friction matching leco/_src/solver/kernels.py cloth_energy (EE branch)
// Note: directed EE pairs scatter only onto source edge endpoints (v0, v1).
@compute @workgroup_size(128)
fn cloth_energy_ee(@builtin(global_invocation_id) gid: vec3<u32>, @builtin(num_workgroups) nwg: vec3<u32>) {
    let count = min(atomicLoad(&scalars.eeCount), u.maxEePairs);
    let stride = nwg.x * 128u;
    var pair = gid.x;
    let radius = u.clothRadius;
    while (pair < count) {
        let e0 = pairFirst[pair];
        let e1 = pairSecond[pair];
        let v0 = prims[e0 * 2u];
        let v1 = prims[e0 * 2u + 1u];
        let v2 = prims[e1 * 2u];
        let v3 = prims[e1 * 2u + 1u];

        let a = readX(v0);
        let b = readX(v1);
        let c = readX(v2);
        let d = readX(v3);

        let lo1 = min(a, b);
        let hi1 = max(a, b);
        let lo2 = min(c, d);
        let hi2 = max(c, d);
        let mag = max(1.0, max(max(maxComp(abs(lo1)), maxComp(abs(hi1))), max(maxComp(abs(lo2)), maxComp(abs(hi2)))));
        let cutoff = radius + 40.0 * max(1.0e-6, 4.76837158203125e-7 * mag);
        let gap = max(max(lo1 - hi2, lo2 - hi1), vec3<f32>(0.0));
        if (dot(gap, gap) <= cutoff * cutoff) {
            let ab = b - a;
            let cd = d - c;
            let axis = cross(ab, cd);
            let axisSq = dot(axis, axis);
            let bAxis = dot(ab, axis);
            let cAxis = dot(c - a, axis);
            let dAxis = dot(d - a, axis);
            let sepAxis = max(0.0, max(min(0.0, bAxis) - max(cAxis, dAxis), min(cAxis, dAxis) - max(0.0, bAxis)));
            if (!(axisSq > 1.0e-8 * dot(ab, ab) * dot(cd, cd) && sepAxis * sepAxis > cutoff * cutoff * axisSq)) {
                let ee = closestPointEdgeEdge(a, b, c, d, u.edgeParallelEps);
                let s = ee.x;
                let t = ee.y;
                let distSq = ee.z;
                if (distSq < radius * radius && distSq > 0.0) {
                    let separation = (a + s * ab) - (c + t * cd);
                    let dist = sqrt(distSq);
                    let load = contactLoadCubic(dist, radius, u.clothStiffness);
                    let normal = separation / dist;
                    let w = vec4<f32>(1.0 - s, s, t - 1.0, -t);
                    let rel = w.x * (a - readCur(v0))
                            + w.y * (b - readCur(v1))
                            + w.z * (c - readCur(v2))
                            + w.w * (d - readCur(v3));
                    let slipGrad = frictionGradient(rel, normal, u.friction * load, u.frictionEps);
                    let fBase = -load * normal + slipGrad;
                    // Directed EE record differentiates only its source edge (corner < 2)
                    recordContact(v0, w.x * fBase);
                    recordContact(v1, w.y * fBase);
                }
            }
        }
        pair = pair + stride;
    }
}
`,ue=`
${O}
${W}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read> cornerGrad: array<f32>;
@group(0) @binding(2) var<storage, read> vTetRowPtr: array<u32>;
@group(0) @binding(3) var<storage, read> vTetCorner: array<u32>;
@group(0) @binding(4) var<storage, read_write> contactHeads: array<atomic<u32>>;
@group(0) @binding(5) var<storage, read_write> grad: array<f32>;
@group(0) @binding(6) var<storage, read> contributions: array<ContactContribution>;

@compute @workgroup_size(64)
fn tet_and_cloth_gather(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if (i >= u.vertexCount) {
        return;
    }
    var g = vec3<f32>(0.0);
    let begin = vTetRowPtr[i];
    let end = vTetRowPtr[i + 1u];
    for (var idx = begin; idx < end; idx = idx + 1u) {
        let tc = vTetCorner[idx];
        let o = tc * 3u;
        g += vec3<f32>(cornerGrad[o], cornerGrad[o + 1u], cornerGrad[o + 2u]);
    }
    // Both contact dispatches have finished. Detach the list for the next iteration.
    var contactGradient = vec3<f32>(0.0);
    var link = atomicExchange(&contactHeads[i], 0u);
    while (link != 0u) {
        let contribution = contributions[link - 1u];
        contactGradient += contribution.gradient;
        link = contribution.next;
    }
    g += contactGradient;
    let vo = i * 3u;
    grad[vo] = g.x;
    grad[vo + 1u] = g.y;
    grad[vo + 2u] = g.z;
}
`,de=`
${O}
${k}

@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read> x: array<f32>;
@group(0) @binding(2) var<storage, read> inertial: array<f32>;
@group(0) @binding(3) var<storage, read> currentPos: array<f32>;
@group(0) @binding(4) var<storage, read> restPos: array<f32>;
@group(0) @binding(5) var<storage, read> mass: array<f32>;
@group(0) @binding(6) var<storage, read> bodyContact: array<f32>;
@group(0) @binding(7) var<storage, read_write> grad: array<f32>;

@group(0) @binding(8) var<storage, read_write> rmsPartial: array<vec2<f32>>;
var<workgroup> rmsScratch: array<f32, 64>;

fn addVertexEnergy(i: u32) -> vec3<f32> {
    let o = i * 3u;
    let xi = vec3<f32>(x[o], x[o + 1u], x[o + 2u]);
    let inrt = vec3<f32>(inertial[o], inertial[o + 1u], inertial[o + 2u]);
    let cur = vec3<f32>(currentPos[o], currentPos[o + 1u], currentPos[o + 2u]);
    let m = mass[i];

    // Inertia + Variational IP mass damping + Gravity (axis = 1)
    var g = (m * u.invDt2) * (xi - inrt);
    if (u.massDamping > 0.0) {
        g += (m * u.massDamping / u.dt) * (xi - cur);
    }
    g.y += u.gravity * m;

    // Coulomb friction acts on motion relative to the closest body surface.
    let bo = i * 6u;
    let bPt = vec3<f32>(bodyContact[bo], bodyContact[bo + 1u], bodyContact[bo + 2u]);
    let bN = vec3<f32>(bodyContact[bo + 3u], bodyContact[bo + 4u], bodyContact[bo + 5u]);
    let gap = dot(xi - bPt, bN);
    let load = contactLoadCubic(gap, u.bodyRadius, u.bodyStiffness);
    if (load > 0.0) {
        g -= load * bN;
        var rel = xi - cur;
        let onSphere = u.sphereRadius > 0.0 && bPt.y > 1e-6;
        if (onSphere && u.sphereTurn != 0.0) {
            // Subtract the displacement of the contacting material point on the sphere.
            let s = sin(u.sphereTurn);
            let c = 1.0 - cos(u.sphereTurn);
            rel -= vec3<f32>(c * bPt.x + s * bPt.z, 0.0, c * bPt.z - s * bPt.x);
        }
        g += frictionGradient(rel, bN, u.bodyFriction * load, u.frictionEps);
    }

    // Optional interactive spring pull force (external_forces): inactive when grabStiffness == 0
    if (u.grabStiffness > 0.0 && u.grabVertex < u.vertexCount) {
        let go = u.grabVertex * 3u;
        let gRest = vec3<f32>(restPos[go], restPos[go + 1u], restPos[go + 2u]);
        let iRest = vec3<f32>(restPos[o], restPos[o + 1u], restPos[o + 2u]);
        let rDiff = iRest - gRest;
        let r2 = dot(rDiff, rDiff);
        let sigma2 = u.grabRadius * u.grabRadius;
        let goal = vec3f(u.grabTargetX, u.grabTargetY, u.grabTargetZ);
        if (u.tetCount > 0u) {
            // Drive the picked point with a damped spring. Use the same translation
            // for its neighbors so a rotated ball never snaps to its rest pose.
            let anchor = vec3f(currentPos[go], currentPos[go + 1u], currentPos[go + 2u]);
            let delta = goal - anchor;
            // Limit local stretch on the soft ball, while the whole ball can
            // still follow the pointer. The mesh density is 1000 kg/m³.
            let shearSpeed = sqrt(u.mu / 1000.0);
            let speedLimit = min(2.5, (2.0 / 3.0) * shearSpeed);
            var desired = delta * (speedLimit / max(length(delta), 0.1));
            // Ease into contact instead of driving the lower layers through the floor.
            desired.y = max(desired.y, -max(cur.y - u.bodyRadius, 0.0) * 5.0);
            let weight = 0.35 + 1.65 * exp(-0.5 * r2 / (4.0 * sigma2));
            let velocity = (xi - cur) / u.dt;
            g -= m * (vec3f(0.0, u.gravity, 0.0) + u.grabStiffness * weight * (desired - velocity));
        } else {
            // Each cloth sheet occupies a contiguous, equal-sized range.
            let sheetSize = max(1u, u.vertexCount / 3u);
            let sameSheet = u.sphereRadius == 0.0 || i / sheetSize == u.grabVertex / sheetSize;
            if (sameSheet && r2 < 9.0 * sigma2) {
                let w = exp(-0.5 * r2 / sigma2);
                g -= (u.grabStiffness * w) * (goal - xi);
            }
        }
    }

    let total = vec3<f32>(grad[o], grad[o + 1u], grad[o + 2u]) + g;
    grad[o] = total.x;
    grad[o + 1u] = total.y;
    grad[o + 2u] = total.z;
    return total;
}

// Reuse the gradient in registers. Scaling by the local peak before squaring
// keeps the partial norm finite for both small and large forces.
@compute @workgroup_size(64)
fn vertex_energy_add(@builtin(global_invocation_id) gid: vec3<u32>,
                     @builtin(local_invocation_index) lane: u32,
                     @builtin(workgroup_id) group: vec3<u32>) {
    var g = vec3<f32>(0.0);
    if (gid.x < u.vertexCount) { g = addVertexEnergy(gid.x); }
    rmsScratch[lane] = max(abs(g.x), max(abs(g.y), abs(g.z)));
    workgroupBarrier();
    for (var k = 32u; k > 0u; k /= 2u) {
        if (lane < k) { rmsScratch[lane] = max(rmsScratch[lane], rmsScratch[lane + k]); }
        workgroupBarrier();
    }
    let peak = workgroupUniformLoad(&rmsScratch[0]);
    let scaled = g / max(peak, 1.17549435e-38);
    rmsScratch[lane] = dot(scaled, scaled);
    workgroupBarrier();
    for (var k = 32u; k > 0u; k /= 2u) {
        if (lane < k) { rmsScratch[lane] += rmsScratch[lane + k]; }
        workgroupBarrier();
    }
    if (lane == 0u) { rmsPartial[group.x] = vec2<f32>(peak, rmsScratch[0]); }
}
`,G=`
struct NormParams {
    surfFaceCount: u32,
    surfVertexCount: u32,
    _pad0: u32,
    _pad1: u32,
};

@group(0) @binding(0) var<uniform> p: NormParams;
@group(0) @binding(1) var<storage, read> pos: array<f32>;           // [N * 3]
@group(0) @binding(2) var<storage, read> surfaceIds: array<u32>;    // [N_surf]
@group(0) @binding(3) var<storage, read> facesLocal: array<u32>;    // [F * 3]
@group(0) @binding(4) var<storage, read> vFaceRowPtr: array<u32>;   // [N_surf + 1]
@group(0) @binding(5) var<storage, read> vFaceIds: array<u32>;      // [F * 3]
@group(0) @binding(6) var<storage, read_write> faceNormals: array<f32>; // [F * 3]
@group(0) @binding(7) var<storage, read_write> renderVerts: array<f32>; // [N_surf * 6]: pos.xyz, normal.xyz

fn readP(gIdx: u32) -> vec3<f32> {
    let o = gIdx * 3u;
    return vec3<f32>(pos[o], pos[o + 1u], pos[o + 2u]);
}

@compute @workgroup_size(64)
fn compute_face_normals(@builtin(global_invocation_id) gid: vec3<u32>) {
    let f = gid.x;
    if (f >= p.surfFaceCount) {
        return;
    }
    let fo = f * 3u;
    let ga = surfaceIds[facesLocal[fo]];
    let gb = surfaceIds[facesLocal[fo + 1u]];
    let gc = surfaceIds[facesLocal[fo + 2u]];
    let a = readP(ga);
    let b = readP(gb);
    let c = readP(gc);
    let n = cross(b - a, c - a);
    faceNormals[fo] = n.x;
    faceNormals[fo + 1u] = n.y;
    faceNormals[fo + 2u] = n.z;
}

@compute @workgroup_size(64)
fn gather_vertex_normals(@builtin(global_invocation_id) gid: vec3<u32>) {
    let sv = gid.x;
    if (sv >= p.surfVertexCount) {
        return;
    }
    let gv = surfaceIds[sv];
    let pt = readP(gv);
    let begin = vFaceRowPtr[sv];
    let end = vFaceRowPtr[sv + 1u];
    var n = vec3<f32>(0.0);
    for (var k = begin; k < end; k = k + 1u) {
        let f = vFaceIds[k];
        let fo = f * 3u;
        n += vec3<f32>(faceNormals[fo], faceNormals[fo + 1u], faceNormals[fo + 2u]);
    }
    let len = length(n);
    if (len > 1.0e-12) {
        n = n / len;
    } else {
        n = vec3<f32>(0.0, 1.0, 0.0);
    }
    let vo = sv * 6u;
    renderVerts[vo] = pt.x;
    renderVerts[vo + 1u] = pt.y;
    renderVerts[vo + 2u] = pt.z;
    renderVerts[vo + 3u] = n.x;
    renderVerts[vo + 4u] = n.y;
    renderVerts[vo + 5u] = n.z;
}
`,K=`
struct RenderUniforms {
    viewProj: mat4x4<f32>,
    lightViewProj: mat4x4<f32>,
    cameraPos: vec4<f32>,
    lightDir: vec4<f32>,       // normalized direction toward light
    bgColor: vec4<f32>,        // linear RGB
    groundColor: vec4<f32>,    // linear RGB
    gridColor: vec4<f32>,      // linear RGB + alpha
    ballColor: vec4<f32>,      // linear RGB
    grabAnchor: vec4<f32>,     // xyz = grabbed vertex world pos, w = active (0 or 1)
    grabTarget: vec4<f32>,     // xyz = target world pos, w = themeDark (0 or 1)
    cloth: vec4<f32>,          // x: >0 grid width (cloth), <0 manipulation, 0 ball; y,z: sphere cos/sin; w: ground half-width
};

@group(0) @binding(0) var<uniform> r: RenderUniforms;
@group(0) @binding(1) var shadowMap: texture_depth_2d;
@group(0) @binding(2) var shadowSampler: sampler_comparison;

fn oriented(v: vec3<f32>, instance: u32) -> vec3<f32> {
    if (instance != 1u) { return v; }
    return vec3<f32>(r.cloth.y * v.x + r.cloth.z * v.z, v.y, r.cloth.y * v.z - r.cloth.z * v.x);
}

// --- Shadow Pass ---
@vertex
fn shadow_vs(@location(0) pos: vec3<f32>, @builtin(instance_index) instance: u32) -> @builtin(position) vec4<f32> {
    return r.lightViewProj * vec4<f32>(oriented(pos, instance), 1.0);
}

// --- PCF Shadow Helper (3x3 tent filter; explicit LOD allows early-out outside shadow frustum) ---
fn sampleShadow(worldPos: vec3<f32>, bias: f32) -> f32 {
    let lc = r.lightViewProj * vec4<f32>(worldPos, 1.0);
    let ndc = lc.xyz / lc.w;
    let uv = vec2<f32>(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
    let inBounds = uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0 && ndc.z >= 0.0 && ndc.z <= 1.0;
    if (!inBounds) {
        return 1.0;
    }
    let texel = 1.0 / 1024.0;
    let depth = clamp(ndc.z - bias, 0.0, 1.0);
    var sum = 0.0;
    for (var dy: i32 = -1; dy <= 1; dy = dy + 1) {
        for (var dx: i32 = -1; dx <= 1; dx = dx + 1) {
            let off = vec2<f32>(f32(dx), f32(dy)) * texel * 1.4;
            let cuv = clamp(uv + off, vec2<f32>(0.0), vec2<f32>(1.0));
            sum += textureSampleCompareLevel(shadowMap, shadowSampler, cuv, depth);
        }
    }
    return sum / 9.0;
}

// --- Surface Pass ---
struct BallVSOut {
    @builtin(position) clipPos: vec4<f32>,
    @location(0) worldPos: vec3<f32>,
    @location(1) worldNormal: vec3<f32>,
    @location(2) uv: vec2<f32>,
    @location(3) @interpolate(flat) material: u32,
};

@vertex
fn ball_vs(@location(0) pos: vec3<f32>, @location(1) normal: vec3<f32>, @builtin(vertex_index) id: u32, @builtin(instance_index) instance: u32) -> BallVSOut {
    var out: BallVSOut;
    out.worldPos = oriented(pos, instance);
    out.clipPos = r.viewProj * vec4<f32>(out.worldPos, 1.0);
    out.worldNormal = oriented(normal, instance);
    out.uv = vec2<f32>(0.0);
    out.material = 0u;
    if (r.cloth.x > 0.0) {
        let n = u32(r.cloth.x);
        let local = id % (n * n);
        out.uv = vec2<f32>(f32(local % n), f32(local / n)) / f32(n - 1u);
        out.material = select(1u + id / (n * n), 4u, instance == 1u);
    } else if (r.cloth.x < 0.0) {
        // Manipulation: T-shirt (5) and tabletop work surface (6)
        out.material = select(5u, 6u, instance == 2u);
    }
    return out;
}

@fragment
fn ball_fs(in: BallVSOut, @builtin(front_facing) isFront: bool) -> @location(0) vec4<f32> {
    var N = normalize(in.worldNormal);
    if (!isFront) {
        N = -N;
    }
    let V = normalize(r.cameraPos.xyz - in.worldPos);
    let L = normalize(r.lightDir.xyz);
    let H = normalize(L + V);

    let NdotL = max(dot(N, L), 0.0);
    let NdotV = max(dot(N, V), 0.0);
    let NdotH = max(dot(N, H), 0.0);

    let wrapDiff = max((dot(N, L) + 0.18) / 1.18, 0.0);

    let shadow = sampleShadow(in.worldPos + N * 0.0025, 0.0012);
    let shadowFactor = mix(0.45, 1.0, shadow);

    let hemi = 0.5 + 0.5 * N.y;
    let skyCol = select(vec3<f32>(0.96, 0.97, 1.0), vec3<f32>(0.42, 0.46, 0.54), r.grabTarget.w > 0.5);
    let gndCol = select(vec3<f32>(0.48, 0.45, 0.42), vec3<f32>(0.18, 0.17, 0.18), r.grabTarget.w > 0.5);
    let ambient = mix(gndCol, skyCol, hemi) * 0.34;

    let L2 = normalize(vec3<f32>(-1.2, 0.9, -0.8));
    let fillDiff = max(dot(N, L2), 0.0) * 0.18;

    let roughness = 0.42;
    let a = roughness * roughness;
    let a2 = a * a;
    let denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
    let D = a2 / (3.14159265 * denom * denom + 1.0e-5);
    let F0 = 0.04;
    let fresnel = F0 + (1.0 - F0) * pow(1.0 - max(dot(H, V), 0.0), 5.0);
    let spec = min(D * fresnel * 0.22, 0.65) * NdotL * shadow;

    let rim = pow(1.0 - NdotV, 3.5) * 0.12 * (0.4 + 0.6 * hemi);
    let groundAO = mix(0.76, 1.0, smoothstep(0.0, 0.06, in.worldPos.y));

    var albedo = r.ballColor.rgb;
    let edge = min(in.uv, 1.0 - in.uv);
    let hem = min(edge.x, edge.y);
    let hemWidth = max(fwidth(hem), 0.0001);
    let weaveUV = in.uv * 9.0;
    let weaveWidth = max(fwidth(weaveUV), vec2<f32>(0.0001));
    if (in.material >= 1u && in.material <= 3u) {
        let dyes = array<vec3<f32>, 3>(
            vec3<f32>(0.45, 0.082, 0.032),
            vec3<f32>(0.86, 0.53, 0.19),
            vec3<f32>(0.035, 0.30, 0.33),
        );
        albedo = dyes[in.material - 1u];
        // Woven checks follow material coordinates, making shear over the sphere visible.
        let yarn = abs(fract(weaveUV + 0.5) - 0.5);
        let check = 1.0 - smoothstep(vec2<f32>(0.004), 0.004 + weaveWidth, yarn);
        albedo = mix(albedo, vec3<f32>(0.75, 0.71, 0.58), 0.20 * max(check.x, check.y));
        let line = 1.0 - smoothstep(0.002, 0.002 + hemWidth, abs(hem - 0.028));
        albedo = mix(albedo, vec3<f32>(0.91, 0.82, 0.64), line * 0.84);
    } else if (in.material == 4u) {
        let n = normalize(in.worldNormal);
        let local = vec3<f32>(r.cloth.y * n.x - r.cloth.z * n.z, n.y, r.cloth.z * n.x + r.cloth.y * n.z);
        // A single broad meridian and a colored registration mark reveal the rotation.
        let stripe = (1.0 - smoothstep(0.035, 0.055, abs(local.x))) * smoothstep(-0.02, 0.02, local.z);
        let mark = smoothstep(0.977, 0.983, dot(local, normalize(vec3<f32>(0.45, -0.44, 0.78))));
        albedo = mix(vec3<f32>(0.47, 0.55, 0.64), vec3<f32>(0.04, 0.067, 0.11), stripe);
        albedo = mix(albedo, vec3<f32>(0.70, 0.15, 0.038), mark);
    } else if (in.material == 5u) {
        albedo = vec3<f32>(0.038, 0.27, 0.32);
    } else if (in.material == 6u) {
        albedo = vec3<f32>(0.51, 0.37, 0.23);
    }
    var color = albedo * (ambient * groundAO + vec3<f32>(1.0, 0.98, 0.95) * wrapDiff * 0.88 * shadowFactor + vec3<f32>(0.85, 0.9, 1.0) * fillDiff);
    color += vec3<f32>(1.0, 0.97, 0.94) * spec + skyCol * rim * groundAO;

    // Gentle ACES-like filmic curve + sRGB encode
    color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
    color = pow(clamp(color, vec3<f32>(0.0), vec3<f32>(1.0)), vec3<f32>(1.0 / 2.2));
    return vec4<f32>(color, 1.0);
}

// --- Studio Ground Plane Pass ---
struct GroundVSOut {
    @builtin(position) clipPos: vec4<f32>,
    @location(0) worldPos: vec3<f32>,
};

@vertex
fn ground_vs(@builtin(vertex_index) vid: u32) -> GroundVSOut {
    let corners = array<vec2<f32>, 6>(
        vec2<f32>(-1.5, -1.5),
        vec2<f32>( 1.5, -1.5),
        vec2<f32>( 1.5,  1.5),
        vec2<f32>(-1.5, -1.5),
        vec2<f32>( 1.5,  1.5),
        vec2<f32>(-1.5,  1.5),
    );
    let c = corners[vid] * select(1.0, r.cloth.w / 1.5, r.cloth.x > 0.0);
    let wp = vec3<f32>(c.x, 0.0, c.y);
    var out: GroundVSOut;
    out.clipPos = r.viewProj * vec4<f32>(wp, 1.0);
    out.worldPos = wp;
    return out;
}

@fragment
fn ground_fs(in: GroundVSOut) -> @location(0) vec4<f32> {
    let p = in.worldPos.xz;
    let dist = length(p);
    let fade = 1.0 - smoothstep(0.65, 1.48, dist);

    // Subtle metric grid every 10 cm (0.1 m) with anti-aliased derivatives
    let coord = p / 0.10;
    let grid = abs(fract(coord - 0.5) - 0.5) / max(fwidth(coord), vec2<f32>(1.0e-4));
    let line = 1.0 - min(min(grid.x, grid.y), 1.0);

    let shadow = sampleShadow(in.worldPos + vec3<f32>(0.0, 0.001, 0.0), 0.0008);
    let shadowStrength = select(0.28, 0.45, r.grabTarget.w > 0.5);
    let lit = mix(1.0 - shadowStrength, 1.0, shadow);

    var base = mix(r.groundColor.rgb, r.gridColor.rgb, line * r.gridColor.a * fade);
    base *= lit;
    var color = mix(r.bgColor.rgb, base, fade);
    color = pow(clamp(color, vec3<f32>(0.0), vec3<f32>(1.0)), vec3<f32>(1.0 / 2.2));
    return vec4<f32>(color, 1.0);
}

// --- Pull Tether Line Pass (rendered only while dragging in Pull mode) ---
@vertex
fn tether_vs(@builtin(vertex_index) vid: u32) -> @builtin(position) vec4<f32> {
    let pt = select(r.grabTarget.xyz, r.grabAnchor.xyz, vid == 0u);
    return r.viewProj * vec4<f32>(pt, 1.0);
}

@fragment
fn tether_fs() -> @location(0) vec4<f32> {
    return vec4<f32>(0.22, 0.52, 0.96, 0.92);
}
`,q=`
${O}
@group(0) @binding(0) var<uniform> u: SimUniforms;
@group(0) @binding(1) var<storage, read> pos: array<f32>;
@group(0) @binding(2) var<storage, read> ids: array<vec4<u32>>;
@group(0) @binding(3) var<storage, read> invRest: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read> weights: array<f32>;
@group(0) @binding(5) var<storage, read_write> grad: array<f32>;
@group(0) @binding(6) var<storage, read_write> scalars: SimScalars;

fn position(vertex: u32) -> vec3<f32> {
    let i = 3u * vertex;
    return vec3<f32>(pos[i], pos[i + 1u], pos[i + 2u]);
}

fn writeCorner(corner: u32, g: vec3<f32>) {
    let i = 3u * corner;
    grad[i] = g.x;
    grad[i + 1u] = g.y;
    grad[i + 2u] = g.z;
}

fn normalDerivative(n: vec3<f32>, magnitude: f32, g: vec3<f32>) -> vec3<f32> {
    return (g - n * dot(n, g)) / magnitude;
}

@compute @workgroup_size(64)
fn shell_elasticity(@builtin(global_invocation_id) gid: vec3<u32>) {
    let element = gid.x;
    if (element == 0u) {
        atomicStore(&scalars.contribCount, 0u);
    }
    if (element >= arrayLength(&ids)) { return; }
    let v = ids[element];
    let x0 = position(v.x);
    let x1 = position(v.y);
    let x2 = position(v.z);
    let weight = weights[element];
    let corner = element * 4u;

    // Triangles come first. The columns of F map a rest tangent into world space.
    if (element < u.surfFaceCount) {
        let dm = invRest[element];
        let f0 = (x1 - x0) * dm.x + (x2 - x0) * dm.y;
        let f1 = (x1 - x0) * dm.z + (x2 - x0) * dm.w;
        let normal = cross(f0, f1);
        let ratio = max(length(normal), 1e-10);
        let pressure = (u.lam * (ratio - 1.0) - u.mu) / ratio;
        let p0 = weight * (u.mu * f0 + pressure * cross(f1, normal));
        let p1 = weight * (u.mu * f1 + pressure * cross(normal, f0));
        let g1 = p0 * dm.x + p1 * dm.z;
        let g2 = p0 * dm.y + p1 * dm.w;
        writeCorner(corner, -g1 - g2);
        writeCorner(corner + 1u, g1);
        writeCorner(corner + 2u, g2);
        return;
    }

    // Each remaining element is a hinge between two triangles sharing x2--x3.
    let x3 = position(v.w);
    let a = x2 - x0;
    let b = x3 - x0;
    let c = x3 - x1;
    let d = x2 - x1;
    let first = cross(a, b);
    let second = cross(c, d);
    let edge = x3 - x2;
    let al = length(first);
    let bl = length(second);
    let el = length(edge);
    var gi = vec3<f32>(0.0);
    var gj = gi;
    var gk = gi;
    var gl = gi;
    if (min(al, min(bl, el)) >= 1e-6) {
        let n1 = first / al;
        let n2 = second / bl;
        let tangent = edge / el;
        let crossed = cross(n1, n2);
        let cosine = dot(n1, n2);
        let sine = dot(tangent, crossed);
        let scale = weight * atan2(sine, cosine) / (cosine * cosine + sine * sine);
        let dc = -sine * scale;
        let ds = cosine * scale;
        let g1 = normalDerivative(n1, al, dc * n2 + ds * cross(n2, tangent));
        let g2 = normalDerivative(n2, bl, dc * n1 + ds * cross(tangent, n1));
        let ge = normalDerivative(tangent, el, ds * crossed);
        let ga = cross(b, g1);
        let gb = cross(g1, a);
        let gc = cross(d, g2);
        let gd = cross(g2, c);
        gi = -ga - gb;
        gj = -gc - gd;
        gk = ga + gd - ge;
        gl = gb + gc + ge;
    }
    writeCorner(corner, gi);
    writeCorner(corner + 1u, gj);
    writeCorner(corner + 2u, gk);
    writeCorner(corner + 3u, gl);
}
`,fe=null,pe=new WeakMap,me=new WeakMap,he=new WeakMap,ge=new WeakMap,J=new Map,_e=new Map;function ve(){return fe||=(async()=>{if(!navigator.gpu)throw Error(`WebGPU is not available in this browser. Open this page in Chrome, Edge, or Safari with WebGPU enabled to run the live GPU simulation.`);let e=await navigator.gpu.requestAdapter({powerPreference:`high-performance`});if(!e)throw Error(`No compatible WebGPU hardware adapter was found on this device.`);let t=e.info?.description||[e.info?.vendor,e.info?.architecture].filter(Boolean).join(` `)||`WebGPU`,n=e.features.has(`shader-f16`),r=await e.requestDevice({label:`nedo_shared_device`,requiredFeatures:n?[`shader-f16`]:[]}),i=navigator.gpu.getPreferredCanvasFormat();return r.addEventListener(`uncapturederror`,e=>{console.error(`[NeDO WebGPU Runtime Error]`,e.error?.message??e)}),r.lost.then(()=>{fe=null}),{device:r,adapterLabel:t,useF16:n,format:i}})().catch(e=>{throw fe=null,e}),fe}function ye(e,t){let n=pe.get(e);if(!n){let r=(t,n)=>e.createShaderModule({label:t,code:n}),i=(t,n)=>e.createComputePipelineAsync({label:n,layout:`auto`,compute:{module:t,entryPoint:n}}),a=r(`cloth_energy`,le),o=r(`damp_velocity`,se),s=r(`vertex_gather`,ue),c=r(`vertex_energy`,de),l=r(`collision_control`,N),u=r(`collision_refit`,ee),d=r(`query_vt_ee`,te),f=r(`dat_init_apply`,P),p=r(`dat_planar`,F),m=r(`free_rms`,ie),h=r(`nn_encode_norm1`,I(z,t)),g=r(`nn_csr_mean`,I(ae,t)),_=r(`nn_block_heads`,I(B,t)),v=r(`nn_scale_head`,I(V,t)),y=r(`nn_propose`,H);n=Promise.all([i(a,`cloth_energy_vt`),i(a,`cloth_energy_ee`),i(o,`damp_velocity`),i(s,`tet_and_cloth_gather`),i(c,`vertex_energy_add`),i(u,`refit_snapshot`),i(l,`update_pair_dispatch`),i(l,`end_predictor_cycle`),i(d,`query_vt`),i(d,`query_ee`),i(f,`dat_init`),i(f,`dat_init_predictor`),i(f,`dat_apply_incremental`),i(f,`dat_commit_iteration`),i(f,`dat_apply_predictor`),i(p,`dat_truncate_vt`),i(p,`dat_truncate_ee`),i(m,`rms_finalize`),i(h,`nn_encode_norm1`),i(g,`nn_csr_mean`),i(_,`nn_block_and_heads`),i(v,`nn_scale_head`),i(y,`nn_propose_dat_init`)]).then(([e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h,g,_,v,y,b,x,S])=>({pClothVT:e,pClothEE:t,pDampVelocity:n,pTetClothGather:r,pVertexEnergy:i,pRefit:a,pUpdatePairs:o,pEndPredictor:s,pQueryVT:c,pQueryEE:l,pDatInit:u,pDatInitPred:d,pDatApply:f,pCommitIteration:p,pApplyPredictor:m,pDatTruncVT:h,pDatTruncEE:g,pRmsFinalize:_,pNnEncode:v,pNnCsrMean:y,pNnBlockHeads:b,pNnScale:x,pNnPropose:S})),pe.set(e,n)}return n}async function be(e,t,n){let r=t!==`ball`,i=me.get(e);i||(i=new Map,me.set(e,i));let a=i.get(t);if(!a){let n=e.createShaderModule({label:`prepare_finish_${t}`,code:oe(t)});a=Promise.all([e.createComputePipelineAsync({label:`prepare_step_${t}`,layout:`auto`,compute:{module:n,entryPoint:`prepare_step`}}),e.createComputePipelineAsync({label:`finish_step_${t}`,layout:`auto`,compute:{module:n,entryPoint:`finish_step`}})]).then(([e,t])=>({pPrepareStep:e,pFinishStep:t})),i.set(t,a)}let o=he.get(e);o||(o=new Map,he.set(e,o));let s=o.get(r);if(!s){let t=e.createShaderModule({label:r?`shell_elasticity`:`tet_elasticity`,code:r?q:ce}),n=e.createShaderModule({label:r?`measure_step_shell`:`measure_step_tet`,code:U(!r)});s=Promise.all([e.createComputePipelineAsync({label:r?`shell_elasticity`:`tet_elasticity`,layout:`auto`,compute:{module:t,entryPoint:r?`shell_elasticity`:`tet_elasticity`}}),e.createComputePipelineAsync({label:r?`measure_step_shell`:`measure_step_tet`,layout:`auto`,compute:{module:n,entryPoint:`measure_step`}})]).then(([e,t])=>({pElasticity:e,pMeasureStep:t})),o.set(r,s)}let[c,l,u,h3]=await Promise.all([ye(e,n),a,s,compileH3(e)]);return{...c,...l,...u,...h3}}function Y(e,t){let n=ge.get(e);if(!n){let r=e.createShaderModule({label:`surface_normals`,code:G}),i=e.createShaderModule({label:`scene_render`,code:K}),a={arrayStride:24,attributes:[{format:`float32x3`,offset:0,shaderLocation:0},{format:`float32x3`,offset:12,shaderLocation:1}]},o=e=>({label:`shadow_${e}`,layout:`auto`,vertex:{module:i,entryPoint:`shadow_vs`,buffers:[{arrayStride:24,attributes:[{format:`float32x3`,offset:0,shaderLocation:0}]}]},primitive:{topology:`triangle-list`,cullMode:e},depthStencil:{format:`depth32float`,depthWriteEnabled:!0,depthCompare:`less`,depthBias:2,depthBiasSlopeScale:2}}),s=e=>({label:`surface_${e}`,layout:`auto`,vertex:{module:i,entryPoint:`ball_vs`,buffers:[a]},fragment:{module:i,entryPoint:`ball_fs`,targets:[{format:t}]},primitive:{topology:`triangle-list`,cullMode:e},depthStencil:{format:`depth24plus`,depthWriteEnabled:!0,depthCompare:`less`},multisample:{count:4}});n=Promise.all([e.createComputePipelineAsync({label:`compute_face_normals`,layout:`auto`,compute:{module:r,entryPoint:`compute_face_normals`}}),e.createComputePipelineAsync({label:`gather_vertex_normals`,layout:`auto`,compute:{module:r,entryPoint:`gather_vertex_normals`}}),e.createRenderPipelineAsync(o(`none`)),e.createRenderPipelineAsync(o(`back`)),e.createRenderPipelineAsync(s(`none`)),e.createRenderPipelineAsync(s(`back`)),e.createRenderPipelineAsync({label:`ground_pipeline`,layout:`auto`,vertex:{module:i,entryPoint:`ground_vs`},fragment:{module:i,entryPoint:`ground_fs`,targets:[{format:t}]},primitive:{topology:`triangle-list`,cullMode:`none`},depthStencil:{format:`depth24plus`,depthWriteEnabled:!0,depthCompare:`less`},multisample:{count:4}}),e.createRenderPipelineAsync({label:`tether_pipeline`,layout:`auto`,vertex:{module:i,entryPoint:`tether_vs`},fragment:{module:i,entryPoint:`tether_fs`,targets:[{format:t,blend:{color:{srcFactor:`src-alpha`,dstFactor:`one-minus-src-alpha`},alpha:{srcFactor:`one`,dstFactor:`one-minus-src-alpha`}}}]},primitive:{topology:`line-list`},depthStencil:{format:`depth24plus`,depthWriteEnabled:!1,depthCompare:`always`},multisample:{count:4}})]).then(([e,t,n,r,i,a,o,s])=>({pFaceNormals:e,pVertNormals:t,pShadowDouble:n,pShadowBack:r,pSurfaceDouble:i,pSurfaceBack:a,pGround:o,pTether:s})),ge.set(e,n)}return n}function xe(e){let t=J.get(e);return t||(t=p(e).catch(t=>{throw J.delete(e),t}),J.set(e,t)),t}function Se(e,t){let n=`${e}:${t??``}`,r=_e.get(n);return r||(r=(async()=>e===`cloth`?b():e===`manipulation`?D(t):_(await f(t)))().catch(e=>{throw _e.delete(n),e}),_e.set(n,r)),r}var Ce={target:[0,.38,0],azimuth:Math.atan2(1.06,1.72),elevation:Math.asin(.34/Math.hypot(1.06,.34,1.72)),distance:Math.hypot(1.06,.34,1.72),fovY:30*Math.PI/180};function we(e,t,n,r,i){let a=1/Math.tan(t*.5),o=1/(r-i);e.fill(0),e[0]=a/n,e[5]=a,e[10]=i*o,e[11]=-1,e[14]=i*r*o}function Te(e,t,n,r,i,a){let o=new Float32Array(16);return o[0]=2/(t-e),o[5]=2/(r-n),o[10]=1/(i-a),o[12]=(e+t)/(e-t),o[13]=(n+r)/(n-r),o[14]=i/(i-a),o[15]=1,o}function Ee(e,t,n){let r=t[0]-n[0],i=t[1]-n[1],a=t[2]-n[2],o=Math.hypot(r,i,a)||1;r/=o,i/=o,a/=o;let s=a,c=0,l=-r,u=Math.hypot(s,c,l)||1;s/=u,c/=u,l/=u;let d=i*l-a*c,f=a*s-r*l,p=r*c-i*s;e[0]=s,e[1]=d,e[2]=r,e[3]=0,e[4]=c,e[5]=f,e[6]=i,e[7]=0,e[8]=l,e[9]=p,e[10]=a,e[11]=0,e[12]=-(s*t[0]+c*t[1]+l*t[2]),e[13]=-(d*t[0]+f*t[1]+p*t[2]),e[14]=-(r*t[0]+i*t[1]+a*t[2]),e[15]=1}function De(e,t,n){for(let r=0;r<4;r++){let i=r*4,a=n[i],o=n[i+1],s=n[i+2],c=n[i+3];e[i]=t[0]*a+t[4]*o+t[8]*s+t[12]*c,e[i+1]=t[1]*a+t[5]*o+t[9]*s+t[13]*c,e[i+2]=t[2]*a+t[6]*o+t[10]*s+t[14]*c,e[i+3]=t[3]*a+t[7]*o+t[11]*s+t[15]*c}}function X(e){return e**2.2}var Oe={bgSrgb:[.957,.945,.918],bgLin:[X(.957),X(.945),X(.918)],gndLin:[X(.875),X(.878),X(.886)],gridLin:[X(.68),X(.7),X(.73),.42]},ke={bgSrgb:[.115,.117,.125],bgLin:[X(.115),X(.117),X(.125)],gndLin:[X(.165),X(.168),X(.18)],gridLin:[X(.32),X(.33),X(.36),.35]},Z=[X(.886),X(.439),X(.227)];function Ae(e){let t=Math.cos(e.elevation);return[e.target[0]+e.distance*t*Math.sin(e.azimuth),e.target[1]+e.distance*Math.sin(e.elevation),e.target[2]+e.distance*t*Math.cos(e.azimuth)]}function je(e,t,n,r){let i=Ae(e),a=e.target[0]-i[0],o=e.target[1]-i[1],s=e.target[2]-i[2],c=Math.hypot(a,o,s)||1;a/=c,o/=c,s/=c;let l=-s,u=0,d=a,f=Math.hypot(l,u,d)||1;l/=f,u/=f,d/=f;let p=u*s-d*o,m=d*a-l*s,h=l*o-u*a,g=Math.tan(e.fovY*.5),_=n*t*g,v=r*g,y=a+l*_+p*v,b=o+u*_+m*v,x=s+d*_+h*v,S=Math.hypot(y,b,x)||1;return{origin:i,dir:[y/S,b/S,x/S]}}function Me(e,t){let n=(t,n)=>{let r=e.createBuffer({size:Math.max(16,t.byteLength+3&-4),usage:n|GPUBufferUsage.COPY_DST});return e.queue.writeBuffer(r,0,t),r};return{vertices:n(t.renderVertices,GPUBufferUsage.VERTEX),indices:n(t.indices,GPUBufferUsage.INDEX),count:t.indices.length}}var Ne=class e{device;context;format;solver;pipelines;isThinShell;bodyMesh;bodyInstance;normUniformBuf;faceNormalsBuf;renderVertsBuf;renderUniformBuf;bgFaceNormals;bgVertNormals;shadowTex;shadowView;shadowSampler;bgShadowDouble;bgShadowBack;bgSurfaceDouble;bgSurfaceBack;bgGround;bgTether;msaaTex=null;msaaView=null;depthTex=null;depthView=null;renderedPositionVersion=-1;texW=0;texH=0;wgFaces;wgSurfVerts;lightViewProj;lightDir;viewMat=new Float32Array(16);projMat=new Float32Array(16);viewProjMat=new Float32Array(16);ub=new Float32Array(68);eyeScratch=[0,0,0];grabAnchor=[0,0,0];static async create(t,n,r){let i=await Y(n.device,r);return new e(t,n,r,i)}constructor(e,t,n,r){this.device=t.device,this.solver=t,this.format=n,this.pipelines=r,this.isThinShell=`shell`in t.mesh,`sphere`in t.mesh?(this.bodyMesh=Me(this.device,t.mesh.sphere),this.bodyInstance=1):`table`in t.mesh?(this.bodyMesh=Me(this.device,t.mesh.table),this.bodyInstance=2):(this.bodyMesh=null,this.bodyInstance=0);let i=e.getContext(`webgpu`);if(!i)throw Error(`Could not acquire WebGPU canvas context`);this.context=i,this.context.configure({device:this.device,format:this.format,alphaMode:`opaque`});let a=t.mesh.surfaceFaceCount,o=t.mesh.surfaceVertexCount;this.wgFaces=Math.ceil(a/64),this.wgSurfVerts=Math.ceil(o/64),this.normUniformBuf=this.device.createBuffer({label:`normUniforms`,size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.normUniformBuf,0,new Uint32Array([a,o,0,0])),this.faceNormalsBuf=this.device.createBuffer({label:`faceNormals`,size:a*12,usage:GPUBufferUsage.STORAGE}),this.renderVertsBuf=this.device.createBuffer({label:`renderVerts`,size:o*24,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.VERTEX}),this.bgFaceNormals=this.device.createBindGroup({layout:r.pFaceNormals.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.normUniformBuf}},{binding:1,resource:{buffer:t.posBuf}},{binding:2,resource:{buffer:t.surfaceIdsBuf}},{binding:3,resource:{buffer:t.surfaceFacesLocalBuf}},{binding:6,resource:{buffer:this.faceNormalsBuf}}]}),this.bgVertNormals=this.device.createBindGroup({layout:r.pVertNormals.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.normUniformBuf}},{binding:1,resource:{buffer:t.posBuf}},{binding:2,resource:{buffer:t.surfaceIdsBuf}},{binding:4,resource:{buffer:t.surfVFaceRowPtrBuf}},{binding:5,resource:{buffer:t.surfVFaceIdsBuf}},{binding:6,resource:{buffer:this.faceNormalsBuf}},{binding:7,resource:{buffer:this.renderVertsBuf}}]});let s=1.5,c=Math.hypot(s,3,2);this.lightDir=[s/c,3/c,2/c];let l=new Float32Array(16);Ee(l,[s,3,2],[0,.25,0]);let u=Te(-.9,.9,-.9,.9,.5,6.5);this.lightViewProj=new Float32Array(16),De(this.lightViewProj,u,l),this.shadowTex=this.device.createTexture({label:`shadowMap`,size:[1024,1024],format:`depth32float`,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),this.shadowView=this.shadowTex.createView(),this.shadowSampler=this.device.createSampler({compare:`less`,magFilter:`linear`,minFilter:`linear`}),this.renderUniformBuf=this.device.createBuffer({label:`renderUniforms`,size:272,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.bgShadowDouble=this.device.createBindGroup({layout:r.pShadowDouble.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.renderUniformBuf}}]}),this.bgShadowBack=this.device.createBindGroup({layout:r.pShadowBack.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.renderUniformBuf}}]}),this.bgSurfaceDouble=this.device.createBindGroup({layout:r.pSurfaceDouble.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.renderUniformBuf}},{binding:1,resource:this.shadowView},{binding:2,resource:this.shadowSampler}]}),this.bgSurfaceBack=this.device.createBindGroup({layout:r.pSurfaceBack.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.renderUniformBuf}},{binding:1,resource:this.shadowView},{binding:2,resource:this.shadowSampler}]}),this.bgGround=this.device.createBindGroup({layout:r.pGround.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.renderUniformBuf}},{binding:1,resource:this.shadowView},{binding:2,resource:this.shadowSampler}]}),this.bgTether=this.device.createBindGroup({layout:r.pTether.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.renderUniformBuf}}]}),this.ub.set(this.lightViewProj,16),this.ub[36]=this.lightDir[0],this.ub[37]=this.lightDir[1],this.ub[38]=this.lightDir[2],this.ub[39]=0,this.ub[52]=Z[0],this.ub[53]=Z[1],this.ub[54]=Z[2],this.ub[55]=1}ensureAttachments(e,t){this.texW===e&&this.texH===t&&this.msaaView&&this.depthView||(this.msaaTex?.destroy(),this.depthTex?.destroy(),this.texW=e,this.texH=t,this.msaaTex=this.device.createTexture({label:`msaaColor`,size:[e,t],sampleCount:4,format:this.format,usage:GPUTextureUsage.RENDER_ATTACHMENT}),this.msaaView=this.msaaTex.createView(),this.depthTex=this.device.createTexture({label:`msaaDepth`,size:[e,t],sampleCount:4,format:`depth24plus`,usage:GPUTextureUsage.RENDER_ATTACHMENT}),this.depthView=this.depthTex.createView())}render(e,t,r,a){if(t<=0||r<=0)return;this.ensureAttachments(t,r);let o=Math.cos(e.elevation),s=this.eyeScratch;s[0]=e.target[0]+e.distance*o*Math.sin(e.azimuth),s[1]=e.target[1]+e.distance*Math.sin(e.elevation),s[2]=e.target[2]+e.distance*o*Math.cos(e.azimuth),Ee(this.viewMat,s,e.target),we(this.projMat,e.fovY,t/r,.05,25),De(this.viewProjMat,this.projMat,this.viewMat);let c=a?ke:Oe,l=this.ub;if(l.set(this.viewProjMat,0),l[32]=s[0],l[33]=s[1],l[34]=s[2],l[35]=1,l[40]=c.bgLin[0],l[41]=c.bgLin[1],l[42]=c.bgLin[2],l[43]=1,l[44]=c.gndLin[0],l[45]=c.gndLin[1],l[46]=c.gndLin[2],l[47]=1,l[48]=c.gridLin[0],l[49]=c.gridLin[1],l[50]=c.gridLin[2],l[51]=c.gridLin[3],l[56]=this.grabAnchor[0],l[57]=this.grabAnchor[1],l[58]=this.grabAnchor[2],l[59]=+!!this.solver.grab.active,l[60]=this.solver.grab.target[0],l[61]=this.solver.grab.target[1],l[62]=this.solver.grab.target[2],l[63]=+!!a,this.solver.scene===`cloth`){let e=i(this.solver.stepCount*this.solver.params.timestep);l[64]=31,l[65]=Math.cos(e),l[66]=Math.sin(e),l[67]=n/2}else this.solver.scene===`manipulation`?(l[64]=-1,l[65]=0,l[66]=0,l[67]=0):(l[64]=0,l[65]=0,l[66]=0,l[67]=0);this.device.queue.writeBuffer(this.renderUniformBuf,0,l);let u=this.device.createCommandEncoder({label:`render_frame`}),d=this.solver.mesh.surfaceFaceCount*3,f=this.pipelines;if(this.renderedPositionVersion!==this.solver.positionVersion){let e=u.beginComputePass({label:`surface_normals`});e.setPipeline(f.pFaceNormals),e.setBindGroup(0,this.bgFaceNormals),e.dispatchWorkgroups(this.wgFaces),e.setPipeline(f.pVertNormals),e.setBindGroup(0,this.bgVertNormals),e.dispatchWorkgroups(this.wgSurfVerts),e.end();let t=u.beginRenderPass({label:`shadow_pass`,colorAttachments:[],depthStencilAttachment:{view:this.shadowView,depthClearValue:1,depthLoadOp:`clear`,depthStoreOp:`store`}});t.setPipeline(this.isThinShell?f.pShadowDouble:f.pShadowBack),t.setBindGroup(0,this.isThinShell?this.bgShadowDouble:this.bgShadowBack),t.setVertexBuffer(0,this.renderVertsBuf),t.setIndexBuffer(this.solver.surfaceFacesLocalBuf,`uint32`),t.drawIndexed(d),this.bodyMesh&&(this.isThinShell&&(t.setPipeline(f.pShadowBack),t.setBindGroup(0,this.bgShadowBack)),t.setVertexBuffer(0,this.bodyMesh.vertices),t.setIndexBuffer(this.bodyMesh.indices,`uint16`),t.drawIndexed(this.bodyMesh.count,1,0,0,this.bodyInstance)),t.end(),this.renderedPositionVersion=this.solver.positionVersion}let p=this.context.getCurrentTexture().createView(),m=u.beginRenderPass({label:`main_pass`,colorAttachments:[{view:this.msaaView,resolveTarget:p,clearValue:{r:c.bgSrgb[0],g:c.bgSrgb[1],b:c.bgSrgb[2],a:1},loadOp:`clear`,storeOp:`discard`}],depthStencilAttachment:{view:this.depthView,depthClearValue:1,depthLoadOp:`clear`,depthStoreOp:`discard`}});m.setPipeline(f.pGround),m.setBindGroup(0,this.bgGround),m.draw(6),m.setPipeline(this.isThinShell?f.pSurfaceDouble:f.pSurfaceBack),m.setBindGroup(0,this.isThinShell?this.bgSurfaceDouble:this.bgSurfaceBack),m.setVertexBuffer(0,this.renderVertsBuf),m.setIndexBuffer(this.solver.surfaceFacesLocalBuf,`uint32`),m.drawIndexed(d),this.bodyMesh&&(this.isThinShell&&(m.setPipeline(f.pSurfaceBack),m.setBindGroup(0,this.bgSurfaceBack)),m.setVertexBuffer(0,this.bodyMesh.vertices),m.setIndexBuffer(this.bodyMesh.indices,`uint16`),m.drawIndexed(this.bodyMesh.count,1,0,0,this.bodyInstance)),this.solver.grab.active&&(m.setPipeline(f.pTether),m.setBindGroup(0,this.bgTether),m.draw(2)),m.end(),this.device.queue.submit([u.finish()])}destroy(){this.bodyMesh?.vertices.destroy(),this.bodyMesh?.indices.destroy(),this.msaaTex?.destroy(),this.depthTex?.destroy(),this.shadowTex.destroy(),this.normUniformBuf.destroy(),this.faceNormalsBuf.destroy(),this.renderVertsBuf.destroy(),this.renderUniformBuf.destroy(),this.context.unconfigure()}},Pe=(function(){let e=typeof document<`u`&&document.createElement(`link`).relList;return e&&e.supports&&e.supports(`modulepreload`)?`modulepreload`:`preload`})(),Fe=function(e){return`/`+e},Ie={},Le=function(e){return e.pathname.endsWith(`.css`)},Q=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw e[t]=void 0,n});return e[t]=i,i},Re=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=Fe(t,n);let r=s(t),i=Le(r);return Q(Ie,r.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}if((i?e.styles:e.all).has(r.href))return;let t=document.createElement(`link`);if(t.rel=i?`stylesheet`:Pe,i||(t.as=`script`),t.crossOrigin=``,t.href=r.href,a&&t.setAttribute(`nonce`,a),document.head.appendChild(t),i)return new Promise((e,n)=>{let i=a=>{t.removeEventListener(`load`,i),t.removeEventListener(`error`,i),a.type===`error`?n(Error(`Unable to preload CSS for ${r}`)):e(a)};t.addEventListener(`load`,i),t.addEventListener(`error`,i)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})};function ze({root:e,meshUrl:t,weightsUrl:n,halfWeightsUrl:r}){let a=e.dataset.nedoDemo,o=a===`manipulation`?`manipulation`:a===`cloth`?`cloth`:`ball`,s=o===`manipulation`,c=o===`cloth`,l=c||s,u=c?5:1/0,d=e.querySelector(`[data-role='canvas']`),f=e.querySelector(`[data-role='overlay']`),p=e.querySelector(`[data-role='overlay-text']`),m=e.querySelector(`[data-role='fallback']`),h=e.querySelector(`[data-role='fallback-reason']`),g=e.querySelector(`[data-action='toggle-play']`),_=e.querySelector(`[data-action='step']`),v=e.querySelector(`[data-action='reset']`),y=e.querySelector(`[data-action='reset-view']`),b=e.querySelector(`[data-action='zoom-in']`),x=e.querySelector(`[data-action='zoom-out']`),S=Array.from(e.querySelectorAll(`[data-mode]`)),C=Array.from(e.querySelectorAll(`[data-iters]`)),w=Array.from(e.querySelectorAll(`[data-damping]`)),E=Array.from(e.querySelectorAll(`[data-mesh-res]`)),D=Array.from(e.querySelectorAll(`[data-young]`)),O={};for(let e of E)e.dataset.meshRes&&e.dataset.meshUrl&&(O[e.dataset.meshRes]=e.dataset.meshUrl);let k=e.dataset.meshDefault||`3k`,A=e.querySelector(`[data-role='hud-dot']`),j=e.querySelector(`[data-role='hud-time']`),M=e.querySelector(`[data-role='hud-perf']`),N=e.querySelector(`[data-role='stat-mesh']`),ee=e.querySelector(`[data-role='stat-contacts']`),te=e.querySelector(`[data-role='stat-residual']`),ne=e.querySelector(`[data-role='stat-motion']`),P=e.querySelector(`[data-role='stat-gpu']`),F=!1,I=!1,re=!1,ie=!1,L=!1,R=!1,z=!1,ae=s?`pull`:`orbit`,B=null,V=null,H=null,oe=null,se=null,ce=null,U=!1,W=0,le=null,ue=null,de=null,G=s?{...Ce,target:[0,.22,0],distance:1.62,elevation:.72,azimuth:Math.PI-.12}:c?{...Ce,target:[0,.29,0],distance:2.32,elevation:Math.atan2(1.2,Math.hypot(2,3)),azimuth:Math.atan2(2,3)}:Ce,K={...G,target:[...G.target]},q={...G,target:[...G.target]},fe=window.matchMedia(`(prefers-color-scheme: dark)`),pe=fe.matches,me=e=>{pe=e.matches,$()};fe.addEventListener(`change`,me);let he=1,ge=1,J=0,_e=!1,ye=!1,be=10,Y=0,we=0,Te=0,Ee=0,De=0,X=0,Oe=0,ke=0,Z=null,Ae=null,Me=0,Pe=0,Fe=1.5,Ie=[0,T,0],Le=!1,Q=!1,ze=e=>{Q=!0,f.hidden=!0,h.textContent=e,m.hidden=!1,g.disabled=!0,_.disabled=!0,v.disabled=!0},Be=()=>{let e=I&&!Q&&!U&&!L&&ie&&!document.hidden;g.textContent=R?`Replay`:L?`Play`:`Pause`,g.setAttribute(`aria-pressed`,String(!L)),A.dataset.state=U?`loading`:e?`running`:I?`paused`:`loading`,_.disabled=Q||!I||U||!L||R},Ve=e=>{ae=e;for(let t of S){let n=t.dataset.mode===e;t.setAttribute(`aria-pressed`,String(n)),t.classList.toggle(`is-active`,n)}d.dataset.cursor=e},He=e=>{B&&(B.params.iterations=e);for(let t of C){let n=Number(t.dataset.iters)===e;t.setAttribute(`aria-pressed`,String(n)),t.classList.toggle(`is-active`,n)}},Ue=e=>{B&&(B.params.damping=e,B.uploadUniforms());for(let t of w){let n=t.dataset.damping===e;t.setAttribute(`aria-pressed`,String(n)),t.classList.toggle(`is-active`,n)}},We=e=>{B&&(B.params.youngModulus=e,B.uploadUniforms());for(let t of D){let n=Number(t.dataset.young)===e;t.setAttribute(`aria-pressed`,String(n)),t.classList.toggle(`is-active`,n)}},Ge=e=>{for(let t of E){let n=t.dataset.meshRes===e;t.setAttribute(`aria-pressed`,String(n)),t.classList.toggle(`is-active`,n)}},Ke=e=>{let t=O[e];if(!t||F||Q||e===k&&!U||(k=e,Ge(e),!I||!H||!se||!ce||!oe))return;let n=++W;U=!0,window.cancelAnimationFrame(ke),ke=0,$e(),Z=null,Ae=null,d.classList.remove(`is-dragging`),Be();let r=window.setTimeout(()=>{!F&&U&&n===W&&(p.textContent=`Loading ${e.toUpperCase()} T-shirt mesh…`,f.hidden=!1,f.classList.remove(`is-hidden`))},120),i=le,a=(async()=>{try{let e=Se(o,t);await Promise.all([e,ue,de,i]);let r=await e;if(F||Q||n!==W)return;let a=B?{...B.params}:void 0;V?.destroy(),V=null,B?.destroy(),B=null,H.pushErrorScope(`validation`);let s=await ce.create(H,r,se,a);if(F||Q||n!==W){s.destroy(),await H.popErrorScope();return}let c=await Ne.create(d,s,oe);if(F||Q||n!==W){c.destroy(),s.destroy(),await H.popErrorScope();return}Je(),c.render(K,he,ge,pe);let l=await H.popErrorScope();if(F||Q||n!==W){c.destroy(),s.destroy();return}if(l){c.destroy(),s.destroy(),console.error(`[NeDO WebGPU Validation Error]`,l.message),ze(`WebGPU shader/pipeline error: ${l.message}`);return}B=s,V=c,J++,ye=!1,z=!1,R=!1,we=0,Te=0,Ee=0,De=0,X=0,Oe=0,Y=0,N&&(N.textContent=`${r.vertexCount.toLocaleString()} verts · ${r.surfaceFaceCount.toLocaleString()} tris`),qe()}catch(e){!F&&n===W&&(console.error(`[NeDO WebGPU Mesh Switch Error]`,e),ze(e instanceof Error?e.message:`Failed to switch mesh resolution.`))}finally{window.clearTimeout(r),n===W&&(U=!1,!F&&!Q&&(f.classList.add(`is-hidden`),window.setTimeout(()=>{!F&&!U&&(f.hidden=!0)},240),yt()))}})();le=a.finally(()=>{le===a&&(le=null)})},qe=()=>{if(!B)return;let e=B.diagnostics,t=B.stepCount*B.params.timestep;if(j.textContent=`t = ${t.toFixed(2)} s`,Y>0){let e=Oe>0?`${Oe.toFixed(1)} steps/s`:`${Y.toFixed(1)} ms/it`;M.textContent=e}let n=e.vtPairs>=1e3?`${(e.vtPairs/1e3).toFixed(1)}K`:String(e.vtPairs),r=e.eePairs>=1e3?`${(e.eePairs/1e3).toFixed(1)}K`:String(e.eePairs);ee.textContent=`VT ${n} · EE ${r}`,te.textContent=e.gradRms>0?e.gradRms.toExponential(2):`—`,ne.textContent=s?`${e.maxSpeed.toFixed(2)} m/s`:c?`${Math.round(i(t)*180/Math.PI)}° / 360°`:String(e.invertedTets)},Je=()=>{let e=d.getBoundingClientRect(),t=Math.min(window.devicePixelRatio||1,2),n=Math.max(1,Math.round(e.width*t)),r=Math.max(1,Math.round(e.height*t));(n!==he||r!==ge)&&(he=n,ge=r,d.width=n,d.height=r,l&&(K.fovY=2*Math.atan(Math.tan(G.fovY/2)*Math.max(1,1.5*r/n))),$())},Ye=new ResizeObserver(Je);Ye.observe(d),Je();let Xe=async()=>{if(!(I||re||F||Q)){re=!0;try{p.textContent=`Acquiring WebGPU device…`;let e=await ve();if(F)return;H=e.device,oe=e.format,P.textContent=`${e.adapterLabel} · ${e.useF16?`FP16`:`FP32`}`,H.lost.then(e=>{!F&&e.reason!==`destroyed`&&ze(`WebGPU device lost (${e.message||e.reason}). Reload the page to restart.`)}),p.textContent=`Loading mesh & NeDO v2 weights…`;let i=k,a=s&&O[i]||t,[c,u,{DEFAULT_SIM_PARAMS:m,SquishyBallSolver:h}]=await Promise.all([Se(o,a),xe(e.useF16&&r?r:n),Re(()=>import(`./deformable-solver.h3-v2-1m.js?v=ball3`),[])]);if(F)return;if(se=u,ce=h,N&&(N.textContent=`${c.vertexCount.toLocaleString()} verts · ${l?c.surfaceFaceCount.toLocaleString()+` tris`:c.tetCount.toLocaleString()+` tets`}`),p.textContent=`Compiling WGSL compute & render pipelines…`,H.pushErrorScope(`validation`),B=await h.create(H,c,u),F){B.destroy(),B=null,await H.popErrorScope();return}if(V=await Ne.create(d,B,e.format),F){V.destroy(),V=null,B.destroy(),B=null,await H.popErrorScope();return}Je(),V.render(K,he,ge,pe);let _=await H.popErrorScope();if(F||Q)return;if(_){console.error(`[NeDO WebGPU Validation Error]`,_.message),ze(`WebGPU shader/pipeline error: ${_.message}`);return}if(I=!0,f.classList.add(`is-hidden`),window.setTimeout(()=>{F||(f.hidden=!0)},240),g.disabled=!1,v.disabled=!1,Ve(s?`pull`:`orbit`),He(B.params.iterations),Ue(B.params.damping),We(m.youngModulus),Ge(k),qe(),s&&k!==i){let e=k;k=i,Ke(e)}else yt()}catch(e){if(F)return;console.error(`[NeDO WebGPU Init Error]`,e),ze(e instanceof Error?e.message:`Failed to initialize WebGPU simulation.`)}finally{re=!1}}},Ze=(e,t)=>{if(!B||!V||Le||U)return;Le=!0;let n=B,r=(async()=>{try{let r=d.getBoundingClientRect(),i=(e-r.left)/r.width*2-1,a=1-(t-r.top)/r.height*2,o=r.width/Math.max(r.height,1),u=je(K,o,i,a),f=await n.readPositions();if(Ae!==`pull`||F||U||B!==n||!V)return;let p=B.mesh.surfaceIds,m=s?.042:c?.032:.025,h=m*m,g=-1,_=1/0,v=1.5;for(let e=0;e<p.length;e++){let t=p[e],n=f[t*3],r=f[t*3+1],i=f[t*3+2],a=n-u.origin[0],o=r-u.origin[1],s=i-u.origin[2],c=a*u.dir[0]+o*u.dir[1]+s*u.dir[2];if(c<=.1)continue;let l=a-c*u.dir[0],d=o-c*u.dir[1],m=s-c*u.dir[2],y=l*l+d*d+m*m;if(y>h)continue;let b=y*100+c*.05;b<_&&(_=b,g=t,v=c)}if(g>=0){let n=f[g*3],r=f[g*3+1],i=f[g*3+2];Fe=v,Ie=[n,r,i],B.grab.active=!0,B.grab.vertex=g,B.grab.stiffness=s?Math.max(5,24750/B.mesh.vertexCount):l?8:60,B.grab.radius=s?.018:l?.022:.04,B.grab.target=[n,r,i],V.grabAnchor=[n,r,i],B.uploadUniforms(),(Me!==e||Pe!==t)&&Qe(Me,Pe),L&&(R=!1,L=!1,yt())}else Ae=`orbit`}catch(e){if(!F&&!U)throw e}finally{Le=!1}})();de=r.finally(()=>{de===r&&(de=null)})},Qe=(e,t)=>{if(!B||!B.grab.active)return;let n=d.getBoundingClientRect(),r=(e-n.left)/n.width*2-1,i=1-(t-n.top)/n.height*2,a=n.width/Math.max(n.height,1),o=je(K,a,r,i),c,l,u;if(s&&o.dir[1]<-.18){let e=Math.max(Ie[1],T+.02),t=(e-o.origin[1])/o.dir[1],n=o.origin[0]+o.dir[0]*t,r=o.origin[2]+o.dir[2]*t,i=Math.hypot(n-Ie[0],r-Ie[2]);l=e+Math.min(.075,i*.45);let a=(l-o.origin[1])/o.dir[1];c=Math.max(-.55,Math.min(.55,o.origin[0]+o.dir[0]*a)),u=Math.max(-.55,Math.min(.55,o.origin[2]+o.dir[2]*a))}else{c=o.origin[0]+o.dir[0]*Fe,u=o.origin[2]+o.dir[2]*Fe;let e=s&&Math.abs(c)<.44&&Math.abs(u)<.44?T+.015:.02;l=Math.max(e,o.origin[1]+o.dir[1]*Fe)}B.grab.target=[c,l,u],B.uploadUniforms(),$()},$e=()=>{B&&B.grab.active&&(B.grab.active=!1,B.grab.stiffness=0,B.uploadUniforms(),$())},et=e=>{if(U||e.button!==0&&e.button!==2||Z!==null)return;Z=e.pointerId,d.setPointerCapture(e.pointerId),Me=e.clientX,Pe=e.clientY;let t=e.button===0&&(ae===`pull`||e.shiftKey);Ae=t?`pull`:`orbit`,d.classList.add(`is-dragging`),t&&Ze(e.clientX,e.clientY)},tt=e=>{e.preventDefault()},nt=e=>{if(e.pointerId!==Z)return;let t=e.clientX-Me,n=e.clientY-Pe;Me=e.clientX,Pe=e.clientY,Ae===`pull`?Qe(e.clientX,e.clientY):Ae===`orbit`&&(q.azimuth-=t*.0065,q.elevation=Math.max(-.08,Math.min(1.42,q.elevation+n*.0065)),$())},rt=e=>{e.pointerId===Z&&(Z=null,Ae=null,d.classList.remove(`is-dragging`),d.hasPointerCapture(e.pointerId)&&d.releasePointerCapture(e.pointerId),$e())},it=e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();let t=Math.exp(e.deltaY*.004);q.distance=Math.max(.75,Math.min(4.2,q.distance*t)),$()},at=()=>{q.azimuth=G.azimuth,q.elevation=G.elevation,q.distance=G.distance,q.target=[...G.target],$()};d.addEventListener(`pointerdown`,et),d.addEventListener(`pointermove`,nt),d.addEventListener(`pointerup`,rt),d.addEventListener(`pointercancel`,rt),d.addEventListener(`contextmenu`,tt),d.addEventListener(`wheel`,it,{passive:!1}),d.addEventListener(`dblclick`,at);let ot=()=>{I&&!U&&(R?ct():(L=!L,Be(),L&&qe(),vt()))},st=()=>{I&&!U&&L&&(z=!0,vt())},ct=()=>{B&&!U&&($e(),J++,z=!1,B.reset(),we=0,Te=0,Ee=0,De=0,X=0,Oe=0,$(),qe(),R&&(R=!1,L=!1,yt()))},lt=()=>at(),ut=()=>{q.distance=Math.max(.75,q.distance*.84),$()},dt=()=>{q.distance=Math.min(4.2,q.distance*1.19),$()};g.addEventListener(`click`,ot),_.addEventListener(`click`,st),v.addEventListener(`click`,ct),y.addEventListener(`click`,lt),b.addEventListener(`click`,ut),x.addEventListener(`click`,dt);let ft=S.map(e=>{let t=()=>Ve(e.dataset.mode===`pull`?`pull`:`orbit`);return e.addEventListener(`click`,t),[e,t]}),pt=C.map(e=>{let t=()=>He(Number(e.dataset.iters));return e.addEventListener(`click`,t),[e,t]}),mt=w.map(e=>{let t=e.dataset.damping,n=t===`off`||t===`minimal`||t===`medium`||t===`high`?t:`low`,r=()=>Ue(n);return e.addEventListener(`click`,r),[e,r]}),ht=E.map(e=>{let t=e.dataset.meshRes??`3k`,n=()=>Ke(t);return e.addEventListener(`click`,n),[e,n]}),gt=D.map(e=>{let t=()=>We(Number(e.dataset.young));return e.addEventListener(`click`,t),[e,t]}),_t=new IntersectionObserver(e=>{ie=e.some(e=>e.isIntersecting),ie&&!I&&!re&&Xe(),yt()},{rootMargin:`240px 0px`});_t.observe(e);function vt(){if(_e||U||!I||!B||!H)return;let e=bt().finally(()=>{ue===e&&(ue=null)});ue=e}function yt(){Be(),$(),vt()}document.addEventListener(`visibilitychange`,yt);async function bt(){if(_e||U||!I||!B||!H)return;_e=!0;let e=()=>!F&&!Q&&!U&&ie&&!document.hidden&&(!L||z||B.isMidStep),t=e=>{if(e.generation!==J)return;let t=performance.now(),n=Math.max(.5,t-Math.max(e.t0,we));we=t;let r=n/Math.max(1,e.iterationsRun);if(Y=Y===0?r:Y*.8+r*.2,be=Math.max(1,Math.min(20,Math.round(10/Math.max(.15,Y)))),e.stepsCompleted>0){if(Te===0)Te=t,Ee=0;else{Ee+=e.stepsCompleted;let n=t-Te;if(n>=250){let e=1e3*Ee/n;Oe=Oe===0?e:Oe*.6+e*.4,Te=t,Ee=0}}(t>=X||L)&&(qe(),X=t+100)}},n=null,r=null,i=performance.now(),a=B.stepCount,o=J;try{for(;e();){let s=J;s!==o&&(i=performance.now(),a=B.stepCount,o=s);let c=4;if(!z&&!L&&!B.isMidStep){let e=B.params.timestep*1e3,o=performance.now();if(c=a+Math.floor((o-i)/e)-B.stepCount,c<=0){if(n&&r){if(await n,F||Q)return;t(r),n=null,r=null}let o=i+(B.stepCount-a+1)*e,s=Math.max(1,Math.min(12,o-performance.now()));await new Promise(e=>window.setTimeout(e,s));continue}c>24&&(i=o,a=B.stepCount,c=4)}let l=performance.now(),d=Number.isFinite(u)?Math.round(u/B.params.timestep):1/0,f=Math.max(1,d-B.stepCount),p=z||L||B.needsPerStepUniform?1:Math.min(4,c,f),m=p===1?Math.min(be,B.remainingIterations):be,h=Number.isFinite(d)&&B.stepCount+p>=d,g=l>=De||L||z||h;ye||H.pushErrorScope(`validation`);let{stepsCompleted:_,iterationsRun:v}=B.advanceSteps(m,p,g);if(_>0&&(g&&(De=l+250),z=!1,Number.isFinite(d)&&B.stepCount>=d&&(L=!0,R=!0,Be()),$()),!ye){ye=!0;let e=await H.popErrorScope();if(e)throw Error(e.message)}let y=H.queue.onSubmittedWorkDone(),b={generation:s,t0:l,iterationsRun:v,stepsCompleted:_};if(n&&r){if(await n,F||Q)return;t(r)}if(n=y,r=b,!e()){if(await n,F||Q)return;t(r),n=null,r=null}}n&&r&&(await n,!F&&!Q&&t(r))}catch(e){F||ze(`WebGPU runtime error: ${e instanceof Error?e.message:e}`)}finally{_e=!1}}function $(){ke||!I||U||F||Q||!ie||document.hidden||(ke=window.requestAnimationFrame(xt))}function xt(){if(ke=0,!V||!B||U||F||Q||!ie||document.hidden)return;let e=.22,t=q.azimuth-K.azimuth,n=q.elevation-K.elevation,r=q.distance-K.distance;(Math.abs(t)>1e-4||Math.abs(n)>1e-4||Math.abs(r)>1e-4)&&(K.azimuth+=t*e,K.elevation+=n*e,K.distance+=r*e,$()),B.grab.active&&(V.grabAnchor[0]=V.grabAnchor[0]*.85+B.grab.target[0]*.15,V.grabAnchor[1]=V.grabAnchor[1]*.85+B.grab.target[1]*.15,V.grabAnchor[2]=V.grabAnchor[2]*.85+B.grab.target[2]*.15),V.render(K,he,ge,pe)}return()=>{F=!0,window.cancelAnimationFrame(ke),_t.disconnect(),Ye.disconnect(),fe.removeEventListener(`change`,me),document.removeEventListener(`visibilitychange`,yt),d.removeEventListener(`pointerdown`,et),d.removeEventListener(`pointermove`,nt),d.removeEventListener(`pointerup`,rt),d.removeEventListener(`pointercancel`,rt),d.removeEventListener(`contextmenu`,tt),d.removeEventListener(`wheel`,it),d.removeEventListener(`dblclick`,at),g.removeEventListener(`click`,ot),_.removeEventListener(`click`,st),v.removeEventListener(`click`,ct),y.removeEventListener(`click`,lt),b.removeEventListener(`click`,ut),x.removeEventListener(`click`,dt);for(let[e,t]of ft)e.removeEventListener(`click`,t);for(let[e,t]of pt)e.removeEventListener(`click`,t);for(let[e,t]of mt)e.removeEventListener(`click`,t);for(let[e,t]of ht)e.removeEventListener(`click`,t);for(let[e,t]of gt)e.removeEventListener(`click`,t);V?.destroy(),B?.destroy()}}for(let e of document.querySelectorAll(`[data-simulation-examples]`)){let t=[...e.querySelectorAll(`[role=tab]`)],n=[...e.querySelectorAll(`[role=tabpanel]`)],r=n.map(e=>{let t=e.querySelector(`figure`);return t.remove(),t}),i=-1,a;function o(e){if(e===i)return;a?.(),i>=0&&n[i].replaceChildren(),i=e,t.forEach((e,t)=>{e.setAttribute(`aria-selected`,String(t===i)),e.tabIndex=t===i?0:-1,n[t].hidden=t!==i});let o=t[i],s=o.parentElement;if(s.scrollWidth>s.clientWidth){let e=s.getBoundingClientRect(),t=o.getBoundingClientRect();s.scrollLeft+=Math.min(0,t.left-e.left)+Math.max(0,t.right-e.right)}let c=n[i];c.append(r[i].cloneNode(!0));let l=c.querySelector(`[data-nedo-demo]`);a=ze({root:l,meshUrl:l.dataset.meshUrl,weightsUrl:l.dataset.weightsUrl,halfWeightsUrl:l.dataset.halfWeightsUrl})}let s=()=>t.findIndex(e=>`#`+e.id===location.hash);o(s()>=0?s():2),t.forEach((e,n)=>{e.addEventListener(`click`,()=>{o(n),history.replaceState(history.state,``,`#`+e.id)}),e.addEventListener(`keydown`,e=>{let r;switch(e.key){case`ArrowRight`:r=(n+1)%t.length;break;case`ArrowLeft`:r=(n+t.length-1)%t.length;break;case`Home`:r=0;break;case`End`:r=t.length-1;break;default:return}e.preventDefault(),t[r].focus()})}),window.addEventListener(`hashchange`,()=>{let e=s();e>=0&&o(e)}),window.addEventListener(`pagehide`,()=>{a?.(),a=void 0,i>=0&&n[i].replaceChildren(),i=-1}),window.addEventListener(`pageshow`,e=>{e.persisted&&o(s()>=0?s():2)})}export{l as a,r as c,u as i,t as l,j as n,o,h as r,n as s,be as t,i as u};
export {O as simTypes};
