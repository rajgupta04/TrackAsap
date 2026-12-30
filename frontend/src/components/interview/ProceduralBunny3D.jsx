import { useEffect,useMemo,useRef,useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildBunny } from './bunnyRig.mjs';

function release(model) {
  model?.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.normalMap?.dispose();o.material.roughnessMap?.dispose();o.material.dispose();o.skeleton?.dispose();}});
}

export default function ProceduralBunny3D({telemetry}) {
  const [model,setModel]=useState(null);
  const blink=useRef(3);
  useEffect(()=>{
    let active=true, owned;
    function ready(object) {
      if(!active) return release(object);
      release(owned);owned=object;setModel(object);
    }
    // Display the local rig while the compressed asset and embedded textures decode.
    ready(buildBunny());
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('/models/rabbit.glb',
      asset=>ready(asset.scene),undefined,()=>{});
    return ()=>{active=false;release(owned);};
  },[]);
  const mesh=useMemo(()=>model?.getObjectByProperty('isSkinnedMesh',true),[model]);
  const joints=useMemo(()=>Object.fromEntries((mesh?.skeleton.bones||[]).map(b=>[b.name,b])),[mesh]);
  useFrame(({clock,pointer},dt)=>{
    if(!mesh)return;
    const {state,amplitude:a=0,bands={}}=telemetry?.current||{};
    const t=clock.elapsedTime, smooth=1-Math.exp(-dt*12);
    const thinking=state==='thinking', listening=state==='listening', jolt=state==='interrupted';
    if(t>blink.current+.18) blink.current=t+3+Math.random()*2;
    const lid=Math.max(0,1-Math.abs(t-blink.current-.09)/.09);
    const morph=(name,value)=>{
      const i=mesh.morphTargetDictionary[name];
      mesh.morphTargetInfluences[i]+=(value-mesh.morphTargetInfluences[i])*smooth;
    };
    morph('eyeBlinkLeft',lid);morph('eyeBlinkRight',lid*.99);
    morph('mouthOpen',a);morph('viseme_E',a*(bands.mid||0));morph('viseme_O',a*(bands.low||0));
    morph('viseme_M',a*(bands.high||0));morph('mouthSmile',state==='reacting'?1:thinking?.16:.58);
    morph('browRaise',listening?.68:a);morph('browFocus',thinking?.82:0);
    function rotate(name,axis,value){const r=joints[name].rotation;r[axis]+=(value-r[axis])*smooth;}
    rotate('Head','z',thinking?.14:.023*Math.sin(t*1.1));
    rotate('Head','y',pointer.x*.13);
    rotate('Head','x',-.055*pointer.y+.035*Math.sin(t*(listening?2.6:1))+a*.09);
    rotate('Chest','x',listening?.055:.018*Math.sin(t*1.8));
    rotate('Jaw','x',a*.16);
    for(const [side,s] of [['L',1],['R',-1]]) {
      rotate('Ear'+side+'_Base','z',s*(thinking&&s===1?-.27:listening?.07:-.03)+.035*Math.sin(t+s)+a*.08);
      rotate('Ear'+side+'_Tip','x',jolt?-.22:.05*Math.sin(t*2+s)+a*.1);
      rotate('Eye'+side,'y',pointer.x*.12+.025*Math.sin(Math.floor(t*.8)));
      rotate('Shoulder'+side,'z',thinking&&s===1?-.48:s*a*.15);
      rotate('Arm'+side,'x',thinking&&s===1?-1.3:-a*.45);
    }
  });
  return model?<primitive object={model}/>:null;
}
