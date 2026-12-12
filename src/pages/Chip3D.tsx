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

      <mesh position={[0, pkgY, 0]}>
        <boxGeometry args={[3.8, 0.22, 3.8]} />
        <meshStandardMaterial color="#111827" roughness={0.65} metalness={0.2} />
      </mesh>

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

      <mesh position={[0, subY, 0]}>
        <boxGeometry args={[3.2, 0.14, 3.2]} />
        <meshStandardMaterial color="#14532d" roughness={0.55} metalness={0.15} />
      </mesh>

      <mesh position={[0, dieY, 0]}>
        <boxGeometry args={[2.2, 0.12, 2.2]} />
        <meshStandardMaterial map={dieTex} roughness={0.35} metalness={0.45} />
      </mesh>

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
                <span className="rounded-[6px] bg-[#070B14]/90 border border-white/25 px-1.5 py-0.5 font-mono type-label text-[#EAF2FF]">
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
  const { current, markNotADefect, restoreExcludedDefect } = useRecord();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [exploded, setExploded] = useState(0);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('defects');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(0);
  const [webglFailed, setWebglFailed] = useState<boolean>(() => !hasWebGLSupport());
  const [undoToast, setUndoToast] = useState<{ ruleId: string; label: string } | null>(null);

  useEffect(() => {
    setSelectedIdx(current && current.result.defects.length > 0 ? 0 : null);
  }, [current]);

  if (!current) {
    return (
      <div className="page-shell">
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
    <div className="page-shell">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <span className="type-label">3D Surface Coordinate Projection</span>
          <h1 className="type-page">3D Chip</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="type-meta font-mono tabular text-[#9FB0C9]">{current.id}</span>
          {current.sample && <DemoBadge label="Demo sample" />}
          <StatusBadge status={current.result.status} />
        </div>
      </div>

      <div className="panel flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1">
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
              className={`seg-btn ${displayMode === m.id ? 'seg-btn-active' : ''}`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="exploded-range" className="type-label">
              Exploded
            </label>
            <input
              id="exploded-range"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={exploded}
              onChange={(e) => setExploded(Number(e.target.value))}
              className="w-24 accent-[#00D9FF]"
              aria-label="Exploded view separation"
            />
          </div>
          {!webglFailed && (
            <div className="flex flex-wrap items-center gap-1">
              {(['top', 'side', 'bottom', 'iso'] as CameraPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => applyCameraPreset(p)}
                  className="btn-secondary capitalize"
                >
                  {p === 'iso' ? 'Reset' : p}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        <div className="lg:col-span-8 flex flex-col gap-3">
          <div className={`grid gap-3 ${displayMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
            {displayMode === 'split' && (
              <div className="panel flex flex-col gap-2">
                <span className="type-label">Annotated 2D Capture</span>
                <img
                  src={current.annotated || current.sourceUrl}
                  alt="Annotated 2D inspection"
                  className="w-full rounded-[10px] border border-white/10 max-h-[420px] object-contain bg-[#070B14]"
                />
              </div>
            )}

            <div className="panel-raised !p-0 overflow-hidden">
              {webglFailed ? (
                <div className="p-4 flex flex-col gap-3">
                  <p className="type-body text-[#F59E0B]">
                    WebGL is unavailable in this environment; showing 2D annotated fallback with surface markers.
                  </p>
                  <div className="w-full bg-[#070B14] rounded-[10px] overflow-hidden">
                    <img
                      src={current.annotated || current.sourceUrl}
                      alt="2D fallback surface markers"
                      className="w-full max-h-[420px] object-contain mx-auto"
                    />
                  </div>
                </div>
              ) : (
                <div className="h-[440px] w-full bg-[#070B14]">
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

          <p className="type-meta text-[#7C8DA6] max-w-[65ch]">
            Markers are surface positions: image coordinates are mapped linearly onto the die&apos;s top face. No
            depth or internal structure is inferred from a single image.
          </p>
        </div>

        <div className="lg:col-span-4 flex flex-col gap-3">
          <div className="panel flex flex-col gap-3">
            <span className="type-label">Surface Markers ({defects.length})</span>
            {defects.length === 0 ? (
              <p className="type-body">
                No findings were detected on this capture, so the die surface carries no defect markers.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {defects.map((d, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`seg-btn font-mono ${selectedIdx === idx ? 'seg-btn-active' : ''}`}
                  >
                    #{idx + 1} {classLabel(d.cls)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {selected && selectedIdx !== null && (
            <div className="panel flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="type-label">Marker #{selectedIdx + 1} Detail</span>
                <SeverityBadge severity={selected.severity} />
              </div>

              {current.crops[selectedIdx] && (
                <div className="rounded-[10px] border border-white/10 bg-[#070B14] p-2 flex justify-center">
                  <img
                    src={current.crops[selectedIdx]}
                    alt={`Crop for defect ${selectedIdx + 1}`}
                    className="h-36 w-36 rounded-[6px] object-contain"
                  />
                </div>
              )}

              <div className="hairline flex flex-col gap-2 type-dense font-mono tabular">
                <div className="flex items-baseline gap-3">
                  <span className="w-[120px] shrink-0 text-[#7C8DA6]">Inspection ID</span>
                  <span className="text-[#EAF2FF] break-anywhere">{current.id}</span>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="w-[120px] shrink-0 text-[#7C8DA6]">Class</span>
                  <span className="text-[#EAF2FF]">{classLabel(selected.cls)}</span>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="w-[120px] shrink-0 text-[#7C8DA6]">Strength</span>
                  <span className="text-[#EAF2FF]">{selected.score}/96</span>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="w-[120px] shrink-0 text-[#7C8DA6]">Image coords</span>
                  <span className="text-[#EAF2FF]">
                    ({Math.round(selected.centroid.x)}, {Math.round(selected.centroid.y)}) px
                  </span>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="w-[120px] shrink-0 text-[#7C8DA6]">Bounding size</span>
                  <span className="text-[#EAF2FF]">
                    {selected.bbox.w}×{selected.bbox.h} px
                  </span>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="w-[120px] shrink-0 text-[#7C8DA6]">Area share</span>
                  <span className="text-[#EAF2FF]">{formatPercent(selected.coverage, 3)}</span>
                </div>
                {selected.flags?.includes('luminance-only') && (
                  <div className="type-meta text-[#F59E0B]">
                    brightness edge only, no colour signature
                  </div>
                )}
              </div>

              <div className="hairline flex flex-col gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const ruleId = await markNotADefect(selectedIdx);
                    if (ruleId) {
                      setUndoToast({
                        ruleId,
                        label: `Marked finding #${selectedIdx + 1} (${classLabel(selected.cls)}) as not a defect.`,
                      });
                    }
                  }}
                  className="btn-secondary w-full"
                >
                  Not a defect
                </button>
                {undoToast && (
                  <div className="flex items-center justify-between gap-2 type-meta text-[#EAF2FF]">
                    <span>{undoToast.label}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        const id = undoToast.ruleId;
                        setUndoToast(null);
                        await restoreExcludedDefect(id);
                      }}
                      className="btn-secondary"
                    >
                      Undo
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
