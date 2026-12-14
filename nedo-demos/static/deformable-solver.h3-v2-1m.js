import {makeTopology} from "./h3-v2.js";
import {simTypes} from "./deformable-demo.h3-v2-1m.js?v=ball3";
import{a as e,c as t,i as n,l as r,n as i,o as a,r as o,s,t as c,u as l}from"./deformable-demo.h3-v2-1m.js?v=ball3";var u={youngModulus:1e5,poissonRatio:.4,density:1e3,friction:.6,iterations:5,timestep:1/300,gravity:9.81,damping:`low`},d=8,f=262144,p=16,m=0,h=16,g=32,_=48,v=64,y=80,b=96,x=new Uint32Array(1),S=new Float32Array(x.buffer);function C(e){return x[0]=(e^(e&2147483648?2147483648:4294967295))>>>0,S[0]}function w(e,t,n,r,i){let a=Math.max(16,t+3&-4),o=e.createBuffer({label:r,size:a,usage:n});return i&&e.queue.writeBuffer(o,0,i),o}var T=class x{maxVtPairs;maxEePairs;device;mesh;weights;scene;params;grab={active:!1,vertex:4294967295,stiffness:0,radius:.045,target:[0,.5,0]};stepCount=0;positionVersion=0;resetGeneration=0;phase=`idle`;iterIndex=0;targetIterations=u.iterations;readbackPending=!1;latestDiag;restMinY;posBuf;restPosBuf;surfaceIdsBuf;surfaceFacesLocalBuf;surfVFaceRowPtrBuf;surfVFaceIdsBuf;uniformBuf;uniformAB=new ArrayBuffer(176);uniformU32=new Uint32Array(this.uniformAB);uniformF32=new Float32Array(this.uniformAB);topoUniformBuf;scalarsBuf;scalarsReadBuf;posReadBuf;indirectBuf;predRefitIndirectBuf;velBuf;inertialBuf;candidateBuf;snapshotRefBuf;bodyContactBuf;displacementBuf;fractionsBuf;elementIndicesBuf;inverseRestBuf;elementWeightsBuf;vertexMassBuf;cornerGradBuf;elementRowPtrBuf;elementCornersBuf;contactHeadsBuf;gradBuf;facesGlobalBuf;edgesGlobalBuf;surfTopoU32Buf;clustersBuf;primitiveOrderBuf;wgRefit;vtVBuf;vtFBuf;ee0Buf;ee1Buf;weightsBuf;graphRowPtrBuf;graphSrcBuf;lastGradBuf;lastUpdateBuf;rmsPartialBuf;hiddenBuf;norm1Buf;meanBuf;dirBuf;poolPartialBuf;pipelines;bgPrepareStep;bgFinishStep;bgDampVelocity;bgElasticity;bgMeasureStep;bgClothVT;bgClothEE;bgTetClothGather;bgVertexEnergy;bgRefitPos;bgRefitCand;bgUpdatePairs;bgEndPredictor;bgQueryG0;bgQueryEEG0;bgQueryVTG1;bgQueryEEG1;bgDatPrepare;bgDatPred;bgDatApplyPrepare;bgDatIter;bgApplyPredictor;bgDatPlanarVTFromPos;bgDatPlanarEEFromPos;bgDatPlanarVTFromCand;bgDatPlanarEEFromCand;bgRmsFinalize;bgNnEncode;bgNnCsrMean;bgNnBlockHeads;bgNnScale;bgNnPropose;allBuffers=[];numPoolGroups;wgVerts64;wgElastic64;wgTets64;wgNnEncode16;wgNnCsr4;sphereTurnBuf=new Float32Array(1);lastSphereTurn=0;static async create(e,t,n,r={}){let i=`table`in t?`manipulation`:`sphere`in t?`cloth`:`ball`,a=e.features.has(`shader-f16`),o=await c(e,i,a);const solver = new x(e,t,n,i,o,r);
if (i === "ball") solver.guardVolume = await createVolumeGuard(solver);
return solver;
}constructor(t,r,s,c,l,d={}){this.device=t,this.mesh=r,this.weights=s,this.scene=c,this.pipelines=l;let m=`shell`in r;this.params={...u,...d},this.maxVtPairs=m?r.vertexCount>3200?196608:131072:65536,this.maxEePairs=m?r.vertexCount>3200?655360:524288:131072;let h=r.vertexCount,g=r.restPositions,_=1/0;for(let e=1;e<g.length;e+=3)g[e]<_&&(_=g[e]);this.restMinY=_;let v=m?r.shell:{indices:r.tets,inverseRest:r.tetDmInv,weights:r.tetVolume,rowPtr:r.vTetRowPtr,corners:r.vTetCorner},y=v.indices.length/4;this.wgElastic64=Math.ceil(y/64);let b=r.tetCount,x=r.surfaceFaceCount,S=r.surfaceEdgeCount,C=r.surfaceVertexCount;this.numPoolGroups=Math.ceil(h/16),this.wgVerts64=Math.ceil(h/64),this.wgTets64=Math.ceil(b/64),this.wgNnEncode16=this.numPoolGroups,this.wgNnCsr4=Math.ceil(h/4);let T=Math.log(s.initialScale);this.latestDiag={step:0,simTime:0,gradRms:0,vtPairs:0,eePairs:0,detections:0,invertedTets:0,lowestY:this.restMinY,maxSpeed:0,vtOverflow:!1,eeOverflow:!1,logScale:[T,T,T]};let E=e=>(this.allBuffers.push(e),e),D=GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC,O=GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST;this.uniformBuf=E(w(t,176,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST,`simUniforms`)),this.scalarsBuf=E(w(t,112,D,`simScalars`)),this.scalarsReadBuf=E(w(t,112,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST,`simScalarsRead`)),this.posReadBuf=E(w(t,h*12,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST,`posRead`)),this.indirectBuf=E(w(t,112,GPUBufferUsage.STORAGE|GPUBufferUsage.INDIRECT|GPUBufferUsage.COPY_DST,`simIndirect`)),this.predRefitIndirectBuf=E(w(t,p,GPUBufferUsage.STORAGE|GPUBufferUsage.INDIRECT|GPUBufferUsage.COPY_DST,`predRefitIndirect`)),this.restPosBuf=E(w(t,h*12,O,`restPos`,g)),this.posBuf=E(w(t,h*12,D,`pos`,g)),this.velBuf=E(w(t,h*12,D,`vel`)),this.inertialBuf=E(w(t,h*12,D,`inertial`)),this.candidateBuf=E(w(t,h*12,D,`candidate`,g)),this.snapshotRefBuf=E(w(t,h*12,D,`snapshotRef`,g)),this.bodyContactBuf=E(w(t,h*24,D,`bodyContact`)),this.displacementBuf=E(w(t,h*12,D,`displacement`)),this.fractionsBuf=E(w(t,h*4,D,`fractions`)),this.elementIndicesBuf=E(w(t,v.indices.byteLength,O,`elementIndices`,v.indices)),this.inverseRestBuf=E(w(t,v.inverseRest.byteLength,O,`inverseRest`,v.inverseRest)),this.elementWeightsBuf=E(w(t,v.weights.byteLength,O,`elementWeights`,v.weights)),this.vertexMassBuf=E(w(t,h*4,O,`vertexMass`,r.vertexMass)),this.cornerGradBuf=E(w(t,y*48,D,`cornerGrad`)),this.elementRowPtrBuf=E(w(t,(h+1)*4,O,`vElemRowPtr`,v.rowPtr)),this.elementCornersBuf=E(w(t,v.corners.byteLength,O,`elementCorners`,v.corners)),this.contactHeadsBuf=E(w(t,h*4,O,`contactHeads`));let k=E(w(t,f*16,GPUBufferUsage.STORAGE,`contactContributions`));this.gradBuf=E(w(t,h*12,D,`grad`)),this.surfaceIdsBuf=E(w(t,C*4,O,`surfaceIds`,r.surfaceIds)),this.surfaceFacesLocalBuf=E(w(t,x*12,O|GPUBufferUsage.INDEX,`surfaceFacesLocal`,r.surfaceFacesLocal)),this.surfVFaceRowPtrBuf=E(w(t,(C+1)*4,O,`surfVFaceRowPtr`,r.surfVFaceRowPtr)),this.surfVFaceIdsBuf=E(w(t,x*12,O,`surfVFaceIds`,r.surfVFaceIds)),this.facesGlobalBuf=E(w(t,x*12,O,`facesGlobal`,r.surfaceFacesGlobal)),this.edgesGlobalBuf=E(w(t,S*8,O,`edgesGlobal`,r.surfaceEdgesGlobal));let A=0+r.surfaceIds.length,j=A+r.surfaceFacesLocal.length,M=j+r.surfaceEdgesLocal.length,N=M+r.surfAdjRowPtr.length,P=N+r.surfAdjNeighbors.length,F=P+r.edgeOppsLocal.length,I=new Uint32Array(F);I.set(r.surfaceIds,0),I.set(r.surfaceFacesLocal,A),I.set(r.surfaceEdgesLocal,j),I.set(r.surfAdjRowPtr,M),I.set(r.surfAdjNeighbors,N),I.set(r.edgeOppsLocal,P),this.surfTopoU32Buf=E(w(t,F*4,O,`surfTopoU32`,I)),this.topoUniformBuf=E(w(t,32,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST,`topoUniforms`,new Uint32Array([0,A,j,M,N,P,0,0])));let L=Math.ceil(x/64)+Math.ceil(S/64);this.wgRefit=Math.max(this.wgVerts64,L);let R=new Uint32Array(x+S+C);R.set(o(g,r.surfaceFacesGlobal,3)),R.set(o(g,r.surfaceEdgesGlobal,2),x),R.set(o(g,r.surfaceIds,1),x+S),this.primitiveOrderBuf=E(w(t,R.byteLength,O,`primitiveOrder`,R)),this.clustersBuf=E(w(t,L*i,D,`collisionClusters`)),this.vtVBuf=E(w(t,this.maxVtPairs*4,D,`vtV`)),this.vtFBuf=E(w(t,this.maxVtPairs*4,D,`vtF`)),this.ee0Buf=E(w(t,this.maxEePairs*4,D,`ee0`)),this.ee1Buf=E(w(t,this.maxEePairs*4,D,`ee1`));let z=t.features.has(`shader-f16`),B=s.weights;if(s.isF16)z||(B=n(B));else{let t=a(B);B=z?e(t):t}let V=h*96*(z?2:4);
const topo=makeTopology(r);
this.groupCount=topo[0];
this.h3Topo=E(w(t,topo.byteLength,O,"v2 topology",topo));
this.h3State=E(w(t,this.groupCount*8,D,"v2 object state"));
this.h3Node=E(w(t,h*31*4,D,"v2 frames and features"));
this.weightsBuf=E(w(t,B.byteLength,O,`nnWeights`,B)),this.graphRowPtrBuf=E(w(t,(h+1)*4,O,`graphRowPtr`,r.graphRowPtr)),this.graphSrcBuf=E(w(t,r.graphSrc.byteLength,O,`graphSrc`,r.graphSrc)),this.lastGradBuf=E(w(t,h*36,D,`lastGrad`)),this.lastUpdateBuf=E(w(t,h*36,D,`lastUpdate`)),this.rmsPartialBuf=E(w(t,this.wgVerts64*8,D,`rmsPartial`)),this.hiddenBuf=E(w(t,V,D,`nnHidden`)),this.norm1Buf=E(w(t,V,D,`nnNorm1`)),this.meanBuf=E(w(t,V,D,`nnMean`)),this.dirBuf=E(w(t,h*12,D,`nnDir`)),this.poolPartialBuf=E(w(t,this.groupCount*this.numPoolGroups*96*4,D,`nnPoolPartial`));let H=this.pipelines,U=(e,n,r)=>t.createBindGroup({layout:e.getBindGroupLayout(n),entries:r.map(([e,t])=>({binding:e,resource:{buffer:t}}))});this.bgGroupRms=U(H.pGroupRms,0,[[0,this.h3Topo],[1,this.gradBuf],[2,this.h3State]]);
this.bgCarry=U(H.pCarry,0,[[2,this.h3State]]);
this.bgFeatures=U(H.pFeatures,0,[[0,this.h3Topo],[1,this.candidateBuf],[2,this.gradBuf],[3,this.lastGradBuf],[4,this.lastUpdateBuf],[5,this.h3State],[6,this.h3Node]]);
this.bgPrepareStep=U(H.pPrepareStep,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.posBuf],[3,this.velBuf],[4,this.inertialBuf],[6,this.bodyContactBuf]]),this.bgFinishStep=U(H.pFinishStep,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.posBuf],[3,this.velBuf],[5,this.candidateBuf],[7,this.displacementBuf]]),this.bgDampVelocity=U(H.pDampVelocity,0,[[0,this.uniformBuf],[1,this.displacementBuf],[2,this.graphRowPtrBuf],[3,this.graphSrcBuf],[4,this.velBuf]]),this.bgElasticity=U(H.pElasticity,0,[[0,this.uniformBuf],[1,this.candidateBuf],[2,this.elementIndicesBuf],[3,this.inverseRestBuf],[4,this.elementWeightsBuf],[5,this.cornerGradBuf],[6,this.scalarsBuf]]);let W=[[0,this.uniformBuf],[1,this.posBuf],[2,this.scalarsBuf],[3,this.velBuf]];m||W.push([4,this.elementIndicesBuf],[5,this.inverseRestBuf]),this.bgMeasureStep=U(H.pMeasureStep,0,W),this.bgClothVT=U(H.pClothVT,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.candidateBuf],[3,this.posBuf],[4,this.facesGlobalBuf],[5,this.vtVBuf],[6,this.vtFBuf],[7,this.contactHeadsBuf],[8,k]]),this.bgClothEE=U(H.pClothEE,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.candidateBuf],[3,this.posBuf],[4,this.edgesGlobalBuf],[5,this.ee0Buf],[6,this.ee1Buf],[7,this.contactHeadsBuf],[8,k]]),this.bgTetClothGather=U(H.pTetClothGather,0,[[0,this.uniformBuf],[1,this.cornerGradBuf],[2,this.elementRowPtrBuf],[3,this.elementCornersBuf],[4,this.contactHeadsBuf],[5,this.gradBuf],[6,k]]),this.bgVertexEnergy=U(H.pVertexEnergy,0,[[0,this.uniformBuf],[1,this.candidateBuf],[2,this.inertialBuf],[3,this.posBuf],[4,this.restPosBuf],[5,this.vertexMassBuf],[6,this.bodyContactBuf],[7,this.gradBuf],[8,this.rmsPartialBuf]]);let G=e=>U(H.pRefit,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,e],[3,this.snapshotRefBuf],[4,this.facesGlobalBuf],[5,this.edgesGlobalBuf],[6,this.primitiveOrderBuf],[7,this.clustersBuf],[8,this.indirectBuf]]);this.bgRefitPos=G(this.posBuf),this.bgRefitCand=G(this.candidateBuf),this.bgUpdatePairs=U(H.pUpdatePairs,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.indirectBuf],[3,this.predRefitIndirectBuf]]),this.bgEndPredictor=U(H.pEndPredictor,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.indirectBuf],[3,this.predRefitIndirectBuf]]),this.bgQueryG0=U(H.pQueryVT,0,[[0,this.uniformBuf],[1,this.topoUniformBuf],[2,this.scalarsBuf],[3,this.snapshotRefBuf],[4,this.restPosBuf],[5,this.surfTopoU32Buf],[6,this.clustersBuf],[7,this.primitiveOrderBuf]]),this.bgQueryEEG0=U(H.pQueryEE,0,[[0,this.uniformBuf],[1,this.topoUniformBuf],[2,this.scalarsBuf],[3,this.snapshotRefBuf],[4,this.restPosBuf],[5,this.surfTopoU32Buf],[6,this.clustersBuf],[7,this.primitiveOrderBuf]]),this.bgQueryVTG1=U(H.pQueryVT,1,[[0,this.vtVBuf],[1,this.vtFBuf]]),this.bgQueryEEG1=U(H.pQueryEE,1,[[0,this.ee0Buf],[1,this.ee1Buf]]),this.bgDatPrepare=U(H.pDatInit,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[3,this.posBuf],[4,this.inertialBuf],[5,this.displacementBuf],[6,this.fractionsBuf]]),this.bgDatPred=U(H.pDatInitPred,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[3,this.candidateBuf],[4,this.inertialBuf],[5,this.displacementBuf],[6,this.fractionsBuf]]);let K=[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.snapshotRefBuf],[5,this.displacementBuf],[6,this.fractionsBuf],[7,this.candidateBuf]];this.bgDatApplyPrepare=U(H.pDatApply,0,[...K,[3,this.posBuf]]),this.bgApplyPredictor=U(H.pApplyPredictor,0,K),this.bgDatIter=U(H.pCommitIteration,0,[...K,[8,this.gradBuf],[9,this.lastGradBuf],[10,this.lastUpdateBuf]]),this.bgDatPlanarVTFromPos=U(H.pDatTruncVT,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.posBuf],[3,this.displacementBuf],[4,this.facesGlobalBuf],[5,this.vtVBuf],[6,this.vtFBuf],[7,this.fractionsBuf]]),this.bgDatPlanarEEFromPos=U(H.pDatTruncEE,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.posBuf],[3,this.displacementBuf],[4,this.edgesGlobalBuf],[5,this.ee0Buf],[6,this.ee1Buf],[7,this.fractionsBuf]]),this.bgDatPlanarVTFromCand=U(H.pDatTruncVT,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.candidateBuf],[3,this.displacementBuf],[4,this.facesGlobalBuf],[5,this.vtVBuf],[6,this.vtFBuf],[7,this.fractionsBuf]]),this.bgDatPlanarEEFromCand=U(H.pDatTruncEE,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.candidateBuf],[3,this.displacementBuf],[4,this.edgesGlobalBuf],[5,this.ee0Buf],[6,this.ee1Buf],[7,this.fractionsBuf]]),this.bgRmsFinalize=U(H.pRmsFinalize,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[3,this.rmsPartialBuf]]),this.bgNnEncode=U(H.pNnEncode,0,[[0,this.uniformBuf],[2,this.weightsBuf],[3,this.h3Node],[6,this.hiddenBuf],[7,this.norm1Buf]]),this.bgNnCsrMean=U(H.pNnCsrMean,0,[[0,this.uniformBuf],[1,this.norm1Buf],[2,this.graphRowPtrBuf],[3,this.graphSrcBuf],[4,this.meanBuf]]),this.bgNnBlockHeads=U(H.pNnBlockHeads,0,[[0,this.uniformBuf],[1,this.weightsBuf],[2,this.hiddenBuf],[3,this.meanBuf],[4,this.dirBuf],[5,this.poolPartialBuf],[6,this.h3Topo]]),this.bgNnScale=U(H.pNnScale,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.weightsBuf],[3,this.poolPartialBuf],[4,this.h3Topo],[5,this.h3State]]),this.bgNnPropose=U(H.pNnPropose,0,[[0,this.uniformBuf],[1,this.scalarsBuf],[2,this.dirBuf],[3,this.displacementBuf],[4,this.fractionsBuf],[5,this.h3Node],[6,this.h3Topo],[7,this.h3State]]),this.uploadUniforms(),this.reset()}uploadUniforms(){let e=this.params,n=this.mesh,i=e.youngModulus/(2*(1+e.poissonRatio)),a=e.youngModulus*e.poissonRatio/((1+e.poissonRatio)*(1-2*e.poissonRatio)),o=`shell`in n,c=this.scene===`manipulation`,l=c?25:o?20:i,u=c?65:o?60:a+i,d=1+l/u,p=e.timestep,m=c?n.vertexCount>2500?.01:.012:o?.02:.005,h=c?.75:.85,g=.5*h*m,_=this.weights.contactScale,v=this.uniformU32,y=this.uniformF32;v[0]=n.vertexCount,v[1]=n.tetCount,v[2]=n.surfaceVertexCount,v[3]=n.surfaceFaceCount,v[4]=n.surfaceEdgeCount,v[5]=this.maxVtPairs,v[6]=this.maxEePairs,v[7]=this.numPoolGroups,y[8]=p,y[9]=1/(p*p),y[10]=e.gravity,y[11]=l,y[12]=u,y[13]=d,y[14]=c?.005:.002,y[15]=1e3*_,y[16]=.002,y[17]=(c?400:1e3)*_,y[18]=c?.5:e.friction,y[19]=.01*p,y[20]=m,y[21]=o?0:.0025,y[22]=h,y[23]=g,y[24]=1e-5,y[25]=o?s/2:1.5,y[26]=o?t/2:.25,y[27]=y[25],v[28]=this.grab.active?this.grab.vertex:4294967295,y[29]=this.grab.active?this.grab.stiffness:0,y[30]=this.grab.radius,y[31]=this.scene===`cloth`?r:0,y[32]=this.grab.target[0],y[33]=this.grab.target[1],y[34]=this.grab.target[2],y[35]=this.lastSphereTurn,v[36]=f,v[37]=this.wgRefit,y[38]=c?.85:e.friction,v[39]=c?1:2,e.damping===`off`?(y[40]=0,y[41]=0,y[42]=0,y[43]=1):e.damping===`minimal`?(y[40]=.4,y[41]=o?.025:.04,y[42]=o?.045:.055,y[43]=o?.84:.78):e.damping===`medium`?(y[40]=1.8,y[41]=o?.08:.12,y[42]=o?.055:.07,y[43]=o?.72:.62):e.damping===`high`?(y[40]=3.2,y[41]=o?.12:.18,y[42]=o?.06:.075,y[43]=o?.65:.55):(y[40]=.9,y[41]=o?.045:.075,y[42]=o?.05:.065,y[43]=o?.78:.7),this.device.queue.writeBuffer(this.uniformBuf,0,this.uniformAB)}reset(){this.positionVersion++,this.resetGeneration++,this.stepCount=0,this.phase=`idle`,this.iterIndex=0,this.lastSphereTurn=0;let e=this.device.queue,t=this.mesh.vertexCount,n=new Float32Array(t*3),r=this.mesh.restPositions;e.writeBuffer(this.posBuf,0,r),e.writeBuffer(this.candidateBuf,0,r),e.writeBuffer(this.snapshotRefBuf,0,r),e.writeBuffer(this.velBuf,0,n),e.writeBuffer(this.lastGradBuf,0,new Float32Array(t*9)),e.writeBuffer(this.lastUpdateBuf,0,new Float32Array(t*9)),e.writeBuffer(this.contactHeadsBuf,0,n.subarray(0,t));let i=Math.log(this.weights.initialScale),a=new ArrayBuffer(112),o=new Float32Array(a),s=new Uint32Array(a);const state=new Float32Array(this.groupCount*2);for(let g=0;g<this.groupCount;g++){state[2*g]=1;state[2*g+1]=i;}e.writeBuffer(this.h3State,0,state);o[4]=i,o[5]=i,o[6]=i,o[8]=i,o[9]=i,o[10]=i,o[21]=this.restMinY,s[21]^=this.restMinY<0?4294967295:2147483648,e.writeBuffer(this.scalarsBuf,0,a),this.latestDiag={step:0,simTime:0,gradRms:0,vtPairs:0,eePairs:0,detections:0,invertedTets:0,lowestY:this.restMinY,maxSpeed:0,vtOverflow:!1,eeOverflow:!1,logScale:[i,i,i]}}get diagnostics(){return this.latestDiag}get isMidStep(){return this.phase===`iterating`}get remainingIterations(){return this.isMidStep?this.targetIterations-this.iterIndex:Math.max(1,Math.round(this.params.iterations))}get needsPerStepUniform(){if(this.scene!==`cloth`)return!1;let e=this.stepCount*this.params.timestep,t=this.params.timestep;return e+t>=1&&e<=3+t}encodeDetect(e,t,n=!1){let r=this.pipelines;e.setPipeline(r.pRefit),e.setBindGroup(0,t===`pos`?this.bgRefitPos:this.bgRefitCand),n?e.dispatchWorkgroupsIndirect(this.predRefitIndirectBuf,0):e.dispatchWorkgroups(this.wgRefit),e.setPipeline(r.pQueryVT),e.setBindGroup(0,this.bgQueryG0),e.setBindGroup(1,this.bgQueryVTG1),e.dispatchWorkgroupsIndirect(this.indirectBuf,y),e.setPipeline(r.pQueryEE),e.setBindGroup(0,this.bgQueryEEG0),e.setBindGroup(1,this.bgQueryEEG1),e.dispatchWorkgroupsIndirect(this.indirectBuf,b),e.setPipeline(n?r.pEndPredictor:r.pUpdatePairs),e.setBindGroup(0,n?this.bgEndPredictor:this.bgUpdatePairs),e.dispatchWorkgroups(1)}encodeGradient(e){let t=this.pipelines,n=this.indirectBuf;e.setPipeline(t.pElasticity),e.setBindGroup(0,this.bgElasticity),e.dispatchWorkgroups(this.wgElastic64),e.setPipeline(t.pClothVT),e.setBindGroup(0,this.bgClothVT),e.dispatchWorkgroupsIndirect(n,m),e.setPipeline(t.pClothEE),e.setBindGroup(0,this.bgClothEE),e.dispatchWorkgroupsIndirect(n,h),e.setPipeline(t.pTetClothGather),e.setBindGroup(0,this.bgTetClothGather),e.dispatchWorkgroups(this.wgVerts64),e.setPipeline(t.pVertexEnergy),e.setBindGroup(0,this.bgVertexEnergy),e.dispatchWorkgroups(this.wgVerts64)}encodeGradientRms(e){e.setPipeline(this.pipelines.pRmsFinalize),e.setBindGroup(0,this.bgRmsFinalize),e.dispatchWorkgroups(1)}encodeOneNeDOIteration(e){let t=this.pipelines,n=this.indirectBuf;this.encodeGradientRms(e),e.setPipeline(t.pGroupRms),e.setBindGroup(0,this.bgGroupRms),e.dispatchWorkgroups(this.groupCount),e.setPipeline(t.pFeatures),e.setBindGroup(0,this.bgFeatures),e.dispatchWorkgroups(this.wgVerts64),e.setPipeline(t.pNnEncode),e.setBindGroup(0,this.bgNnEncode),e.dispatchWorkgroups(this.wgNnEncode16),e.setPipeline(t.pNnCsrMean),e.setBindGroup(0,this.bgNnCsrMean),e.dispatchWorkgroups(this.wgNnCsr4),e.setPipeline(t.pNnBlockHeads),e.setBindGroup(0,this.bgNnBlockHeads),e.dispatchWorkgroups(this.wgNnEncode16),e.setPipeline(t.pNnScale),e.setBindGroup(0,this.bgNnScale),e.dispatchWorkgroups(this.groupCount),e.setPipeline(t.pNnPropose),e.setBindGroup(0,this.bgNnPropose),e.dispatchWorkgroups(this.wgVerts64),e.setPipeline(t.pDatTruncVT),e.setBindGroup(0,this.bgDatPlanarVTFromCand),e.dispatchWorkgroupsIndirect(n,m),e.setPipeline(t.pDatTruncEE),e.setBindGroup(0,this.bgDatPlanarEEFromCand),e.dispatchWorkgroupsIndirect(n,h),e.setPipeline(t.pCommitIteration),e.setBindGroup(0,this.bgDatIter),e.dispatchWorkgroups(this.wgVerts64)}encodePrepareStep(e){let t=this.pipelines;e.setPipeline(t.pCarry),e.setBindGroup(0,this.bgCarry),e.dispatchWorkgroups(this.groupCount);if(this.scene===`cloth`){let e=this.params.timestep,t=Math.fround(l((this.stepCount+1)*e)-l(this.stepCount*e));t!==this.lastSphereTurn&&(this.lastSphereTurn=t,this.sphereTurnBuf[0]=t,this.device.queue.writeBuffer(this.uniformBuf,140,this.sphereTurnBuf))}this.targetIterations=Math.max(1,Math.round(this.params.iterations)),this.iterIndex=0,e.setPipeline(t.pPrepareStep),e.setBindGroup(0,this.bgPrepareStep),e.dispatchWorkgroups(this.wgVerts64),this.encodeDetect(e,`pos`),e.setPipeline(t.pDatInit),e.setBindGroup(0,this.bgDatPrepare),e.dispatchWorkgroups(this.wgVerts64),e.setPipeline(t.pDatTruncVT),e.setBindGroup(0,this.bgDatPlanarVTFromPos),e.dispatchWorkgroupsIndirect(this.indirectBuf,m),e.setPipeline(t.pDatTruncEE),e.setBindGroup(0,this.bgDatPlanarEEFromPos),e.dispatchWorkgroupsIndirect(this.indirectBuf,h),e.setPipeline(t.pDatApply),e.setBindGroup(0,this.bgDatApplyPrepare),e.dispatchWorkgroups(this.wgVerts64),this.encodeDetect(e,`cand`);for(let n=0;n<d;n++)e.setPipeline(t.pDatInitPred),e.setBindGroup(0,this.bgDatPred),e.dispatchWorkgroupsIndirect(this.indirectBuf,g),e.setPipeline(t.pDatTruncVT),e.setBindGroup(0,this.bgDatPlanarVTFromCand),e.dispatchWorkgroupsIndirect(this.indirectBuf,_),e.setPipeline(t.pDatTruncEE),e.setBindGroup(0,this.bgDatPlanarEEFromCand),e.dispatchWorkgroupsIndirect(this.indirectBuf,v),e.setPipeline(t.pApplyPredictor),e.setBindGroup(0,this.bgApplyPredictor),e.dispatchWorkgroupsIndirect(this.indirectBuf,g),this.encodeDetect(e,`cand`,!0);this.encodeGradient(e),this.phase=`iterating`}advanceSteps(e,t,n=!1){let r=this.device.createCommandEncoder({label:`nedo_batch`}),i=r.beginComputePass({label:`nedo_compute`}),a=Math.max(1,e),o=0,s=0,c=n&&!this.readbackPending,l=!1;for(;a>0&&o<t;){this.phase===`idle`&&this.encodePrepareStep(i);let e=this.targetIterations-this.iterIndex,n=Math.min(a,e),r=this.iterIndex+n>=this.targetIterations,u=o+1>=t||a-n<Math.max(1,Math.round(this.params.iterations))||this.needsPerStepUniform,d=c&&r&&u;for(let e=0;e<n;e++)this.encodeOneNeDOIteration(i),this.iterIndex++,s++,(this.iterIndex<this.targetIterations||d)&&(this.encodeDetect(i,`cand`),this.encodeGradient(i));if(a-=n,r&&(d&&this.encodeGradientRms(i),this.guardVolume?.(i),i.setPipeline(this.pipelines.pFinishStep),i.setBindGroup(0,this.bgFinishStep),i.dispatchWorkgroups(this.wgVerts64),this.params.damping!==`off`&&(i.setPipeline(this.pipelines.pDampVelocity),i.setBindGroup(0,this.bgDampVelocity),i.dispatchWorkgroups(this.wgVerts64)),d&&(i.setPipeline(this.pipelines.pMeasureStep),i.setBindGroup(0,this.bgMeasureStep),i.dispatchWorkgroups(Math.max(this.wgTets64,this.wgVerts64)),l=!0),this.stepCount++,this.positionVersion++,this.phase=`idle`,this.iterIndex=0,o++,this.needsPerStepUniform||a<Math.max(1,Math.round(this.params.iterations))))break}if(i.end(),l&&r.copyBufferToBuffer(this.scalarsBuf,0,this.scalarsReadBuf,0,112),this.device.queue.submit([r.finish()]),l){this.readbackPending=!0;let e=this.resetGeneration,t=this.stepCount,n=t*this.params.timestep;this.scalarsReadBuf.mapAsync(GPUMapMode.READ).then(()=>{if(e!==this.resetGeneration){this.scalarsReadBuf.unmap(),this.readbackPending=!1;return}let r=this.scalarsReadBuf.getMappedRange(),i=new Float32Array(r),a=new Uint32Array(r);this.latestDiag={step:t,simTime:n,gradRms:i[1],vtPairs:a[12],eePairs:a[13],detections:a[23],invertedTets:a[20],lowestY:C(a[21]),maxSpeed:Math.sqrt(Math.max(0,i[22])),vtOverflow:a[24]!==0,eeOverflow:a[25]!==0,logScale:[i[4],i[5],i[6]]},this.scalarsReadBuf.unmap(),this.readbackPending=!1}).catch(()=>{this.readbackPending=!1})}return{stepsCompleted:o,iterationsRun:s}}async readPositions(){let e=this.mesh.vertexCount,t=this.device.createCommandEncoder({label:`read_pos`});t.copyBufferToBuffer(this.posBuf,0,this.posReadBuf,0,e*12),this.device.queue.submit([t.finish()]),await this.posReadBuf.mapAsync(GPUMapMode.READ);let n=new Float32Array(this.posReadBuf.getMappedRange()).slice();return this.posReadBuf.unmap(),n}destroy(){for(let e of this.allBuffers)e.destroy()}};export{u as DEFAULT_SIM_PARAMS,T as SquishyBallSolver};
// The elastic energy stays finite through inversion. Project only heavily
// compressed tets before committing a step, including the first impact after release.
const volumeGuardShader = `
${simTypes}
@group(0) @binding(0) var<storage, read> src: array<f32>;
@group(0) @binding(1) var<storage, read_write> dst: array<f32>;
@group(0) @binding(2) var<storage, read> row: array<u32>;
@group(0) @binding(3) var<storage, read> corners: array<u32>;
@group(0) @binding(4) var<storage, read> tets: array<vec4u>;
@group(0) @binding(5) var<storage, read> restVolume: array<f32>;
@group(0) @binding(6) var<storage, read> mass: array<f32>;
@group(0) @binding(7) var<storage, read> previous: array<f32>;
@group(0) @binding(8) var<uniform> sim: SimUniforms;
@group(0) @binding(9) var<storage, read> velocity: array<f32>;

fn position(i: u32) -> vec3f {
    return vec3f(src[3u*i], src[3u*i+1u], src[3u*i+2u]);
}

@compute @workgroup_size(64)
fn project_volume(@builtin(global_invocation_id) gid: vec3u) {
    let i = gid.x;
    if (i >= arrayLength(&mass)) { return; }
    var correction = vec3f(0.0);
    var count = 0.0;
    for (var k = row[i]; k < row[i+1u]; k++) {
        let corner = corners[k];
        let t = corner / 4u;
        let ids = tets[t];
        let a = position(ids.x);
        let b = position(ids.y) - a;
        let c = position(ids.z) - a;
        let d = position(ids.w) - a;
        let gb = cross(c, d);
        // Ball tets have positive rest orientation. Work in six times volume.
        let volume = dot(b, gb);
        let deficit = 0.30 * 6.0 * restVolume[t] - volume;
        if (deficit <= 0.0) { continue; }
        // Near a fold the volume gradient can vanish. Back out the local
        // deformation while retaining translation, so the rest of the ball
        // can keep moving even when one element needs a shorter step.
        if (volume < 0.15 * 6.0 * restVolume[t]) {
            let prevA = oldPosition(ids.x);
            let prevB = oldPosition(ids.y) - prevA;
            let prevC = oldPosition(ids.z) - prevA;
            let prevD = oldPosition(ids.w) - prevA;
            if (dot(prevB, cross(prevC, prevD)) > volume) {
                let shift = a - prevA + 0.25 * (b + c + d - prevB - prevC - prevD);
                correction += mass[i] * (oldPosition(i) + shift - position(i));
                count += 1.0;
                continue;
            }
        }
        let gc = cross(d, b);
        let gd = cross(b, c);
        let ga = -(gb + gc + gd);
        let gradients = array<vec3f,4>(ga, gb, gc, gd);
        let norm = dot(ga,ga)/mass[ids.x] + dot(gb,gb)/mass[ids.y]
                 + dot(gc,gc)/mass[ids.z] + dot(gd,gd)/mass[ids.w];
        correction += gradients[corner % 4u] * (deficit / max(norm, 1e-20));
        count += 1.0;
    }
    let p = position(i) + correction / (mass[i] * max(count, 1.0));
    dst[3u*i] = p.x;
    // Limit deep penetration without flattening the contact patch. The
    // signed force still handles shallow contact and rebound.
    let depth = max(-p.y - 0.003, 0.0);
    dst[3u*i+1u] = p.y + depth * depth / (depth + 0.003);
    dst[3u*i+2u] = p.z;
}

fn oldPosition(i: u32) -> vec3f {
    return vec3f(previous[3u*i], previous[3u*i+1u], previous[3u*i+2u]);
}

// Internal forces should not cancel gravity after a fast drag. In free flight
// restore the vertical center-of-mass step without changing the deformation.
var<workgroup> flight: array<vec3f, 128>;
@compute @workgroup_size(128)
fn free_flight(@builtin(local_invocation_index) lane: u32) {
    var error = 0.0;
    var totalMass = 0.0;
    var lowest = 1e9;
    for (var i = lane; i < sim.vertexCount; i += 128u) {
        let y = 3u*i + 1u;
        let dy = sim.dt * (velocity[y] - sim.gravity * sim.dt) / (1.0 + sim.massDamping * sim.dt);
        error += mass[i] * (dy - (dst[y] - previous[y]));
        totalMass += mass[i];
        lowest = min(lowest, min(previous[y], dst[y]));
    }
    flight[lane] = vec3f(error, totalMass, lowest);
    workgroupBarrier();
    for (var stride = 64u; stride > 0u; stride /= 2u) {
        if (lane < stride) {
            let a = flight[lane];
            let b = flight[lane + stride];
            flight[lane] = vec3f(a.xy + b.xy, min(a.z, b.z));
        }
        workgroupBarrier();
    }
    let sums = flight[0];
    if (sums.z <= sim.bodyRadius) { return; }
    let shift = max(sums.x / sums.y, sim.bodyRadius - sums.z);
    for (var i = lane; i < sim.vertexCount; i += 128u) {
        dst[3u*i + 1u] += shift;
    }
}

`;

