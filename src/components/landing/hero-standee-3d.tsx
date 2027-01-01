"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import QRCode from "qrcode";

function createRoundedRectShape(width: number, height: number, radius: number) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function createStandeeFrontTexture(
  url: string,
  maxAnisotropy: number
): Promise<THREE.CanvasTexture> {
  // 1536 x 2040 (<= 2048 GPU-safe cap across all WebGL/ANGLE drivers)
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 2040;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(1.5, 1.5);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Clean white porcelain card background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 1024, 1360);

  // Dark blue-black header band
  ctx.fillStyle = "#161B26";
  ctx.fillRect(0, 0, 1024, 320);

  // Berry-magenta precision rule beneath header
  ctx.fillStyle = "#9D174D";
  ctx.fillRect(0, 320, 1024, 14);

  // Pill badge in header
  drawRoundedRect(ctx, 362, 68, 300, 52, 26);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#F8FAFC";
  ctx.font = '600 24px "Hanken Grotesk", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("CLINIC REGISTER", 512, 95);

  // Clinic title
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 58px "Hanken Grotesk", "Segoe UI", system-ui, sans-serif';
  ctx.fillText("Sahyadri Care Clinic", 512, 185);

  // Location line
  ctx.fillStyle = "rgba(226,232,240,0.92)";
  ctx.font = '500 28px "IBM Plex Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText("Kothrud, Pune · Maharashtra", 512, 250);

  // Scan heading
  ctx.fillStyle = "#0F172A";
  ctx.font = '600 36px "Hanken Grotesk", "Segoe UI", system-ui, sans-serif';
  ctx.fillText("Scan for Standard Rate List", 512, 408);

  // Crisp Marathi subtitle
  ctx.fillStyle = "#334155";
  ctx.font = '500 26px "Noto Sans Devanagari", "Segoe UI", sans-serif';
  ctx.fillText("दरपत्रक व नोंदणी तपशील पाहण्यासाठी स्कॅन करा", 512, 462);

  // QR frame card
  drawRoundedRect(ctx, 212, 514, 600, 600, 32);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Render QR at full 1040px hi-res for razor-sharp edges
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, url, {
    width: 1040,
    margin: 1,
    errorCorrectionLevel: "H",
    color: { dark: "#0F172A", light: "#FFFFFF" },
  });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrCanvas, 252, 554, 520, 520);
  ctx.imageSmoothingEnabled = true;

  // URL pill
  drawRoundedRect(ctx, 252, 1152, 520, 58, 29);
  ctx.fillStyle = "#F1F5F9";
  ctx.fill();
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#0F172A";
  ctx.font = '500 26px "IBM Plex Mono", Consolas, monospace';
  ctx.fillText("medqr.in/demo-clinic", 512, 1182);

  // Bottom licence divider
  ctx.fillStyle = "#CBD5E1";
  ctx.fillRect(92, 1244, 840, 2);

  ctx.fillStyle = "#1E293B";
  ctx.font = '600 25px "IBM Plex Sans", "Segoe UI", sans-serif';
  ctx.fillText("Reg. No. MH/PN/BNR/2024/04812", 512, 1288);

  ctx.fillStyle = "#9D174D";
  ctx.font = '600 21px "Hanken Grotesk", "Segoe UI", sans-serif';
  ctx.fillText("Powered by MedQR Compliance", 512, 1326);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createStandeeBackTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1360;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);

  ctx.fillStyle = "#1A202E";
  ctx.fillRect(0, 0, 512, 680);

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 440, 608);

  ctx.fillStyle = "#9D174D";
  drawRoundedRect(ctx, 216, 260, 80, 80, 18);
  ctx.fill();

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 4;
  ctx.strokeRect(236, 280, 16, 16);
  ctx.strokeRect(260, 280, 16, 16);
  ctx.strokeRect(236, 304, 16, 16);
  ctx.beginPath();
  ctx.moveTo(268, 304);
  ctx.lineTo(268, 320);
  ctx.moveTo(260, 312);
  ctx.lineTo(276, 312);
  ctx.stroke();

  ctx.fillStyle = "#F8FAFC";
  ctx.font = '600 32px "Hanken Grotesk", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("MedQR", 256, 386);

  ctx.fillStyle = "rgba(226,232,240,0.72)";
  ctx.font = '400 18px "IBM Plex Sans", system-ui, sans-serif';
  ctx.fillText("Verified Compliance Standee", 256, 420);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createFloatingCardTexture(
  {
    tag,
    title,
    value,
    accent,
    dotColor,
  }: {
    tag: string;
    title: string;
    value: string;
    accent?: boolean;
    dotColor: string;
  },
  maxAnisotropy: number
): THREE.CanvasTexture {
  // 2x Retina resolution (1280 x 480)
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 480;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);

  ctx.clearRect(0, 0, 640, 240);
  drawRoundedRect(ctx, 10, 10, 620, 220, 32);
  ctx.fillStyle = accent ? "#161B26" : "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = accent ? "#9D174D" : "#CBD5E1";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Status dot
  ctx.beginPath();
  ctx.arc(54, 66, 10, 0, Math.PI * 2);
  ctx.fillStyle = dotColor;
  ctx.fill();

  // Tag
  ctx.fillStyle = accent ? "#E2E8F0" : "#475569";
  ctx.font = '500 25px "IBM Plex Sans", "Noto Sans Devanagari", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(tag, 78, 66);

  // Title
  ctx.fillStyle = accent ? "#FFFFFF" : "#0F172A";
  ctx.font = '600 40px "Hanken Grotesk", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(title, 44, 134);

  // Value
  ctx.fillStyle = accent ? "#F472B6" : "#9D174D";
  ctx.font = '600 36px "IBM Plex Mono", Consolas, monospace';
  ctx.fillText(value, 44, 188);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(256, 256, 18, 256, 256, 230);
  grad.addColorStop(0, "rgba(15, 23, 42, 0.28)");
  grad.addColorStop(0.5, "rgba(15, 23, 42, 0.10)");
  grad.addColorStop(1, "rgba(15, 23, 42, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

export function HeroStandee3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 480;
    const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    const computeCameraZ = (aspect: number) => {
      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const tanHalf = Math.tan(vFov / 2);
      const distV = 2.55 / tanHalf;
      const distH = 3.35 / (tanHalf * Math.max(aspect, 0.4));
      return Math.max(distV, distH);
    };
    camera.position.set(0, 0.15, computeCameraZ(width / height));
    camera.lookAt(0, -0.05, 0);

    // Three-point studio lighting
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(4.5, 6.5, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbe185d, 0.9);
    rimLight.position.set(-5.0, 2.5, -3.0);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    fillLight.position.set(-3.5, -1.0, 4.0);
    scene.add(fillLight);

    // Main hero assembly
    const assembly = new THREE.Group();
    assembly.position.set(0, -0.05, 0);
    scene.add(assembly);

    const disposableGeometries: THREE.BufferGeometry[] = [];
    const disposableMaterials: THREE.Material[] = [];
    const disposableTextures: THREE.Texture[] = [];

    // 1. Standee upright slab (extruded rounded acrylic/slate body)
    const bodyShape = createRoundedRectShape(2.52, 3.34, 0.14);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.028,
      bevelSegments: 4,
    });
    bodyGeo.center();
    disposableGeometries.push(bodyGeo);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e2534,
      metalness: 0.38,
      roughness: 0.32,
      clearcoat: 0.7,
      clearcoatRoughness: 0.2,
    });
    disposableMaterials.push(bodyMat);

    const standeeGroup = new THREE.Group();
    standeeGroup.rotation.x = -0.08;
    assembly.add(standeeGroup);

    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    standeeGroup.add(bodyMesh);

    // 2. Front face plane (unlit crisp texture with real initial canvas so USE_MAP compiles on frame 0)
    const frontGeo = new THREE.PlaneGeometry(2.38, 3.16);
    disposableGeometries.push(frontGeo);
    const placeholderCanvas = document.createElement("canvas");
    placeholderCanvas.width = 4;
    placeholderCanvas.height = 4;
    const pCtx = placeholderCanvas.getContext("2d")!;
    pCtx.fillStyle = "#FFFFFF";
    pCtx.fillRect(0, 0, 4, 4);
    const placeholderTex = new THREE.CanvasTexture(placeholderCanvas);
    placeholderTex.colorSpace = THREE.SRGBColorSpace;
    disposableTextures.push(placeholderTex);

    const frontMat = new THREE.MeshBasicMaterial({
      map: placeholderTex,
      color: 0xffffff,
      toneMapped: false,
    });
    disposableMaterials.push(frontMat);
    const frontMesh = new THREE.Mesh(frontGeo, frontMat);
    frontMesh.position.z = 0.091;
    standeeGroup.add(frontMesh);

    // 3. Back face plane
    const backGeo = new THREE.PlaneGeometry(2.38, 3.16);
    disposableGeometries.push(backGeo);
    const backTex = createStandeeBackTexture(maxAnisotropy);
    disposableTextures.push(backTex);
    const backMat = new THREE.MeshBasicMaterial({
      map: backTex,
      toneMapped: false,
    });
    disposableMaterials.push(backMat);
    const backMesh = new THREE.Mesh(backGeo, backMat);
    backMesh.rotation.y = Math.PI;
    backMesh.position.z = -0.091;
    standeeGroup.add(backMesh);

    // 4. Weighted anodized base pedestal
    const baseShape = createRoundedRectShape(2.92, 0.92, 0.16);
    const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 4,
    });
    baseGeo.center();
    disposableGeometries.push(baseGeo);

    const baseMat = new THREE.MeshPhysicalMaterial({
      color: 0x161b26,
      metalness: 0.55,
      roughness: 0.28,
      clearcoat: 0.5,
    });
    disposableMaterials.push(baseMat);

    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.rotation.x = Math.PI / 2;
    baseMesh.position.set(0, -1.72, 0.08);
    assembly.add(baseMesh);

    // Thin berry-magenta accent bar inlaid along front of base
    const trimGeo = new THREE.BoxGeometry(2.36, 0.032, 0.032);
    disposableGeometries.push(trimGeo);
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x9d174d,
      metalness: 0.3,
      roughness: 0.35,
      emissive: 0x500724,
      emissiveIntensity: 0.25,
    });
    disposableMaterials.push(trimMat);
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.set(0, -1.66, 0.56);
    assembly.add(trimMesh);

    // 5. Architectural halo ring strictly behind standee & cards (never intersects)
    const ringGeo = new THREE.TorusGeometry(2.05, 0.014, 16, 96);
    disposableGeometries.push(ringGeo);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.65,
      roughness: 0.3,
      transparent: true,
      opacity: 0.35,
    });
    disposableMaterials.push(ringMat);
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.set(0, 0, 0);
    ringMesh.position.set(0, 0.05, -1.25);
    assembly.add(ringMesh);

    // 6. Soft contact shadow on floor
    const shadowGeo = new THREE.PlaneGeometry(5.6, 3.2);
    disposableGeometries.push(shadowGeo);
    const shadowTex = createContactShadowTexture();
    disposableTextures.push(shadowTex);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    disposableMaterials.push(shadowMat);
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -1.85, 0.05);
    assembly.add(shadowMesh);

    // 7. Three floating compliance plates orbiting in depth
    const floatCards: Array<{
      mesh: THREE.Mesh;
      basePos: THREE.Vector3;
      phase: number;
      amp: number;
      baseRot: THREE.Euler;
    }> = [];

    const cardSpecs = [
      {
        tag: "English rate card",
        title: "General OPD Visit",
        value: "₹400.00",
        dotColor: "#9D174D",
        accent: false,
        pos: new THREE.Vector3(-2.16, 0.62, 0.42),
        rot: new THREE.Euler(0.03, 0.22, -0.02),
        phase: 0,
        amp: 0.075,
      },
      {
        tag: "मराठी दरपत्रक",
        title: "संपूर्ण रक्त तपासणी",
        value: "₹350.00",
        dotColor: "#15803D",
        accent: false,
        pos: new THREE.Vector3(2.14, -0.55, 0.48),
        rot: new THREE.Euler(-0.03, -0.2, 0.015),
        phase: 2.1,
        amp: 0.08,
      },
      {
        tag: "Pharmacy stock",
        title: "Dolo 650 · 15 Tabs",
        value: "In Stock",
        dotColor: "#34D399",
        accent: true,
        pos: new THREE.Vector3(2.16, 0.78, 0.28),
        rot: new THREE.Euler(0.02, -0.18, -0.015),
        phase: 4.2,
        amp: 0.07,
      },
    ];

    const cardGeo = new THREE.PlaneGeometry(1.64, 0.61);
    disposableGeometries.push(cardGeo);

    const renderFloatingCards = () => {
      floatCards.forEach(({ mesh }, idx) => {
        const tex = createFloatingCardTexture(cardSpecs[idx], maxAnisotropy);
        const oldMap = (mesh.material as THREE.MeshBasicMaterial).map;
        (mesh.material as THREE.MeshBasicMaterial).map = tex;
        (mesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
        disposableTextures.push(tex);
        if (oldMap) oldMap.dispose();
      });
    };

    for (const spec of cardSpecs) {
      const tex = createFloatingCardTexture(spec, maxAnisotropy);
      disposableTextures.push(tex);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        toneMapped: false,
        side: THREE.DoubleSide,
      });
      disposableMaterials.push(mat);
      const mesh = new THREE.Mesh(cardGeo, mat);
      mesh.position.copy(spec.pos);
      mesh.rotation.copy(spec.rot);
      assembly.add(mesh);
      floatCards.push({
        mesh,
        basePos: spec.pos,
        phase: spec.phase,
        amp: spec.amp,
        baseRot: spec.rot,
      });
    }

    // Generate crisp hi-res QR texture (and redraw after web fonts load)
    let cancelled = false;
    const qrUrl = `${window.location.origin}/demo-clinic`;
    const loadStandeeTexture = async () => {
      try {
        if (document.fonts?.ready) {
          await document.fonts.ready;
        }
      } catch {
        // Proceed with available fonts.
      }
      if (cancelled) return;
      renderFloatingCards();
      const tex = await createStandeeFrontTexture(qrUrl, maxAnisotropy);
      if (cancelled) {
        tex.dispose();
        return;
      }
      const oldMap = frontMat.map;
      disposableTextures.push(tex);
      frontMat.map = tex;
      frontMat.needsUpdate = true;
      if (oldMap && oldMap !== placeholderTex) oldMap.dispose();
      renderer.render(scene, camera);
    };
    loadStandeeTexture().catch(() => {
      // Keep clean white front face if QR generation unexpectedly fails.
    });

    // Interaction state (pointer parallax + drag-to-orbit)
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let targetRotY = -0.12;
    let targetRotX = 0.03;
    let pointerX = 0;
    let pointerY = 0;
    let currentRotY = -0.12;
    let currentRotX = 0.03;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
      renderer.domElement.style.cursor = "grabbing";
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1;

      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetRotY += dx * 0.008;
      targetRotX = Math.max(-0.35, Math.min(0.45, targetRotX + dy * 0.005));
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture was already released.
      }
      renderer.domElement.style.cursor = "grab";
    };

    renderer.domElement.style.cursor = "grab";
    renderer.domElement.style.touchAction = "pan-y";
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = entry.contentRect.width;
      const h = entry.contentRect.height;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.position.z = computeCameraZ(w / h);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
      renderer.setSize(w, h);
      if (prefersReducedMotion) {
        renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(container);

    // Animation loop
    let rafId = 0;
    const clock = new THREE.Clock();

    const renderFrame = () => {
      const elapsed = clock.getElapsedTime();

      if (!isDragging && !prefersReducedMotion) {
        const gentleY = -0.12 + Math.sin(elapsed * 0.45) * 0.1 + pointerX * 0.12;
        const gentleX = 0.03 + pointerY * 0.06;
        targetRotY += (gentleY - targetRotY) * 0.025;
        targetRotX += (gentleX - targetRotX) * 0.035;
      }

      currentRotY += (targetRotY - currentRotY) * 0.08;
      currentRotX += (targetRotX - currentRotX) * 0.08;
      assembly.rotation.y = currentRotY;
      assembly.rotation.x = currentRotX;

      if (!prefersReducedMotion) {
        assembly.position.y = -0.05 + Math.sin(elapsed * 0.9) * 0.05;
        ringMesh.rotation.z = elapsed * 0.08;
        for (const card of floatCards) {
          card.mesh.position.y =
            card.basePos.y + Math.sin(elapsed * 1.15 + card.phase) * card.amp;
          card.mesh.rotation.z =
            card.baseRot.z + Math.sin(elapsed * 0.7 + card.phase) * 0.018;
        }
      }

      renderer.render(scene, camera);
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-full min-h-[360px] items-center justify-center p-6">
        <div
          className="w-full max-w-xs rounded-2xl bg-[var(--color-sheet)] border border-[var(--color-rule-2)] overflow-hidden"
          style={{
            boxShadow: "var(--shadow-lift)",
            transform: "perspective(1000px) rotateY(-10deg) rotateX(4deg)",
          }}
        >
          <div className="ink-band p-5 text-center">
            <p className="text-xs opacity-75">Clinic register</p>
            <h3 className="text-lg font-semibold mt-1">Sahyadri Care Clinic</h3>
            <p className="text-xs font-mono-num opacity-80 mt-0.5">
              MH/PN/BNR/2024/04812
            </p>
          </div>
          <div className="p-5 text-center space-y-2">
            <p className="text-sm font-medium" style={{ color: "var(--color-ink)" }}>
              Scan for standard rate list
            </p>
            <p className="text-xs font-mono-num" style={{ color: "var(--color-accent)" }}>
              medqr.in/demo-clinic
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center w-full select-none">
      <div
        ref={containerRef}
        className="w-full h-[300px] sm:h-[420px] lg:h-[500px]"
      />
      <p
        className="mt-2 inline-flex items-center rounded-full px-3.5 py-1 text-[11px] font-medium whitespace-nowrap border"
        style={{
          background: "var(--color-sheet)",
          color: "var(--color-ink-2)",
          borderColor: "var(--color-rule-2)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        Drag to inspect
      </p>
    </div>
  );
}
