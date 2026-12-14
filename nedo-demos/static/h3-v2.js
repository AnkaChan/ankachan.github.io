// Fixed topology and per-iteration features for the deformable v2 checkpoint.
// The training graph pools each connected body separately.
export function makeTopology(mesh) {
  const {vertexCount: n, graphRowPtr: row, graphSrc: src, restPositions: x, surfaceFacesGlobal: faces} = mesh;
  const ids = new Uint32Array(n).fill(0xffffffff);
  const members = [], bounds = [0];
  for (let start = 0; start < n; ++start) {
    if (ids[start] !== 0xffffffff) continue;
    const id = bounds.length - 1;
    const stack = [start];
    ids[start] = id;
    while (stack.length) {
      const i = stack.pop();
      members.push(i);
      for (let j = row[i]; j < row[i + 1]; ++j) {
        const k = src[j];
        if (ids[k] === 0xffffffff) { ids[k] = id; stack.push(k); }
      }
    }
    bounds.push(members.length);
  }

  const normals = new Float64Array(3 * n);
  for (let f = 0; f < faces.length; f += 3) {
    const [a, b, c] = faces.subarray(f, f + 3);
    const ab = [0,1,2].map(k => x[3*b+k] - x[3*a+k]);
    const ac = [0,1,2].map(k => x[3*c+k] - x[3*a+k]);
    for (const i of [a,b,c]) {
      for (let k=0; k<3; ++k) normals[3*i+k] += ab[(k+1)%3]*ac[(k+2)%3] - ab[(k+2)%3]*ac[(k+1)%3];
    }
  }
  const frames = new Float32Array(9*n);
  for (let i=0; i<n; ++i) {
    let [nx, ny, nz] = normals.subarray(3*i, 3*i+3);
    const length = Math.hypot(nx,ny,nz);
    if (length) { nx/=length; ny/=length; nz/=length; } else { nx=1; ny=0; nz=0; }
    // Training uses world Y as up, with a 0.1 tilt along Z.
    let dot = ny + 0.1*nz;
    let u = [-dot*nx, 1-dot*ny, 0.1-dot*nz];
    if (Math.hypot(...u)<=1e-3) u = [-nz*nx,-nz*ny,1-nz*nz];
    const norm = Math.hypot(...u);
    const [ux,uy,uz] = u.map(v => v/norm);
    frames.set([ux,uy,uz, ny*uz-nz*uy,nz*ux-nx*uz,nx*uy-ny*ux, nx,ny,nz],9*i);
  }
  const arrays = [ids, bounds, members, row, src, new Uint32Array(x.buffer, x.byteOffset, x.length), new Uint32Array(frames.buffer)];
  const words = new Uint32Array(8 + arrays.reduce((s,a) => s+a.length,0));
  words[0] = bounds.length - 1;
  let offset = 8;
  arrays.forEach((a,i) => { words[i+1]=offset; words.set(a,offset); offset+=a.length; });
  return words;
}

export const groupShader = `
@group(0) @binding(0) var<storage, read> topo: array<u32>;
@group(0) @binding(1) var<storage, read> gradient: array<f32>;
@group(0) @binding(2) var<storage, read_write> state: array<vec2<f32>>;
var<workgroup> scratch: array<f32,64>;
fn grad(i:u32) -> vec3f {
  return vec3f(gradient[3*i],gradient[3*i+1],gradient[3*i+2]);
}

@compute @workgroup_size(64)
fn group_rms(@builtin(workgroup_id) group: vec3u, @builtin(local_invocation_index) lane: u32) {
  let start=topo[topo[2]+group.x]; let end=topo[topo[2]+group.x+1];
  var peak=0.0;
  for(var j=start+lane; j<end; j+=64) {
    let g=abs(grad(topo[topo[3]+j])); peak=max(peak,max(g.x,max(g.y,g.z)));
  }
  scratch[lane]=peak; workgroupBarrier();
  for(var k=32u;k>0;k/=2){ if(lane<k){scratch[lane]=max(scratch[lane],scratch[lane+k]);} workgroupBarrier(); }
  peak=max(workgroupUniformLoad(&scratch[0]),1.17549435e-38);
  var sum=0.0;
  for(var j=start+lane; j<end; j+=64) {
    let g=grad(topo[topo[3]+j])/peak; sum+=dot(g,g);
  }
  scratch[lane]=sum; workgroupBarrier();
  for(var k=32u;k>0;k/=2){ if(lane<k){scratch[lane]+=scratch[lane+k];} workgroupBarrier(); }
  if(lane==0){state[group.x].x=max(peak*sqrt(scratch[0]/f32(3*(end-start))),1.17549435e-38);}
}

@compute @workgroup_size(1)
fn carry(@builtin(workgroup_id) group:vec3u) {
  state[group.x].y=clamp(state[group.x].y,log(1e-12),log(1e4));
}
`;

