import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { DetectorOutput } from '../lib/detector';
import { classLabel } from '../lib/format';
import { severityColor } from '../lib/record';

export type ViewerMode = 'original' | 'detection' | 'heatmap' | 'compare';

interface ViewerProps {
  sourceUrl: string | null;
  result: DetectorOutput | null;
  mode: ViewerMode;
  onModeChange: (m: ViewerMode) => void;
  selectedDefectIdx: number | null;
}

export const Viewer: React.FC<ViewerProps> = ({
  sourceUrl,
  result,
  mode,
  onModeChange,
  selectedDefectIdx,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, px: 0, py: 0 });
  const [splitPct, setSplitPct] = useState(50);
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [sourceUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceUrl) return;
    let cancelled = false;
    setRenderError(null);

    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      try {
        const w = result?.width ?? img.naturalWidth;
        const h = result?.height ?? img.naturalHeight;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        if (mode === 'original' || !result) return;

        const drawOverlays = (clipRightX?: number) => {
          ctx.save();
          if (clipRightX !== undefined) {
            ctx.beginPath();
            ctx.rect(clipRightX, 0, w - clipRightX, h);
            ctx.clip();
          }

          if (mode === 'heatmap' || mode === 'compare') {
            const hm = result.heatmap;
            const hmCanvas = document.createElement('canvas');
            hmCanvas.width = hm.width;
            hmCanvas.height = hm.height;
            const hctx = hmCanvas.getContext('2d');
            if (hctx) {
              const idata = new ImageData(new Uint8ClampedArray(hm.data), hm.width, hm.height);
              hctx.putImageData(idata, 0, 0);
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage(hmCanvas, 0, 0, w, h);
            }
          }

          if (mode === 'detection' || mode === 'compare') {
            if (
              result.region.type === 'wafer' &&
              result.region.cx !== undefined &&
              result.region.cy !== undefined &&
              result.region.r !== undefined
            ) {
              ctx.save();
              ctx.strokeStyle = 'rgba(0, 217, 255, 0.3)';
              ctx.lineWidth = 1.5;
              ctx.setLineDash([6, 6]);
              ctx.beginPath();
              ctx.arc(result.region.cx, result.region.cy, 0.9 * result.region.r, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            result.defects.forEach((d, idx) => {
              const isSelected = selectedDefectIdx === idx;
              const color = severityColor(d.severity);
              const pad = 4;
              const x = Math.max(0, d.bbox.x - pad);
              const y = Math.max(0, d.bbox.y - pad);
              const bw = Math.min(w - x, d.bbox.w + pad * 2);
              const bh = Math.min(h - y, d.bbox.h + pad * 2);

              if (isSelected) {
                ctx.fillStyle = 'rgba(0, 217, 255, 0.14)';
                ctx.fillRect(x, y, bw, bh);
              }
              ctx.strokeStyle = isSelected ? '#FFFFFF' : color;
              ctx.lineWidth = isSelected ? 3 : 2;
              ctx.strokeRect(x, y, bw, bh);

              const label = `#${idx + 1} ${classLabel(d.cls)} ${d.score}`;
              ctx.font = '600 12px ui-monospace, SFMono-Regular, monospace';
              const tw = ctx.measureText(label).width;
              const ty = y >= 22 ? y - 20 : y + bh + 2;
              ctx.fillStyle = 'rgba(7, 11, 20, 0.9)';
              ctx.fillRect(x, ty, tw + 10, 18);
              ctx.strokeStyle = color;
              ctx.lineWidth = 1;
              ctx.strokeRect(x, ty, tw + 10, 18);
              ctx.fillStyle = '#EAF2FF';
              ctx.fillText(label, x + 5, ty + 13);
            });
          }

          ctx.restore();
        };

        if (mode === 'compare') {
          const splitX = Math.round((splitPct / 100) * w);
          drawOverlays(splitX);
          ctx.save();
          ctx.strokeStyle = '#00D9FF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(splitX, 0);
          ctx.lineTo(splitX, h);
          ctx.stroke();
          ctx.fillStyle = 'rgba(7, 11, 20, 0.85)';
          ctx.fillRect(8, 10, 74, 20);
          ctx.fillRect(Math.max(90, w - 102), 10, 94, 20);
          ctx.fillStyle = '#EAF2FF';
          ctx.font = '600 11px ui-monospace, monospace';
          ctx.fillText('ORIGINAL', 14, 24);
          ctx.fillText('INSPECTED', Math.max(96, w - 96), 24);
          ctx.restore();
        } else {
          drawOverlays();
        }
      } catch {
        setRenderError('Canvas overlay rendering failed for this image.');
      }
    };
    img.onerror = () => {
      if (!cancelled) setRenderError('Could not load image into canvas viewer.');
    };
    img.src = sourceUrl;

    return () => {
      cancelled = true;
    };
  }, [sourceUrl, result, mode, selectedDefectIdx, splitPct]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setPan({
      x: dragStart.current.px + (e.clientX - dragStart.current.x),
      y: dragStart.current.py + (e.clientY - dragStart.current.y),
    });
  };

  const handlePointerUp = () => setDragging(false);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const modes: { id: ViewerMode; label: string }[] = [
    { id: 'original', label: 'Original' },
    { id: 'detection', label: 'AI detection' },
    { id: 'heatmap', label: 'Heatmap' },
    { id: 'compare', label: 'Compare' },
  ];

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Viewer modes">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                mode === m.id
                  ? 'bg-[#00D9FF] text-[#050911]'
                  : 'bg-white/[0.04] text-[#9FB0C9] hover:text-[#EAF2FF]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            disabled={zoom <= 1}
            className="btn-secondary !px-2 !py-1 text-xs"
            title="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono text-xs text-[#EAF2FF] min-w-[42px] text-center">{zoom.toFixed(1)}×</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(6, Number((z + 0.5).toFixed(1))))}
            disabled={zoom >= 6}
            className="btn-secondary !px-2 !py-1 text-xs"
            title="Zoom in (up to 6x)"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => (z < 2 ? 3 : z < 4 ? 6 : 1))}
            className="btn-secondary !px-2 !py-1 text-xs"
            title="Cycle zoom preset"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="btn-secondary !px-2 !py-1 text-xs"
            title="Reset zoom and pan"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {mode === 'compare' && (
        <div className="flex items-center gap-3 border-b border-white/10 bg-[#0D1422] px-3 py-2">
          <span className="eyebrow shrink-0">Split</span>
          <input
            type="range"
            min={5}
            max={95}
            value={splitPct}
            onChange={(e) => setSplitPct(Number(e.target.value))}
            className="w-full accent-[#00D9FF]"
            aria-label="Compare split position"
          />
          <span className="font-mono text-xs text-[#9FB0C9] w-10 text-right">{splitPct}%</span>
        </div>
      )}

      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={`relative flex min-h-[320px] sm:min-h-[440px] items-center justify-center overflow-hidden bg-[#050810] p-2 ${
          zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        {renderError ? (
          <div className="p-6 text-center text-sm text-[#EF4444]">{renderError}</div>
        ) : !sourceUrl ? (
          <div className="p-6 text-center text-sm text-[#6B7D99]">
            Load a sample or upload a wafer/component image to inspect.
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="max-h-[520px] max-w-full rounded-lg transition-transform duration-75"
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-3 py-2 font-mono text-[11px] text-[#6B7D99]">
        <span>{zoom > 1 ? 'Drag canvas to pan' : 'Zoom in (1x-6x) to pan'}</span>
        {result && (
          <span>
            Working size: {result.width}×{result.height}px | Region: {result.region.type}
          </span>
        )}
      </div>
    </div>
  );
};
