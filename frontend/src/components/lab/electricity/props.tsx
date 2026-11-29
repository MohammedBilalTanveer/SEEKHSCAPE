/** Blender-made circuit parts (lab_props.glb), shared by the bench, the shelf and the hand. */
import { useMemo } from "react";
import * as THREE from "three";
import { useWorldModel } from "../../exploration/worldModel";
import { batteryLabel } from "../textures";

/** Battery label for a GLB face (glTF UVs run downwards, so the texture is not flipped). */
export function cellLabelMaterial() {
  const map = batteryLabel().clone();
  map.flipY = false;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.45 });
}

let mats: Record<string, THREE.Material> | null = null;
const materials = () => (mats ??= { cell_label: cellLabelMaterial() });

export function Prop({ name }: { name: string }) {
  const model = useWorldModel("lab_props", materials());
  const obj = useMemo(() => {
    const o = model.node(name)!.clone(true);
    o.position.set(0, 0, 0);
    return o;
  }, [model, name]);
  return <primitive object={obj} />;
}
