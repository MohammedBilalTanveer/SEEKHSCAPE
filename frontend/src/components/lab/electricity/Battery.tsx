import { COMPONENT_POSITIONS } from "../../../features/circuit/layout";
import { Prop } from "./props";
import { Terminal } from "./Terminal";

export const BatteryBody = () => <Prop name="Battery" />;

/** 6 V lantern-style lab cell with + (red) and - (black) posts. */
export function Battery() {
  return (
    <group position={COMPONENT_POSITIONS.battery} name="battery">
      <BatteryBody />
      <Terminal id="battery.pos" />
      <Terminal id="battery.neg" />
    </group>
  );
}
