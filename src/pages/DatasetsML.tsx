import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, Play, Cpu } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { Kpi } from '../components/Kpi';
import {
  addImageToDataset,
  listDatasetImages,
  listDatasets,
  listMlInspectionResults,
  listModelVersions,
  listTrainingRuns,
  saveMlInspectionResult,
  saveModelVersion,
  saveTrainingRun,
  type DatasetImageRecord,
  type DatasetRecord,
  type DatasetSplit,
  type MlInspectionRecord,
  type ModelVersionRecord,
  type TrainingEpochLog,
  type TrainingRunRecord,
} from '../lib/mlDb';
import { inferAnomalyHeatmap, trainNormalAnomalyAutoencoder, type AnomalyInferenceResult } from '../lib/mlTrainer';
import { loadImageElement, useRecord } from '../lib/record';

export const DatasetsML: React.FC = () => {
  const { current } = useRecord();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const aiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cvCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [images, setImages] = useState<DatasetImageRecord[]>([]);
  const [models, setModels] = useState<ModelVersionRecord[]>([]);
  const [runs, setRuns] = useState<TrainingRunRecord[]>([]);
  const [inspections, setInspections] = useState<MlInspectionRecord[]>([]);

  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('ds-bundled-wafer-surface');
  const [uploadSplit, setUploadSplit] = useState<DatasetSplit>('train');
  const [uploadLabel, setUploadLabel] = useState<string>('normal');
  const [uploadMsg, setUploadMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [epochs, setEpochs] = useState<number>(12);
  const [learningRate, setLearningRate] = useState<number>(0.05);
  const [training, setTraining] = useState<boolean>(false);
  const [epochLogs, setEpochLogs] = useState<TrainingEpochLog[]>([]);
  const [trainError, setTrainError] = useState<string | null>(null);

  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [aiResult, setAiResult] = useState<AnomalyInferenceResult | null>(null);
  const [comparing, setComparing] = useState<boolean>(false);

  const refreshAll = useCallback(async () => {
    const [ds, imgs, mdls, rns, insps] = await Promise.all([
      listDatasets(),
      listDatasetImages(),
      listModelVersions(),
      listTrainingRuns(),
      listMlInspectionResults(),
    ]);
    setDatasets(ds);
    setImages(imgs);
    setModels(mdls);
    setRuns(rns);
    setInspections(insps);
    if (mdls.length > 0 && !selectedModelId) {
      setSelectedModelId(mdls[0].id);
    }
  }, [selectedModelId]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const handleUploadImage = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setUploadMsg(null);
    if (!/\.(jpe?g|png)$/i.test(file.name)) {
      setUploadMsg({ ok: false, text: `Unsupported file "${file.name}". Use JPG or PNG.` });
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      try {
        const el = await loadImageElement(reader.result);
        const res = await addImageToDataset({
          datasetId: selectedDatasetId,
          filename: file.name,
          split: uploadSplit,
          label: uploadLabel,
          width: el.naturalWidth,
          height: el.naturalHeight,
          dataUrl: reader.result,
        });
        if (!res.ok) {
          setUploadMsg({ ok: false, text: res.reason });
        } else {
          setUploadMsg({
            ok: true,
            text: `Added "${file.name}" (${uploadSplit} / ${uploadLabel}) with SHA-256 ${res.record.sha256.slice(0, 12)}…`,
          });
          await refreshAll();
        }
      } catch {
        setUploadMsg({ ok: false, text: `Could not decode "${file.name}".` });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleTrain = async () => {
    setTrainError(null);
    setTraining(true);
    setEpochLogs([]);
    const runId = `run-${Date.now()}`;
    const startedAt = new Date().toISOString();
    const dsImages = images.filter((i) => i.datasetId === selectedDatasetId);

    const logs: TrainingEpochLog[] = [];
    try {
      const trained = await trainNormalAnomalyAutoencoder({
        images: dsImages,
        epochs,
        learningRate,
        onEpoch: (log) => {
          logs.push(log);
          setEpochLogs([...logs]);
        },
      });

      const finishedAt = new Date().toISOString();
      await saveTrainingRun({
        id: runId,
        modelName: 'WAFERIQ-PatchAE',
        datasetId: selectedDatasetId,
        modality: 'surface_photo',
        epochs,
        status: 'completed',
        startedAt,
        finishedAt,
        history: logs,
      });

      const modelId = `mdl-${Date.now()}`;
      await saveModelVersion({
        id: modelId,
        name: 'WAFERIQ-PatchAE',
        version: `v1.${models.length + 1}`,
        modality: 'surface_photo',
        architecture: '64-16-64 Patch Autoencoder (ReLU + MSE)',
        datasetId: selectedDatasetId,
        trainSize: trained.trainSize,
        valSize: trained.valSize,
        testSize: trained.testSize,
        testMetrics: {
          meanNormalError: trained.meanNormalError,
          meanDefectError: trained.meanDefectError,
          threshold95: trained.threshold95,
        },
        weightsJson: JSON.stringify(trained.weights),
        createdAt: finishedAt,
      });

      setSelectedModelId(modelId);
      await refreshAll();
    } catch (err) {
      setTrainError(err instanceof Error ? err.message : 'Training failed.');
    } finally {
      setTraining(false);
    }
  };

  const handleCompare = async () => {
    if (!current || !selectedModelId) return;
    const mdl = models.find((m) => m.id === selectedModelId);
    if (!mdl) return;
    setComparing(true);
    try {
      const res = await inferAnomalyHeatmap(current.sourceUrl, mdl.weightsJson, mdl.testMetrics.threshold95);
      setAiResult(res);
      await saveMlInspectionResult({
        id: `insp-${Date.now()}`,
        imageName: current.name,
        modelVersionId: mdl.id,
        classicalFindings: current.result.total,
        aiMeanError: res.meanError,
        aiMaxError: res.maxError,
        aiFlaggedPct: res.flaggedPct,
        createdAt: new Date().toISOString(),
      });
      await refreshAll();
    } finally {
      setComparing(false);
    }
  };

  useEffect(() => {
    if (!current || !aiResult) return;
    const drawOverlay = (
      canvas: HTMLCanvasElement | null,
      hm: { width: number; height: number; data: Uint8ClampedArray }
    ) => {
      if (!canvas) return;
      const img = new Image();
      img.onload = () => {
        canvas.width = current.width;
        canvas.height = current.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, current.width, current.height);
        const hmCanvas = document.createElement('canvas');
        hmCanvas.width = hm.width;
        hmCanvas.height = hm.height;
        const hctx = hmCanvas.getContext('2d');
        if (hctx) {
          hctx.putImageData(new ImageData(new Uint8ClampedArray(hm.data), hm.width, hm.height), 0, 0);
          ctx.drawImage(hmCanvas, 0, 0, current.width, current.height);
        }
      };
      img.src = current.sourceUrl;
    };
    drawOverlay(aiCanvasRef.current, aiResult.heatmap);
    drawOverlay(cvCanvasRef.current, current.result.heatmap);
  }, [current, aiResult]);

  const selectedDataset = datasets.find((d) => d.id === selectedDatasetId);
  const dsImgs = images.filter((i) => i.datasetId === selectedDatasetId);
  const trainCount = dsImgs.filter((i) => i.split === 'train').length;
  const valCount = dsImgs.filter((i) => i.split === 'val').length;
  const testCount = dsImgs.filter((i) => i.split === 'test').length;

  return (
    <div className="page-shell">
      <div className="flex flex-col gap-2">
        <span className="type-label">IndexedDB · Dataset Management &amp; Local ML Training</span>
        <h1 className="type-page">Datasets &amp; Model Training</h1>
        <p className="type-lead">
          Structured dataset management with SHA-256 deduplication, strict wafer-map vs. surface-photo
          separation, and real in-browser anomaly autoencoder training.
        </p>
      </div>

      {/* Dataset Catalog */}
      <section className="section-stack">
        <h2 className="type-section">Dataset Registry</h2>
        <div className="card-grid grid-cols-1 md:grid-cols-2">
          {datasets.map((ds) => {
            const count = images.filter((i) => i.datasetId === ds.id).length;
            const active = ds.id === selectedDatasetId;
            return (
              <button
                key={ds.id}
                type="button"
                onClick={() => setSelectedDatasetId(ds.id)}
                className={`card-clickable flex flex-col gap-2 text-left ${active ? 'card-clickable-active' : ''}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="type-card">{ds.name}</span>
                  <span className="chip border-white/15 bg-white/[0.04] text-[#9FB0C9]">
                    {ds.modality === 'wafer_map' ? 'Wafer Map' : 'Surface Photo'}
                  </span>
                </div>
                <p className="type-body">{ds.description}</p>
                <div className="hairline flex flex-wrap justify-between gap-2 type-meta font-mono tabular text-[#7C8DA6]">
                  <span>License: {ds.license}</span>
                  <span>{count} stored images</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Dataset Splits + Upload */}
      {selectedDataset && (
        <section className="panel flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col gap-1">
              <span className="type-label">Selected Dataset</span>
              <h2 className="type-section">{selectedDataset.name}</h2>
            </div>
            <span className="type-meta font-mono text-[#9FB0C9]">Source: {selectedDataset.source}</span>
          </div>

          <div className="card-grid grid-cols-1 sm:grid-cols-3">
            <Kpi label="Train split" value={trainCount} />
            <Kpi label="Validation split" value={valCount} />
            <Kpi label="Test split" value={testCount} />
          </div>

          {selectedDataset.modality === 'wafer_map' ? (
            <p className="type-body text-[#F59E0B]">
              This is a wafer-map dataset (discrete die grids). It is strictly separated from optical surface
              photographs and cannot be used to train the surface anomaly detector.
            </p>
          ) : (
            <div className="hairline flex flex-col gap-3">
              <span className="type-label">Add Labelled Surface Image (SHA-256 Deduplicated)</span>
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="ds-split" className="type-meta text-[#9FB0C9]">
                    Split
                  </label>
                  <select
                    id="ds-split"
                    value={uploadSplit}
                    onChange={(e) => setUploadSplit(e.target.value as DatasetSplit)}
                    className="ctrl-input"
                  >
                    <option value="train">Train</option>
                    <option value="val">Validation</option>
                    <option value="test">Test</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="ds-label" className="type-meta text-[#9FB0C9]">
                    Label
                  </label>
                  <select
                    id="ds-label"
                    value={uploadLabel}
                    onChange={(e) => setUploadLabel(e.target.value)}
                    className="ctrl-input"
                  >
                    <option value="normal">normal</option>
                    <option value="scratch">scratch</option>
                    <option value="crack">crack</option>
                    <option value="contamination">contamination</option>
                    <option value="irregular">irregular</option>
                  </select>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadImage(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-secondary"
                >
                  <span className="icon-box" aria-hidden="true">
                    <Upload className="h-4 w-4" />
                  </span>
                  <span>Add image to {uploadSplit}</span>
                </button>
              </div>
              {uploadMsg && (
                <p className={`type-meta font-mono ${uploadMsg.ok ? 'text-[#34D399]' : 'text-[#FCA5A5]'}`}>
                  {uploadMsg.text}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Model Training */}
      <section className="panel-raised flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-1">
            <span className="type-label">Normal-Only Unsupervised Training</span>
            <h2 className="type-section">Train Patch Autoencoder</h2>
          </div>
          <button
            type="button"
            onClick={() => void handleTrain()}
            disabled={training || selectedDataset?.modality !== 'surface_photo'}
            className="btn-primary"
          >
            <span className="icon-box" aria-hidden="true">
              <Play className="h-4 w-4" />
            </span>
            <span>{training ? 'Training…' : 'Train Anomaly Model'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="train-epochs" className="type-meta text-[#9FB0C9]">
              Epochs
            </label>
            <input
              id="train-epochs"
              type="number"
              min={4}
              max={40}
              value={epochs}
              onChange={(e) => setEpochs(Math.max(4, Math.min(40, Number(e.target.value) || 12)))}
              className="ctrl-input w-24 font-mono tabular"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="train-lr" className="type-meta text-[#9FB0C9]">
              Learning rate
            </label>
            <input
              id="train-lr"
              type="number"
              step={0.01}
              min={0.01}
              max={0.2}
              value={learningRate}
              onChange={(e) => setLearningRate(Number(e.target.value) || 0.05)}
              className="ctrl-input w-28 font-mono tabular"
            />
          </div>
        </div>

        {trainError && <div className="error-banner">{trainError}</div>}

        {epochLogs.length > 0 && (
          <div className="hairline flex flex-col gap-2">
            <span className="type-label">Training Progress ({epochLogs.length}/{epochs} epochs)</span>
            <div className="max-h-40 overflow-y-auto font-mono type-dense tabular text-[#9FB0C9]">
              {epochLogs.map((l) => (
                <div key={l.epoch} className="flex justify-between border-b border-white/[0.05] py-1">
                  <span>Epoch {l.epoch}</span>
                  <span>
                    train MSE: {l.trainLoss} · val MSE: {l.valLoss}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {models.length > 0 && (
          <div className="hairline flex flex-col gap-2">
            <span className="type-label">Saved Model Versions ({models.length})</span>
            <div className="flex flex-col gap-2">
              {models.slice(0, 4).map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] py-2 type-dense font-mono tabular"
                >
                  <span className="text-[#EAF2FF]">
                    {m.name} {m.version} ({m.architecture})
                  </span>
                  <span className="text-[#9FB0C9]">
                    normal MSE {m.testMetrics.meanNormalError} · th95 {m.testMetrics.threshold95}
                    {m.testMetrics.meanDefectError !== null
                      ? ` · test MSE ${m.testMetrics.meanDefectError}`
                      : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Classical CV vs Trained AI Comparison */}
      <section className="panel flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="type-label">Side-by-Side Evaluation</span>
            <h2 className="type-section">Classical CV vs. Trained AI</h2>
          </div>
          {models.length > 0 && current && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedModelId}
                onChange={(e) => setSelectedModelId(e.target.value)}
                className="ctrl-input"
                aria-label="Select trained model version"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.version}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleCompare()}
                disabled={comparing}
                className="btn-secondary"
              >
                <span className="icon-box" aria-hidden="true">
                  <Cpu className="h-4 w-4" />
                </span>
                <span>{comparing ? 'Running AI…' : 'Compare on current image'}</span>
              </button>
            </div>
          )}
        </div>

        {!current ? (
          <EmptyState
            title="No active inspection image"
            description="Open AI Inspection to load a wafer capture, then compare Classical CV against your trained AI model."
            actionLabel="Go to AI Inspection"
            actionTo="/inspect"
          />
        ) : models.length === 0 ? (
          <p className="type-body">
            Train a Patch Autoencoder above to compare its anomaly heatmap against the classical CV detector.
          </p>
        ) : aiResult ? (
          <div className="flex flex-col gap-4">
            <div className="card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi label="Classical CV findings" value={current.result.total} />
              <Kpi label="AI mean MSE" value={aiResult.meanError} />
              <Kpi label="AI max MSE" value={aiResult.maxError} />
              <Kpi label="AI flagged patches" value={`${aiResult.flaggedPct}%`} />
            </div>
            <div className="card-grid grid-cols-1 lg:grid-cols-2">
              <div className="panel flex flex-col gap-2">
                <span className="type-label">Classical CV Heatmap</span>
                <canvas ref={cvCanvasRef} className="w-full max-h-[360px] object-contain rounded-[10px]" />
              </div>
              <div className="panel flex flex-col gap-2">
                <span className="type-label">Trained AI Anomaly Heatmap</span>
                <canvas ref={aiCanvasRef} className="w-full max-h-[360px] object-contain rounded-[10px]" />
              </div>
            </div>
          </div>
        ) : (
          <p className="type-body">
            Click &quot;Compare on current image&quot; to run the trained AI model on &quot;{current.name}&quot;.
          </p>
        )}

        {runs.length > 0 && inspections.length > 0 && (
          <p className="type-meta font-mono text-[#7C8DA6]">
            Database records: {datasets.length} datasets · {images.length} images · {runs.length} training runs ·{' '}
            {models.length} model versions · {inspections.length} AI comparisons.
          </p>
        )}
      </section>
    </div>
  );
};
