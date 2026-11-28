import { OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useExperimentStore } from "../../store/experimentStore";

/** Constrained orbit around the workbench: no panning, no flipping under the bench. */
export function LabCamera({ resetToken }: { resetToken?: number }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const storeToken = useExperimentStore((s) => s.viewResetToken);
  const token = resetToken ?? storeToken;
  const { camera, size } = useThree();
  const narrow = size.width < size.height;

  useEffect(() => {
    camera.position.set(0, narrow ? 1.95 : 1.58, narrow ? 2.45 : 1.38);
    controls.current?.target.set(0, 0.98, 0);
    controls.current?.update();
  }, [token, narrow, camera]);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={[0, 0.98, 0]}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minDistance={0.9}
      maxDistance={3.4}
      minPolarAngle={0.35}
      maxPolarAngle={1.3}
      minAzimuthAngle={-1.0}
      maxAzimuthAngle={1.0}
    />
  );
}
