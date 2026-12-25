import { useEffect, useRef, useState } from "react";
import { Rotate3d, Box as BoxIcon, Snowflake } from "lucide-react";

export type NexusThreeMode = "dual_showcase" | "cold_radar" | "box_inspector";

interface NexusThreeCanvasProps {
  mode: NexusThreeMode;
  frozenEligible?: boolean;
  pincode?: string;
  /** Optional product name for box aspect ratio inference in box_inspector */
  productName?: string;
  /** Toggle box lid open animation */
  lidOpen?: boolean;
  hintPosition?: "top-right" | "bottom-right";
  className?: string;
}

function parseBoxDimensions(name?: string): [number, number, number] {
  if (!name) return [1.5, 0.34, 1.5];
  const lower = name.toLowerCase();
  const dimMatch = lower.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/);
  if (dimMatch) {
    const w = Math.max(6, Math.min(18, Number(dimMatch[1])));
    const d = Math.max(6, Math.min(18, Number(dimMatch[2])));
    const scale = 1.65 / Math.max(w, d);
    return [w * scale, 0.36, d * scale];
  }
  if (lower.includes("cup") || lower.includes("glass")) {
    return [0.95, 1.25, 0.95];
  }
  if (lower.includes("container") || lower.includes("tub") || lower.includes("bowl")) {
    return [1.25, 0.72, 1.25];
  }
  if (lower.includes("burger")) {
    return [1.15, 0.62, 1.15];
  }
  return [1.55, 0.35, 1.55];
}