export const featureShader = `
@group(0) @binding(0) var<storage,read> topo:array<u32>;
@group(0) @binding(1) var<storage,read> positions:array<f32>;
@group(0) @binding(2) var<storage,read> grad:array<f32>;
@group(0) @binding(3) var<storage,read> pastGrad:array<f32>;
@group(0) @binding(4) var<storage,read> pastUpdate:array<f32>;
@group(0) @binding(5) var<storage,read> state:array<vec2f>;
@group(0) @binding(6) var<storage,read_write> node:array<f32>;

fn unpack(i:u32)->vec3f { return bitcast<vec3f>(vec3u(topo[i],topo[i+1],topo[i+2])); }
fn pos(i:u32)->vec3f {return vec3f(positions[3*i],positions[3*i+1],positions[3*i+2]);}

// One-sided Jacobi SVD of the centered one-ring covariance. Complete the two
// dominant singular directions with cross products to select a proper rotation.
fn rotation(input:mat3x3f)->mat3x3f {
  var a=input;
  var v=mat3x3f(vec3f(1,0,0),vec3f(0,1,0),vec3f(0,0,1));
  let identity=v;
  for(var sweep=0;sweep<8;sweep++) {
    var changed=false;
    for(var pair=0;pair<3;pair++) {
      let p=u32(pair%2); let q=u32(select(2,1,pair==0));
      let alpha=dot(a[p],a[p]); let beta=dot(a[q],a[q]); let gamma=dot(a[p],a[q]);
      if(abs(gamma)<=1e-7*sqrt(alpha)*sqrt(beta) || gamma==0){ continue; }
      let z=(beta-alpha)/(2*gamma);
      let t=select(-1.0,1.0,z>=0)/(abs(z)+sqrt(1+z*z));
      let c=inverseSqrt(1+t*t); let s=t*c;
      let ap=a[p]; let aq=a[q]; let vp=v[p]; let vq=v[q];
      a[p]=c*ap-s*aq; a[q]=s*ap+c*aq; v[p]=c*vp-s*vq; v[q]=s*vp+c*vq;
      changed=true;
    }
    if(!changed){break;}
  }
  let lengths=vec3f(dot(a[0],a[0]),dot(a[1],a[1]),dot(a[2],a[2]));
  var p=0u; if(lengths.y>lengths[p]){p=1;} if(lengths.z>lengths[p]){p=2;}
  var q=(p+1)%3; let r=(p+2)%3; if(lengths[r]>lengths[q]){q=r;}
  if(lengths[p]<1e-35 || lengths[q]<1e-35){return identity;}
  let u0=normalize(a[p]); let u2=normalize(cross(u0,a[q])); let u1=cross(u2,u0);
  let v0=normalize(v[p]); let v2=normalize(cross(v0,v[q])); let v1=cross(v2,v0);
  return mat3x3f(u0,u1,u2)*transpose(mat3x3f(v0,v1,v2));
}

@compute @workgroup_size(64)
fn local_features(@builtin(global_invocation_id) gid:vec3u) {
  let i=gid.x; let n=arrayLength(&positions)/3;
  if(i>=n){return;}
  let rest=unpack(topo[6]+3*i); let cur=pos(i);
  let lo=topo[topo[4]+i]; let hi=topo[topo[4]+i+1];
  var a:mat3x3f; var sx=vec3f(0); var sr=vec3f(0);
  for(var e=lo;e<hi;e++) {
    let j=topo[topo[5]+e]; let x=pos(j)-cur; let r=unpack(topo[6]+3*j)-rest;
    sx+=x; sr+=r; a+=mat3x3f(x*r.x,x*r.y,x*r.z);
  }
  sx/=f32(hi-lo); a-=mat3x3f(sx*sr.x,sx*sr.y,sx*sr.z);
  let base=topo[7]+9*i;
  let frame=rotation(a)*mat3x3f(unpack(base),unpack(base+3),unpack(base+6));
  let offset=31*i;
  let scales=state[topo[topo[1]+i]];
  for(var axis=0u;axis<3;axis++) {
    for(var k=0u;k<3;k++){node[offset+3*axis+k]=frame[axis][k];}
    let idx=i*3;
    let g=vec3f(grad[idx],grad[idx+1],grad[idx+2]);
    node[offset+9+axis]=10*tanh(clamp(dot(g,frame[axis])/scales.x*0.1,-10,10));
    for(var h=0u;h<3;h++) {
      let at=idx+3*n*h;
      let old=vec3f(pastGrad[at],pastGrad[at+1],pastGrad[at+2]);
      let dx=vec3f(pastUpdate[at],pastUpdate[at+1],pastUpdate[at+2]);
      node[offset+12+6*h+axis]=10*tanh(clamp(dot(old,frame[axis])/scales.x*0.1,-10,10));
      node[offset+15+6*h+axis]=10*tanh(clamp(dot(dx,frame[axis])/exp(scales.y)*0.1,-10,10));
    }
  }
  node[offset+30]=10*tanh(log(scales.x)*0.04342944819);
}
`;

const pipelineCache = new WeakMap();
export function compileH3(device) {
  if (!pipelineCache.has(device)) {
    const groups = device.createShaderModule({label: "v2 object state", code: groupShader});
    const features = device.createShaderModule({label: "v2 local features", code: featureShader});
    const pipeline = (module, entryPoint) => device.createComputePipelineAsync({
      label: entryPoint, layout: "auto", compute: {module, entryPoint}
    });
    pipelineCache.set(device, Promise.all([
      pipeline(groups, "group_rms"), pipeline(groups, "carry"), pipeline(features, "local_features")
    ]).then(([pGroupRms, pCarry, pFeatures]) => ({pGroupRms, pCarry, pFeatures})));
  }
  return pipelineCache.get(device);
}