async function createVolumeGuard(solver) {
    const {device, candidateBuf, displacementBuf, elementRowPtrBuf, elementCornersBuf,
           elementIndicesBuf, elementWeightsBuf, vertexMassBuf, wgVerts64} = solver;
    const module = device.createShaderModule({label: "ball volume guard", code: volumeGuardShader});
    const pipeline = await device.createComputePipelineAsync({
        layout: "auto", compute: {module, entryPoint: "project_volume"}
    });
    function bind(src, dst) {
        const buffers = [src, dst, elementRowPtrBuf, elementCornersBuf,
                         elementIndicesBuf, elementWeightsBuf, vertexMassBuf, solver.posBuf];
        return device.createBindGroup({
            layout: pipeline.getBindGroupLayout(0),
            entries: buffers.map((buffer, binding) => ({binding, resource: {buffer}}))
        });
    }
    // The final optimizer iteration has finished using the displacement buffer.
    const forward = bind(candidateBuf, displacementBuf);
    const backward = bind(displacementBuf, candidateBuf);
    const flight = await device.createComputePipelineAsync({
        layout: "auto", compute: {module, entryPoint: "free_flight"}
    });
    const flightGroup = device.createBindGroup({
        layout: flight.getBindGroupLayout(0),
        entries: [
            {binding: 1, resource: {buffer: candidateBuf}},
            {binding: 6, resource: {buffer: vertexMassBuf}},
            {binding: 7, resource: {buffer: solver.posBuf}},
            {binding: 8, resource: {buffer: solver.uniformBuf}},
            {binding: 9, resource: {buffer: solver.velBuf}}
        ]
    });
    return pass => {
        pass.setPipeline(pipeline);
        for (let pair = 0; pair < 4; ++pair) {
            pass.setBindGroup(0, forward);
            pass.dispatchWorkgroups(wgVerts64);
            pass.setBindGroup(0, backward);
            pass.dispatchWorkgroups(wgVerts64);
        }
        if (!solver.grab.active) {
            pass.setPipeline(flight);
            pass.setBindGroup(0, flightGroup);
            pass.dispatchWorkgroups(1);
        }
    };
}
