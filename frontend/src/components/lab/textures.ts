/**
 * Procedural canvas textures generated at runtime (no downloaded images, no external URLs).
 * Temporary stand-ins until Blender-baked GLB assets replace the procedural scene.
 */
import * as THREE from "three";
import { BRAND } from "../../config/brand";

const cache = new Map<string, THREE.Texture>();

function make(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(...repeat);
  }
  cache.set(key, tex);
  return tex;
}

// Deterministic pseudo-random so textures look identical on every load.
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export const woodTexture = () =>
  make("wood", 1024, 512, (ctx) => {
    const r = rng(7);
    ctx.fillStyle = "#b98a5a";
    ctx.fillRect(0, 0, 1024, 512);
    for (let plank = 0; plank < 4; plank++) {
      const y0 = plank * 128;
      ctx.fillStyle = `hsl(28, 40%, ${48 + r() * 8}%)`;
      ctx.fillRect(0, y0, 1024, 126);
      for (let i = 0; i < 40; i++) {
        ctx.strokeStyle = `rgba(90, 55, 25, ${0.08 + r() * 0.12})`;
        ctx.lineWidth = 1 + r() * 2;
        ctx.beginPath();
        const y = y0 + r() * 126;
        ctx.moveTo(0, y);
        for (let x = 0; x <= 1024; x += 64) ctx.lineTo(x, y + Math.sin(x / 90 + i) * 3 * r());
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(60, 35, 15, 0.5)";
      ctx.fillRect(0, y0 + 126, 1024, 2);
    }
  });

export const floorTexture = () =>
  make(
    "floor",
    512,
    512,
    (ctx) => {
      const r = rng(3);
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          const l = 86 + r() * 4;
          ctx.fillStyle = `hsl(210, 8%, ${l}%)`;
          ctx.fillRect(x * 128, y * 128, 128, 128);
          for (let s = 0; s < 60; s++) {
            ctx.fillStyle = `rgba(120,130,140,${r() * 0.15})`;
            ctx.fillRect(x * 128 + r() * 128, y * 128 + r() * 128, 2, 2);
          }
        }
      ctx.strokeStyle = "rgba(140,150,160,0.6)";
      ctx.lineWidth = 2;
      for (let i = 0; i <= 512; i += 128) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.moveTo(0, i);
        ctx.lineTo(512, i);
        ctx.stroke();
      }
    },
    [6, 5],
  );

export const matTexture = () =>
  make("mat", 512, 256, (ctx) => {
    ctx.fillStyle = "#1e3a5f";
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = "rgba(147,197,253,0.18)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= 512; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 0; y <= 256; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(191,219,254,0.55)";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(`${BRAND.name.toUpperCase()}  ELECTRICITY BENCH  -  LOW VOLTAGE ONLY`, 14, 244);
  });

export const batteryLabel = () =>
  make("battery", 512, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#1d4ed8");
    g.addColorStop(1, "#1e3a8a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(0, 186, 512, 24);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 92px sans-serif";
    ctx.fillText("6V", 40, 130);
    ctx.font = "bold 26px sans-serif";
    ctx.fillText("LAB CELL", 200, 80);
    ctx.font = "22px sans-serif";
    ctx.fillText("+  red      -  black", 200, 130);
  });

export const whiteboardTexture = () =>
  make("whiteboard", 1024, 512, (ctx) => {
    ctx.fillStyle = "#fbfdff";
    ctx.fillRect(0, 0, 1024, 512);
    ctx.strokeStyle = "#1e40af";
    ctx.fillStyle = "#1e40af";
    ctx.lineWidth = 6;
    ctx.font = "bold 46px sans-serif";
    ctx.fillText("Closed circuit = complete path", 60, 80);
    // Schematic: battery - switch - bulb loop
    ctx.strokeRect(160, 160, 520, 250);
    ctx.clearRect(380, 150, 60, 20);
    ctx.beginPath();
    ctx.moveTo(380, 160);
    ctx.lineTo(440, 130);
    ctx.stroke();
    ctx.fillStyle = "#fbfdff";
    ctx.beginPath();
    ctx.arc(680, 285, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(650, 255);
    ctx.lineTo(710, 315);
    ctx.moveTo(710, 255);
    ctx.lineTo(650, 315);
    ctx.stroke();
    ctx.fillStyle = "#fbfdff";
    ctx.fillRect(140, 250, 40, 70);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(130, 265);
    ctx.lineTo(190, 265);
    ctx.moveTo(145, 300);
    ctx.lineTo(175, 300);
    ctx.stroke();
    ctx.fillStyle = "#b91c1c";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText("+", 92, 275);
    ctx.fillText("I", 400, 450);
    ctx.fillStyle = "#334155";
    ctx.font = "30px sans-serif";
    ctx.fillText("switch", 360, 110);
    ctx.fillText("bulb", 740, 295);
    ctx.fillText("cell", 40, 340);
    ctx.fillStyle = "#047857";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText("Open switch -> gap -> no current", 560, 470);
  });

export const posterTexture = () =>
  make("poster", 512, 720, (ctx) => {
    ctx.fillStyle = "#eef6ff";
    ctx.fillRect(0, 0, 512, 720);
    ctx.fillStyle = "#0f1b2d";
    ctx.font = "bold 44px sans-serif";
    ctx.fillText("LAB SAFETY", 120, 80);
    ctx.font = "26px sans-serif";
    const lines = ["1. Low voltage only", "2. Never touch mains", "3. Check every wire", "4. Predict, then test", "5. Explain your result"];
    lines.forEach((l, i) => ctx.fillText(l, 60, 170 + i * 80));
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(0, 660, 512, 60);
  });
