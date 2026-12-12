import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { DemoBadge, SeverityBadge, StatusBadge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import type { DefectItem, SeverityLevel } from '../lib/detector';
import { classLabel, formatPercent } from '../lib/format';
import { useRecord } from '../lib/record';

type DisplayMode = 'original' | 'defects' | 'split';
type CameraPreset = 'iso' | 'top' | 'side' | 'bottom';

function hasWebGLSupport(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

class WebGLErrorBoundary extends Component<
  { children: React.ReactNode; onFail: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(): void {
    this.props.onFail();
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

function markerHex(sev: SeverityLevel): string {
  switch (sev) {
    case 'high':
      return '#EF4444';
    case 'medium':
      return '#F59E0B';
    case 'low':
      return '#FACC15';
    default:
      return '#00D9FF';
  }
}

function createCircuitTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#142033';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 32; i < 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 16);
      ctx.lineTo(i, 496);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, i);
      ctx.lineTo(496, i);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(139, 92, 246, 0.14)';
    ctx.fillRect(48, 48, 180, 180);
    ctx.fillRect(280, 48, 184, 180);
    ctx.fillRect(48, 276, 180, 188);
    ctx.fillRect(280, 276, 184, 188);
    ctx.strokeStyle = 'rgba(234, 242, 255, 0.35)';
    ctx.strokeRect(20, 20, 472, 472);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

const ChipScene: React.FC<{
  exploded: number;
  displayMode: DisplayMode;
  defects: DefectItem[];
  imgW: number;
  imgH: number;
  selectedIdx: number | null;
  onSelectMarker: (idx: number) => void;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}> = ({
  exploded,
  displayMode,
  defects,
  imgW,
  imgH,
  selectedIdx,
  onSelectMarker,
  controlsRef,
}) => {
  const dieTex = useMemo(() => createCircuitTexture(), []);
  const dieY = 0.22 + exploded * 0.9;
  const subY = 0.05;
  const pkgY = -0.14 - exploded * 0.9;

  const pinOffsets = [-1.4, -1.0, -0.6, -0.2, 0.2, 0.6, 1.0, 1.4];

  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight position={[5, 8, 5]} intensity={1.1} />
      <directionalLight position={[-4, -4, -3]} intensity={0.35} />

      {/* Package: dark slab */}
      <mesh position={[0, pkgY, 0]}>
        <boxGeometry args={[3.8, 0.22, 3.8]} />
        <meshStandardMaterial color="#111827" roughness={0.65} metalness={0.2} />
      </mesh>

      {/* Pins along two opposite edges */}
      {pinOffsets.map((z) => (
        <React.Fragment key={z}>
          <mesh position={[-2.08, pkgY, z]}>
            <boxGeometry args={[0.38, 0.08, 0.16]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[2.08, pkgY, z]}>
            <boxGeometry args={[0.38, 0.08, 0.16]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.25} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Substrate: green slab */}
      <mesh position={[0, subY, 0]}>
        <boxGeometry args={[3.2, 0.14, 3.2]} />
        <meshStandardMaterial color="#14532d" roughness={0.55} metalness={0.15} />
      </mesh>

      {/* Die: smaller slab with circuit surface texture */}
      <mesh position={[0, dieY, 0]}>
        <boxGeometry args={[2.2, 0.12, 2.2]} />
        <meshStandardMaterial map={dieTex} roughness={0.35} metalness={0.45} />
      </mesh>

      {/* Surface markers mapped linearly from image coordinates onto the die's top face */}
      {displayMode !== 'original' &&
        defects.map((d, idx) => {
          const u = d.centroid.x / Math.max(1, imgW);
          const v = d.centroid.y / Math.max(1, imgH);
          const x = (u - 0.5) * 2.1;
          const z = (v - 0.5) * 2.1;
          const color = markerHex(d.severity);
          const active = selectedIdx === idx;
          return (
            <group key={idx} position={[x, dieY + 0.1, z]}>
              <mesh
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectMarker(idx);
                }}
              >
                <sphereGeometry args={[active ? 0.085 : 0.06, 16, 16]} />
                <meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 0.7 : 0.25} />
              </mesh>
              <Html center distanceFactor={6} style={{ pointerEvents: 'none' }}>
                <span className="rounded bg-[#070B14]/90 border border-white/25 px-1 py-0.5 font-mono text-[10px] text-[#EAF2FF]">
                  {idx + 1}
                </span>
              </Html>
            </group>
          );
        })}

      <OrbitControls ref={controlsRef as React.RefObject<OrbitControlsImpl>} enableDamping />
    </>
  );
};

export const Chip3D: React.FC = () => {
  const { current } = useRecord();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [exploded, setExploded] = useState(0);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('defects');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(0);
  const [webglFailed, setWebglFailed] = useState<boolean>(() => !hasWebGLSupport());

  useEffect(() => {
    setSelectedIdx(current && current.result.defects.length > 0 ? 0 : null);
  }, [current]);

  if (!current) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8">
        <EmptyState
          title="No current inspection for 3D chip view"
          description="Run an inspection in AI Inspection Studio to map surface findings onto the 3D die surface."
          actionLabel="Go to AI Inspection"
          actionTo="/inspect"
        />
      </div>
    );
  }

  const applyCameraPreset = (preset: CameraPreset) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    ctrl.target.set(0, 0, 0);
    if (preset === 'top') ctrl.object.position.set(0, 5.2, 0.01);
    else if (preset === 'side') ctrl.object.position.set(5.2, 0.8, 0);
    else if (preset === 'bottom') ctrl.object.position.set(0, -5.2, 0.01);
    else ctrl.object.position.set(3.6, 3.3, 3.6);
    ctrl.update();
  };

  const defects = current.result.defects;
  const selected = selectedIdx !== null ? defects[selectedIdx] ?? null : null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow">3D Surface Coordinate Projection</div>
          <h1 className="text-2xl font-semibold text-[#EAF2FF]">3D Chip</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-[#9FB0C9]">{current.id}</span>
          {current.sample && <DemoBadge label="Demo sample" />}
          <StatusBadge status={current.result.status} />
        </div>
      </div>

      {/* Controls Bar */}
      <div className="panel p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'original', label: 'Original model' },
              { id: 'defects', label: 'Defect visualisation' },
              { id: 'split', label: 'Normal vs defective' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setDisplayMode(m.id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                displayMode === m.id ? 'bg-[#00D9FF] text-[#050911]' : 'bg-white/[0.04] text-[#9FB0C9]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">Exploded</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={exploded}
            onChange={(e) => setExploded(Number(e.target.value))}
            className="w-24 accent-[#00D9FF]"
            aria-label="Exploded view separation"
          />
          {!webglFailed && (
            <div className="flex items-center gap-1">
              {(['top', 'side', 'bottom', 'iso'] as CameraPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => applyCameraPreset(p)}
                  className="btn-secondary !px-2.5 !py-1 text-xs capitalize"
                >
                  {p === 'iso' ? 'Reset' : p}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-3">
          <div className={`grid gap-4 ${displayMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
            {displayMode === 'split' && (
              <div className="panel p-3 space-y-2">
                <div className="eyebrow">Annotated 2D Capture</div>
                <img
                  src={current.annotated || current.sourceUrl}
                  alt="Annotated 2D inspection"
                  className="w-full rounded-lg border border-white/10 max-h-[420px] object-contain bg-[#050810]"
                />
              </div>
            )}

            <div className="panel overflow-hidden">
              {webglFailed ? (
                <div className="p-4 space-y-3">
                  <div className="rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#FDE68A]">
                    WebGL is unavailable in this environment; showing 2D annotated fallback with surface markers.
                  </div>
                  <div className="relative inline-block w-full bg-[#050810] rounded-lg overflow-hidden">
                    <img
                      src={current.annotated || current.sourceUrl}
                      alt="2D fallback surface markers"
                      className="w-full max-h-[420px] object-contain mx-auto"
                    />
                  </div>
                </div>
              ) : (
                <div className="h-[440px] w-full bg-[#050810]">
                  <WebGLErrorBoundary onFail={() => setWebglFailed(true)}>
                    <Canvas camera={{ position: [3.6, 3.3, 3.6], fov: 42 }}>
                      <ChipScene
                        exploded={exploded}
                        displayMode={displayMode}
                        defects={defects}
                        imgW={current.width}
                        imgH={current.height}
                        selectedIdx={selectedIdx}
                        onSelectMarker={setSelectedIdx}
                        controlsRef={controlsRef}
                      />
                    </Canvas>
                  </WebGLErrorBoundary>
                </div>
              )}
            </div>
          </div>

          <p className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2.5 text-xs text-[#9FB0C9]">
            Markers are surface positions: image coordinates are mapped linearly onto the die&apos;s top face. No
            depth or internal structure is inferred from a single image.
          </p>
        </div>

        {/* Right: Marker list + Selected marker detail */}
        <div className="lg:col-span-4 space-y-4">
          <div className="panel p-4 space-y-2.5">
            <div className="eyebrow">Surface Markers ({defects.length})</div>
            {defects.length === 0 ? (
              <p className="text-xs text-[#9FB0C9]">
                No findings were detected on this capture, so the die surface carries no defect markers.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {defects.map((d, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${
                      selectedIdx === idx
                        ? 'border-[#00D9FF] bg-[#00D9FF]/15 text-[#EAF2FF]'
                        : 'border-white/10 bg-white/[0.03] text-[#9FB0C9]'
                    }`}
                  >
                    #{idx + 1} {classLabel(d.cls)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {selected && selectedIdx !== null && (
            <div className="panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="eyebrow">Marker #{selectedIdx + 1} Detail</span>
                <SeverityBadge severity={selected.severity} />
              </div>

              {current.crops[selectedIdx] && (
                <div className="rounded-lg border border-white/10 bg-[#050810] p-2 flex justify-center">
                  <img
                    src={current.crops[selectedIdx]}
                    alt={`Crop for defect ${selectedIdx + 1}`}
                    className="h-36 w-36 rounded object-contain"
                  />
                </div>
              )}

              <div className="space-y-1.5 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-[#6B7D99]">Inspection ID</span>
                  <span className="text-[#EAF2FF]">{current.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7D99]">Class</span>
                  <span className="text-[#EAF2FF]">{classLabel(selected.cls)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7D99]">Relative strength</span>
                  <span className="text-[#00D9FF]">{selected.score}/96</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7D99]">Image coordinates</span>
                  <span className="text-[#EAF2FF]">
                    ({Math.round(selected.centroid.x)}, {Math.round(selected.centroid.y)}) px
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7D99]">Bounding size</span>
                  <span className="text-[#EAF2FF]">
                    {selected.bbox.w}×{selected.bbox.h} px
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7D99]">Area share</span>
                  <span className="text-[#EAF2FF]">{formatPercent(selected.coverage, 3)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
