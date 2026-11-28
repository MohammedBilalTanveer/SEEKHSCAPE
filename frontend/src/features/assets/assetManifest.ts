/**
 * Asset manifest: stable model IDs -> current procedural component, named anchors, and an optional GLB slot.
 * Status (2026-11-29): NO GLB files are bundled. Every model below is an original procedural Three.js
 * component. When a Blender GLB is added under public/models/, set `glb` and keep the procedural component
 * as the fallback. Anchors are named points; code never relies on mesh child indices.
 */
export interface ModelEntry {
  id: string;
  procedural: string;
  glb: string | null;
  scaleNote: string;
  anchors: Record<string, string>;
}

export const ASSET_MANIFEST: ModelEntry[] = [
  { id: "battery-6v", procedural: "lab/electricity/Battery.tsx + workshop/WorkshopParts.tsx BatteryModel", glb: null, scaleNote: "enlarged classroom-kit scale, metres", anchors: { positive: "battery.pos / bat.a", negative: "battery.neg / bat.b" } },
  { id: "bulb-incandescent", procedural: "lab/electricity/Bulb.tsx + WorkshopParts BulbModel", glb: null, scaleNote: "enlarged", anchors: { terminalA: "bulb.a / b1.a", terminalB: "bulb.b / b1.b" } },
  { id: "knife-switch", procedural: "lab/electricity/Switch.tsx + WorkshopParts SwitchModel", glb: null, scaleNote: "enlarged", anchors: { terminalA: "switch.a", terminalB: "switch.b" } },
  { id: "resistor-axial", procedural: "WorkshopParts ResistorModel (colour bands from value)", glb: null, scaleNote: "enlarged", anchors: { terminalA: "r1.a", terminalB: "r1.b" } },
  { id: "rheostat", procedural: "WorkshopParts RheostatModel", glb: null, scaleNote: "enlarged", anchors: { terminalA: "rh.a", terminalB: "rh.b" } },
  { id: "led-red", procedural: "WorkshopParts LedModel", glb: null, scaleNote: "enlarged", anchors: { anode: "led.a (b when reversed)", cathode: "led.b (a when reversed)" } },
  { id: "fuse-cartridge", procedural: "WorkshopParts FuseModel", glb: null, scaleNote: "enlarged", anchors: { terminalA: "fu.a", terminalB: "fu.b" } },
  { id: "ammeter", procedural: "WorkshopParts MeterModel (live canvas display)", glb: null, scaleNote: "enlarged", anchors: { plus: "am.a", com: "am.b" } },
  { id: "voltmeter", procedural: "WorkshopParts MeterModel (live canvas display)", glb: null, scaleNote: "enlarged", anchors: { plus: "vm.a", com: "vm.b" } },
  { id: "lab-room", procedural: "lab/LabEnvironment.tsx", glb: null, scaleNote: "metres", anchors: {} },
  { id: "chirag-robot", procedural: "lab/LabAssistant.tsx (idle/thinking/happy/concerned)", glb: null, scaleNote: "metres", anchors: {} },
  { id: "giza-plateau", procedural: "history/EgyptScenes.tsx GizaScene", glb: null, scaleNote: "metres, schematic layout", anchors: {} },
  { id: "great-pyramid-section", procedural: "history/EgyptScenes.tsx PyramidScene + features/history/egypt/pyramidData.ts", glb: null, scaleNote: "metres from published figures, approximate", anchors: { stations: "STATIONS ids" } },
  { id: "nile-valley", procedural: "history/EgyptScenes.tsx NileScene", glb: null, scaleNote: "schematic", anchors: {} },
  { id: "indus-city", procedural: "history/IndusScene.tsx", glb: null, scaleNote: "schematic reconstruction", anchors: { hotspots: "INDUS_SPOTS ids" } },
  { id: "earth-globe", procedural: "geography/Globe.tsx (texture drawn from Natural Earth data)", glb: null, scaleNote: "unit sphere", anchors: {} },
];

export const hasBundledGlbs = () => ASSET_MANIFEST.some((m) => m.glb !== null);