export function NexusThreeCanvas({
  mode,
  frozenEligible = true,
  pincode = "516269",
  productName,
  lidOpen = false,
  hintPosition = "top-right",
  className = "",
}: NexusThreeCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const lidOpenRef = useRef(lidOpen);
  lidOpenRef.current = lidOpen;

  const [webglReady, setWebglReady] = useState(true);
  const [interacted, setInteracted] = useState(false);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    let disposed = false;
    let rafId = 0;
    let cleanupFns: Array<() => void> = [];

    async function initScene() {
      const THREE = await import("three");
      if (disposed || !container) return;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "default",
          precision: "mediump",
        });
      } catch {
        setWebglReady(false);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(dpr);
      renderer.setSize(container.clientWidth || 320, container.clientHeight || 220, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const domEl = renderer.domElement;
      const onContextLost = (e: Event) => {
        e.preventDefault();
        setWebglReady(false);
      };
      domEl.addEventListener("webglcontextlost", onContextLost);
      domEl.style.width = "100%";
      domEl.style.height = "100%";
      domEl.style.maxWidth = "100%";
      domEl.style.display = "block";
      domEl.style.touchAction = "none";
      container.innerHTML = "";
      container.appendChild(domEl);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(
        38,
        (container.clientWidth || 320) / (container.clientHeight || 220),
        0.1,
        50,
      );
      camera.position.set(0, 1.15, 4.95);
      camera.lookAt(0, 0, 0);

      // Studio lighting setup (Obsidian gold + cryo cyan rim lighting)
      const ambientLight = new THREE.AmbientLight(0xffffff, 1.15);
      scene.add(ambientLight);

      const goldKeyLight = new THREE.DirectionalLight(0xf6d365, 2.1);
      goldKeyLight.position.set(3.5, 4.5, 3.2);
      scene.add(goldKeyLight);

      const cryoRimLight = new THREE.DirectionalLight(0x38bdf8, 1.55);
      cryoRimLight.position.set(-4.0, -1.2, 2.5);
      scene.add(cryoRimLight);

      const underFill = new THREE.PointLight(0xe5b842, 0.8, 12);
      underFill.position.set(0, -2.5, 1.5);
      scene.add(underFill);

      // Shared procedural textures for clean cleanup
      const disposableGeoms: Array<{ dispose: () => void }> = [];
      const disposableMats: Array<{ dispose: () => void }> = [];
      const disposableTexs: Array<{ dispose: () => void }> = [];

      // Create corrugated kraft canvas texture
      const kraftCanvas = document.createElement("canvas");
      kraftCanvas.width = 256;
      kraftCanvas.height = 256;
      const kctx = kraftCanvas.getContext("2d");
      if (kctx) {
        kctx.fillStyle = "#B88954";
        kctx.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 256; y += 6) {
          kctx.fillStyle = y % 12 === 0 ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.04)";
          kctx.fillRect(0, y, 256, 3);
        }
        // Subtle RAIS geometric monogram crest on box top
        kctx.strokeStyle = "#E5B842";
        kctx.lineWidth = 4;
        kctx.strokeRect(18, 18, 220, 220);
        kctx.fillStyle = "#070A11";
        kctx.font = "bold 36px sans-serif";
        kctx.textAlign = "center";
        kctx.textBaseline = "middle";
        kctx.fillText("RAIS", 128, 122);
        kctx.fillStyle = "#E5B842";
        kctx.font = "bold 12px monospace";
        kctx.fillText("COMMERCIAL", 128, 154);
      }
      const kraftTex = new THREE.CanvasTexture(kraftCanvas);
      kraftTex.colorSpace = THREE.SRGBColorSpace;
      disposableTexs.push(kraftTex);

      const kraftSideMat = new THREE.MeshLambertMaterial({
        color: 0xc2935e,
      });
      const kraftTopMat = new THREE.MeshLambertMaterial({
        map: kraftTex,
      });
      const goldWireMat = new THREE.LineBasicMaterial({
        color: 0xe5b842,
        transparent: true,
        opacity: 0.55,
      });
      const frostMat = new THREE.MeshLambertMaterial({
        color: 0x38bdf8,
        emissive: 0x075985,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.86,
      });
      disposableMats.push(kraftSideMat, kraftTopMat, goldWireMat, frostMat);

      const rootGroup = new THREE.Group();
      scene.add(rootGroup);

      let boxLidPivot: import("three").Group | null = null;
      let cryoOrbGroup: import("three").Group | null = null;
      let radarPulseRing: import("three").Mesh | null = null;
      let radarBeads: Array<{
        mesh: import("three").Mesh;
        curve: import("three").QuadraticBezierCurve3;
        offset: number;
      }> = [];

      if (mode === "dual_showcase" || mode === "box_inspector") {
        const [bw, bh, bd] =
          mode === "box_inspector"
            ? parseBoxDimensions(productName)
            : [1.55, 0.34, 1.55];

        const boxGroup = new THREE.Group();
        // Base tray
        const baseGeo = new THREE.BoxGeometry(bw, bh * 0.72, bd);
        const trayInsertGeo = new THREE.BoxGeometry(bw * 0.9, bh * 0.08, bd * 0.9);
        const trayInsertMat = new THREE.MeshLambertMaterial({
          color: 0xe5b842,
          emissive: 0x3b2a06,
          emissiveIntensity: 0.45,
        });
        disposableGeoms.push(baseGeo, trayInsertGeo);
        disposableMats.push(trayInsertMat);
        const baseMesh = new THREE.Mesh(baseGeo, kraftSideMat);
        baseMesh.position.y = -bh * 0.14;
        const trayInsertMesh = new THREE.Mesh(trayInsertGeo, trayInsertMat);
        trayInsertMesh.position.y = bh * 0.21;
        boxGroup.add(baseMesh, trayInsertMesh);

        // Hinged top lid
        boxLidPivot = new THREE.Group();
        boxLidPivot.position.set(0, bh * 0.22, -bd * 0.49);
        const lidGeo = new THREE.BoxGeometry(bw * 1.02, bh * 0.32, bd * 1.02);
        disposableGeoms.push(lidGeo);
        const lidMats = [
          kraftSideMat,
          kraftSideMat,
          kraftTopMat,
          kraftSideMat,
          kraftSideMat,
          kraftSideMat,
        ];
        const lidMesh = new THREE.Mesh(lidGeo, lidMats);
        lidMesh.position.set(0, bh * 0.14, bd * 0.49);
        boxLidPivot.add(lidMesh);

        const lidEdgesGeo = new THREE.EdgesGeometry(lidGeo);
        disposableGeoms.push(lidEdgesGeo);
        const lidWire = new THREE.LineSegments(lidEdgesGeo, goldWireMat);
        lidWire.position.copy(lidMesh.position);
        boxLidPivot.add(lidWire);
        boxGroup.add(boxLidPivot);

        // Subtle pedestal wireframe ring underneath box
        const ringGeo = new THREE.TorusGeometry(Math.max(bw, bd) * 0.72, 0.012, 12, 72);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xe5b842,
          transparent: true,
          opacity: 0.45,
        });
        disposableGeoms.push(ringGeo);
        disposableMats.push(ringMat);
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI / 2;
        ringMesh.position.y = -bh * 0.7;
        boxGroup.add(ringMesh);

        if (mode === "dual_showcase") {
          boxGroup.position.set(-0.22, -0.08, 0);
          boxGroup.rotation.set(0.32, -0.45, 0.05);

          // Precision frosted commercial tray paired cleanly beside the carton (no spiky wireframe)
          cryoOrbGroup = new THREE.Group();
          cryoOrbGroup.position.set(0.98, 0.08, 0.16);

          const trayGeo = new THREE.BoxGeometry(0.72, 0.34, 0.56);
          const sleeveGeo = new THREE.BoxGeometry(0.74, 0.14, 0.58);
          const sleeveMat = new THREE.MeshLambertMaterial({
            color: frozenEligible ? 0x0284c7 : 0xe5b842,
            transparent: true,
            opacity: 0.9,
          });
          disposableGeoms.push(trayGeo, sleeveGeo);
          disposableMats.push(sleeveMat);

          const trayMesh = new THREE.Mesh(trayGeo, frostMat);
          const sleeveMesh = new THREE.Mesh(sleeveGeo, sleeveMat);
          sleeveMesh.position.y = 0.02;
          cryoOrbGroup.add(trayMesh, sleeveMesh);
          cryoOrbGroup.rotation.set(0.24, 0.38, -0.05);
          rootGroup.add(cryoOrbGroup);
        } else {
          boxGroup.position.set(0, -0.04, 0);
          boxGroup.rotation.set(0.34, -0.52, 0.04);
        }

        rootGroup.add(boxGroup);
      } else if (mode === "cold_radar") {
        // 3D Spatial Wireframe Logistics Globe + 50 km Cold Dome + Pan-India Arcs
        const globeGroup = new THREE.Group();

        const sphereGeo = new THREE.IcosahedronGeometry(1.18, 2);
        const sphereMat = new THREE.MeshBasicMaterial({
          color: 0x1e293b,
          wireframe: true,
          transparent: true,
          opacity: 0.65,
        });
        const coreGeo = new THREE.SphereGeometry(1.14, 24, 24);
        const coreMat = new THREE.MeshLambertMaterial({
          color: 0x091120,
          transparent: true,
          opacity: 0.88,
        });
        disposableGeoms.push(sphereGeo, coreGeo);
        disposableMats.push(sphereMat, coreMat);

        globeGroup.add(new THREE.Mesh(coreGeo, coreMat), new THREE.Mesh(sphereGeo, sphereMat));

        // Rayachoty Origin Node (Front surface)
        const originPos = new THREE.Vector3(0.0, 0.25, 1.17);
        const beaconGeo = new THREE.SphereGeometry(0.075, 16, 16);
        const beaconMat = new THREE.MeshBasicMaterial({
          color: frozenEligible ? 0x38bdf8 : 0xe5b842,
        });
        disposableGeoms.push(beaconGeo);
        disposableMats.push(beaconMat);
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.copy(originPos);
        globeGroup.add(beacon);

        // Pulsing 50 km Cryo Geofence Ring
        const pulseGeo = new THREE.RingGeometry(0.16, 0.24, 36);
        const pulseMat = new THREE.MeshBasicMaterial({
          color: frozenEligible ? 0x38bdf8 : 0xe5b842,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
        });
        disposableGeoms.push(pulseGeo);
        disposableMats.push(pulseMat);
        radarPulseRing = new THREE.Mesh(pulseGeo, pulseMat);
        radarPulseRing.position.copy(originPos).multiplyScalar(1.03);
        radarPulseRing.lookAt(originPos.clone().multiplyScalar(2));
        globeGroup.add(radarPulseRing);

        // Pan-India Courier Delivery Arcs radiating from Rayachoty
        const targets = [
          new THREE.Vector3(-0.78, 0.74, 0.52), // Delhi NCR
          new THREE.Vector3(-0.88, 0.12, 0.78), // Mumbai / Pune
          new THREE.Vector3(0.86, 0.45, 0.68),  // Kolkata / East
          new THREE.Vector3(0.18, -0.78, 0.88), // Bengaluru / Chennai South
        ];
        const arcLineMat = new THREE.LineBasicMaterial({
          color: 0xe5b842,
          transparent: true,
          opacity: 0.5,
        });
        const beadGeo = new THREE.SphereGeometry(0.036, 8, 8);
        const beadMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        disposableMats.push(arcLineMat, beadMat);
        disposableGeoms.push(beadGeo);

        targets.forEach((end, i) => {
          const mid = originPos
            .clone()
            .add(end)
            .multiplyScalar(0.5)
            .normalize()
            .multiplyScalar(1.75);
          const curve = new THREE.QuadraticBezierCurve3(originPos, mid, end);
          const pts = curve.getPoints(32);
          const arcGeo = new THREE.BufferGeometry().setFromPoints(pts);
          disposableGeoms.push(arcGeo);
          globeGroup.add(new THREE.Line(arcGeo, arcLineMat));

          const bead = new THREE.Mesh(beadGeo, beadMat);
          globeGroup.add(bead);
          radarBeads.push({ mesh: bead, curve, offset: i * 0.25 });
        });

        globeGroup.rotation.y = -0.22;
        rootGroup.add(globeGroup);
      }

      // Ambient spatial particles
      const pCount = 55;
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pPos[i * 3] = (Math.random() - 0.5) * 6.4;
        pPos[i * 3 + 1] = (Math.random() - 0.5) * 3.8;
        pPos[i * 3 + 2] = (Math.random() - 0.5) * 3.2 - 0.5;
      }
      const particlesGeo = new THREE.BufferGeometry();
      particlesGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
      const particlesMat = new THREE.PointsMaterial({
        color: mode === "cold_radar" ? 0x38bdf8 : 0xe5b842,
        size: 0.038,
        transparent: true,
        opacity: 0.55,
      });
      disposableGeoms.push(particlesGeo);
      disposableMats.push(particlesMat);
      const particles = new THREE.Points(particlesGeo, particlesMat);
      scene.add(particles);

      // Interactive Touch & Pointer Orbit with Smooth Inertia
      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      let velY = 0.0045;
      let velX = 0;

      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        velX = 0;
        velY = 0;
        setInteracted(true);
        domEl.setPointerCapture?.(e.pointerId);
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        rootGroup.rotation.y += dx * 0.011;
        rootGroup.rotation.x = Math.max(
          -0.55,
          Math.min(0.65, rootGroup.rotation.x + dy * 0.008),
        );
        velY = dx * 0.004;
        velX = dy * 0.002;
      };
      const onPointerUp = (e: PointerEvent) => {
        dragging = false;
        domEl.releasePointerCapture?.(e.pointerId);
      };

      domEl.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);

      let resizeRaf = 0;
      const handleResize = () => {
        cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
          if (!container || disposed) return;
          const w = container.clientWidth || 320;
          const h = container.clientHeight || 220;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        });
      };
      const resizeObs = new ResizeObserver(handleResize);
      resizeObs.observe(container);

      let isVisible = true;
      const visObserver = new IntersectionObserver(
        (entries) => {
          const visible = entries[0]?.isIntersecting ?? true;
          isVisible = visible;
        },
        { threshold: 0.05 },
      );
      visObserver.observe(container);

      const glCtx = renderer.getContext();
      const debugExt = glCtx.getExtension("WEBGL_debug_renderer_info");
      const gpuName = debugExt ? String(glCtx.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || "") : "";
      const isSoftwareGpu = /swiftshader|llvmpipe|software/i.test(gpuName);
      const minFrameMs = isSoftwareGpu ? 80 : window.innerWidth < 768 ? 32 : 16;

      let elapsed = 0;
      let lastFrameTime = 0;
      const tick = (now = 0) => {
        if (disposed) return;
        rafId = requestAnimationFrame(tick);
        if (document.hidden || !isVisible) return;
        if (now - lastFrameTime < minFrameMs && lastFrameTime !== 0) return;
        lastFrameTime = now;

        elapsed += 0.022;

        if (!dragging) {
          if (!reducedMotion) {
            rootGroup.rotation.y += velY;
            rootGroup.rotation.x += velX;
            velY = velY * 0.94 + 0.0038 * 0.06;
            velX *= 0.9;
            rootGroup.position.y = Math.sin(elapsed * 1.4) * 0.045;
          }
        }

        if (boxLidPivot) {
          const targetAngle = lidOpenRef.current ? -0.68 : 0;
          boxLidPivot.rotation.x += (targetAngle - boxLidPivot.rotation.x) * 0.14;
        }

        if (cryoOrbGroup && !reducedMotion) {
          cryoOrbGroup.rotation.y += 0.016;
          cryoOrbGroup.rotation.z = Math.sin(elapsed * 1.8) * 0.18;
          cryoOrbGroup.position.y = 0.38 + Math.cos(elapsed * 1.8) * 0.06;
        }

        if (radarPulseRing && !reducedMotion) {
          const cycle = (elapsed * 0.85) % 1;
          const s = 1 + cycle * 2.2;
          radarPulseRing.scale.set(s, s, 1);
          (radarPulseRing.material as import("three").MeshBasicMaterial).opacity =
            0.78 * (1 - cycle);
        }

        if (radarBeads.length > 0 && !reducedMotion) {
          radarBeads.forEach((b) => {
            const t = (elapsed * 0.34 + b.offset) % 1;
            b.mesh.position.copy(b.curve.getPointAt(t));
          });
        }

        if (!reducedMotion) {
          particles.rotation.y = elapsed * 0.04;
        }

        renderer.render(scene, camera);
      };

      tick();

      cleanupFns = [
        () => cancelAnimationFrame(rafId),
        () => cancelAnimationFrame(resizeRaf),
        () => visObserver.disconnect(),
        () => resizeObs.disconnect(),
        () => domEl.removeEventListener("webglcontextlost", onContextLost),
        () => domEl.removeEventListener("pointerdown", onPointerDown),
        () => window.removeEventListener("pointermove", onPointerMove),
        () => window.removeEventListener("pointerup", onPointerUp),
        () => disposableGeoms.forEach((g) => g.dispose()),
        () => disposableMats.forEach((m) => m.dispose()),
        () => disposableTexs.forEach((t) => t.dispose()),
        () => renderer.dispose(),
      ];
    }

    void initScene();

    return () => {
      disposed = true;
      cleanupFns.forEach((fn) => fn());
    };
  }, [mode, frozenEligible, productName]);

  if (!webglReady) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-[22px] border border-white/10 bg-[#080D18] p-6 text-center text-white ${className}`}
      >
        {mode === "cold_radar" ? (
          <Snowflake className="h-10 w-10 text-[#38BDF8] mb-2" />
        ) : (
          <BoxIcon className="h-10 w-10 text-[#E5B842] mb-2" />
        )}
        <div className="font-mono-tech text-xs font-bold text-[#E5B842]">
          {mode === "cold_radar"
            ? `PIN ${pincode} · ${frozenEligible ? "50 KM COLD-CHAIN" : "PAN-INDIA COURIER"}`
            : "3D COMMERCIAL PACKAGING LAB"}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative select-none overflow-hidden ${className}`}>
      <div
        ref={hostRef}
        role="img"
        aria-label={
          mode === "cold_radar"
            ? "Interactive 3D Rayachoty cold-chain and Pan-India logistics globe"
            : "Interactive 3D RAIS commercial packaging model"
        }
        className="h-full w-full max-w-full overflow-hidden cursor-grab active:cursor-grabbing"
      />
      {!interacted && (
        <div
          className={`pointer-events-none absolute inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#05070C]/80 px-2.5 py-0.5 text-[9.5px] font-semibold tracking-wide text-slate-300 backdrop-blur-md ${
            hintPosition === "bottom-right" ? "bottom-4 right-4" : "right-3 top-12"
          }`}
        >
          <Rotate3d className="h-2.5 w-2.5 text-[#E5B842]" />
          <span>Drag 360°</span>
        </div>
      )}
    </div>
  );
}
