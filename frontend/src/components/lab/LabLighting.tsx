import { Environment, Lightformer } from "@react-three/drei";

/** Soft daylight studio lighting. The environment map is generated locally from
 *  Lightformers, so nothing (HDRI etc.) is downloaded at runtime. */
export function LabLighting() {
  return (
    <>
      <hemisphereLight args={["#f8fbff", "#c9ced6", 0.55]} />
      <directionalLight
        position={[-2.5, 4.5, 2.5]}
        intensity={1.6}
        color="#fffaf0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-left={-1.8}
        shadow-camera-right={1.8}
        shadow-camera-top={1.4}
        shadow-camera-bottom={-1.4}
        shadow-camera-near={1}
        shadow-camera-far={10}
      />
      <spotLight position={[0, 2.8, 0.6]} angle={0.6} penumbra={0.8} intensity={6} distance={5} color="#ffffff" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.5} position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#dbeafe" position={[0, 2, -6]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={1} position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1} position={[6, 2, 0]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
      </Environment>
    </>
  );
}
