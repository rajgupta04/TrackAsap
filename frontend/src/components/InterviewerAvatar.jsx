import {Component} from 'react';
import {Canvas} from '@react-three/fiber';
import ProceduralBunny3D from './interview/ProceduralBunny3D';

class AvatarBoundary extends Component {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?this.props.fallback:this.props.children;}
}
export default function InterviewerAvatar({className='',height='400px',telemetry}) {
  const portrait=<img className="w-full h-full object-contain" src="/assets/avatar/rabbit.png" alt="Bunny"/>;
  return <div className={className} style={{width:'100%',height,backgroundImage:'radial-gradient(ellipse 27% 4% at 50% 96%, rgba(0,0,0,.44), transparent)'}}>
    <AvatarBoundary fallback={portrait}><Canvas dpr={[1,1.75]} fallback={portrait}
      camera={{position:[0,1.19,5.1],fov:38,rotation:[0,0,0]}} onCreated={({camera})=>camera.lookAt(0,1.19,0)}>
      <hemisphereLight args={['#fff4e8','#b8a3a0',1.6]}/>
      <directionalLight position={[2,4,4]} intensity={2.2}/>
      <directionalLight position={[-3,2,-2]} color="#92ffc1" intensity={1.3}/>
      <ProceduralBunny3D telemetry={telemetry}/>
    </Canvas></AvatarBoundary>
  </div>;
}
