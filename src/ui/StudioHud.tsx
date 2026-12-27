import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  Eye,
  EyeOff,
  Mic,
  MicOff,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { StudioController } from '../core/studioController';
import {
  CameraMode,
  CharacterAction,
  CharacterEmotion,
  CharacterProp,
  HairStyle,
  QualityPreset,
  SeasonId,
  StudioSnapshot,
} from '../core/types';
import { BUILDING_PRESETS } from '../world/buildings';
import { VEHICLE_PRESETS } from '../entities/vehicles';
import { ANIMAL_PRESETS } from '../entities/animals';
import { SEASON_CONFIGS } from '../core/engine';
import { COMMAND_EXAMPLES, parseCommand } from '../systems/commandParser';
import { downloadSceneJSON } from '../systems/timeline';
import { VirtualJoystick } from './VirtualJoystick';

type DockTab = 'command' | 'build' | 'cast' | 'customize' | 'world';

const COLOR_SWATCHES = [
  '#f8fafc',
  '#0f766e',
  '#15803d',
  '#1d4ed8',
  '#be185d',
  '#dc2626',
  '#d97706',
  '#7c3aed',
  '#334155',
];

const ACTIONS: { id: CharacterAction; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'talk', label: 'Talk' },
  { id: 'walk', label: 'Walk' },
  { id: 'sit', label: 'Sit' },
  { id: 'type', label: 'Type' },
  { id: 'wave', label: 'Wave' },
  { id: 'dance', label: 'Dance' },
  { id: 'laugh', label: 'Laugh' },
  { id: 'angry', label: 'Angry' },
  { id: 'aim_toy_gun', label: 'Toy Gun' },
];

const EMOTIONS: { id: CharacterEmotion; label: string }[] = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'happy', label: 'Happy' },
  { id: 'angry', label: 'Angry' },
  { id: 'surprised', label: 'Surprised' },
  { id: 'tired', label: 'Tired' },
];

interface Props {
  controller: StudioController;
  snapshot: StudioSnapshot;
  cleanView: boolean;
  onToggleCleanView: () => void;
}

export function StudioHud({ controller, snapshot, cleanView, onToggleCleanView }: Props) {
  const [dockOpen, setDockOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<DockTab>('command');
  const [commandText, setCommandText] = useState('');
  const [buildSearch, setBuildSearch] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const glbInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const scenes = controller.getScenes();
  const parsedIntent = useMemo(
    () => (commandText.trim() ? parseCommand(commandText) : null),
    [commandText]
  );

  const selected = useMemo(
    () => snapshot.entities.find((e) => e.id === snapshot.selectedId) || null,
    [snapshot.entities, snapshot.selectedId]
  );

  const filteredBuildings = useMemo(() => {
    const q = buildSearch.trim().toLowerCase();
    if (!q) return BUILDING_PRESETS;
    return BUILDING_PRESETS.filter(
      (b) =>
        b.label.toLowerCase().includes(q) ||
        b.bnLabel.includes(q) ||
        b.category.toLowerCase().includes(q)
    );
  }, [buildSearch]);

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice((cur) => (cur === msg ? null : cur)), 2400);
  };

  const commitCommand = () => {
    if (!parsedIntent || !parsedIntent.category) {
      showToast('Try naming a building, vehicle, person, or animal.');
      return;
    }
    const id = controller.spawnFromIntent(parsedIntent);
    if (id) {
      showToast(`Added ${parsedIntent.subtype?.replace(/_/g, ' ')} — ${parsedIntent.locationLabel}`);
      setCommandText('');
    }
  };

  const handleGLBFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ok = await controller.uploadGLBOverride(file);
    showToast(ok ? `Loaded ${file.name}` : 'Could not parse GLB/glTF file.');
    e.target.value = '';
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = controller.importSceneJSON(text);
    showToast(ok ? 'Scene JSON loaded' : 'Invalid scene JSON file.');
    e.target.value = '';
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Hidden file inputs */}
      <input ref={glbInputRef} type="file" accept=".glb,.gltf" className="hidden" onChange={handleGLBFile} />
      <input ref={jsonInputRef} type="file" accept=".json" className="hidden" onChange={handleImportJSON} />

      {/* File:// protocol graceful warning */}
      {snapshot.isFileProtocol && (
        <div className="pointer-events-auto mx-auto mt-2 px-4 py-2 rounded-lg bg-amber-900/95 border border-amber-500/40 text-amber-100 text-xs">
          Running from file:// — ES modules and textures work best via a local HTTP server (e.g., npm run dev).
        </div>
      )}

      {/* WebGL context-loss recovery notice */}
      {snapshot.contextLost && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80">
          <div className="studio-surface rounded-xl p-6 max-w-sm text-center">
            <h2 className="font-display text-lg font-semibold text-white mb-2">WebGL Context Lost</h2>
            <p className="text-xs text-slate-300">
              Graphics context was paused by the browser. Waiting for automatic restoration.
            </p>
          </div>
        </div>
      )}

      {/* Minimal Top Bar */}
      {!cleanView ? (
        <header className="pointer-events-auto flex items-center justify-between gap-4 px-4 py-2.5 m-3 rounded-xl studio-surface">
          <div className="flex items-center gap-4 min-w-0">
            <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
              Bangla 3D Studio
            </h1>
            <nav className="hidden md:flex items-center gap-1 bg-black/30 p-0.5 rounded-lg">
              {scenes.map((s, idx) => {
                const active = s.id === snapshot.activeSceneId;
                return (
                  <button
                    key={s.id}
                    onClick={() => controller.loadSceneById(s.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Scene {idx + 1}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() =>
                controller.setCameraMode(snapshot.cameraMode === 'dialogue' ? 'orbit' : 'dialogue')
              }
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                snapshot.cameraMode === 'dialogue'
                  ? 'bg-amber-500 text-slate-950'
                  : 'studio-surface-subtle text-slate-200 hover:text-white'
              }`}
              title="Toggle Dialogue Camera Cuts"
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cuts</span>
            </button>
            <button
              onClick={() => controller.toggleMicrophoneLipSync()}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                snapshot.micActive
                  ? 'bg-emerald-500 text-slate-950'
                  : 'studio-surface-subtle text-slate-200 hover:text-white'
              }`}
              title="Toggle microphone lip-sync"
            >
              {snapshot.micActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">Mic</span>
            </button>
            <button
              onClick={() => controller.undo()}
              disabled={!snapshot.canUndo}
              className="p-1.5 rounded-lg studio-surface-subtle text-slate-200 hover:text-white disabled:opacity-35 transition-colors"
              title="Undo"
              aria-label="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                downloadSceneJSON(controller.getActiveScene());
                showToast('Exported scene JSON');
              }}
              className="p-1.5 rounded-lg studio-surface-subtle text-slate-200 hover:text-white transition-colors"
              title="Export scene JSON"
              aria-label="Export scene JSON"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onToggleCleanView}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg studio-surface-subtle text-xs text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
              title="Clean View (H)"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clean</span>
            </button>
          </div>
        </header>
      ) : (
        <div className="p-3 flex justify-end">
          <button
            onClick={onToggleCleanView}
            className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg studio-surface text-xs font-medium text-white hover:border-amber-400/50 transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            Show HUD (H)
          </button>
        </div>
      )}

      {/* Placement Mode Banner */}
      {!cleanView && snapshot.placingType && (
        <div className="pointer-events-auto self-center -mt-10 px-4 py-1.5 rounded-lg studio-surface text-xs text-amber-200 flex items-center gap-3">
          <span>Click ground to place {snapshot.placingType.replace(/_/g, ' ')} · Green valid / Red blocked</span>
          <button
            onClick={() => controller.cancelPlacement()}
            className="text-white underline hover:text-amber-300"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Subtle status toast */}
      {!cleanView && statusNotice && (
        <div className="pointer-events-none self-center px-3 py-1.5 rounded-lg studio-surface text-xs text-amber-200">
          {statusNotice}
        </div>
      )}

      {/* Spacer keeping center viewport 100% open */}
      <div className="flex-1" />

      {/* Driving Virtual Joystick (only shown when driving) */}
      {!cleanView && snapshot.drivingId && (
        <div className="pointer-events-auto fixed left-4 bottom-48 sm:bottom-52 flex flex-col items-center gap-1.5">
          <VirtualJoystick onChange={(x, y) => controller.setJoystickInput(x, y)} />
          <span className="text-[11px] text-slate-200 studio-surface px-2 py-0.5 rounded">
            WASD / Joystick
          </span>
        </div>
      )}

      {/* Dialogue Camera Subtitle Bar */}
      {!cleanView && snapshot.cameraMode === 'dialogue' && snapshot.dialogueSpeakerName && (
        <div className="pointer-events-none self-center mb-2 max-w-lg px-5 py-2.5 rounded-xl studio-surface text-center">
          <div className="text-[11px] text-amber-400 font-medium">{snapshot.dialogueSpeakerName}</div>
          <div className="text-sm text-white mt-0.5">{snapshot.dialogueSpeakerLine}</div>
        </div>
      )}

      {/* Unified Collapsible Bottom Studio Dock */}
      {!cleanView && (
        <div className="pointer-events-auto w-full flex flex-col items-center px-3 pb-3">
          <button
            onClick={() => setDockOpen((v) => !v)}
            className="mb-1 flex items-center gap-1.5 px-3 py-1 rounded-t-lg studio-surface text-[11px] font-medium text-slate-200 hover:text-white transition-colors"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            {dockOpen ? 'Hide Controls' : 'Show Controls'}
          </button>

          {dockOpen && (
            <div className="w-full max-w-[940px] rounded-xl studio-surface overflow-hidden">
              {/* Tab Strip + Mobile Scene Switcher */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 overflow-x-auto studio-scroll">
                <div className="flex items-center gap-1 shrink-0">
                  {(
                    [
                      ['command', 'Command'],
                      ['build', 'Build'],
                      ['cast', 'Vehicles & Cast'],
                      ['customize', selected ? `Edit: ${selected.name.slice(0, 12)}` : 'Customize'],
                      ['world', 'World'],
                    ] as [DockTab, string][]
                  ).map(([tabId, label]) => (
                    <button
                      key={tabId}
                      onClick={() => setActiveTab(tabId)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        activeTab === tabId
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Compact scene selector visible on mobile */}
                <div className="flex md:hidden items-center gap-1 shrink-0">
                  {scenes.map((s, idx) => (
                    <button
                      key={s.id}
                      onClick={() => controller.loadSceneById(s.id)}
                      className={`px-2 py-1 text-[11px] rounded ${
                        s.id === snapshot.activeSceneId ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      S{idx + 1}
                    </button>
                  ))}
                </div>

                <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
                  <span>{snapshot.entities.length} objects</span>
                  <span aria-hidden="true">·</span>
                  <span>{SEASON_CONFIGS[snapshot.season].label}</span>
                </div>
              </div>

              {/* Tab Body */}
              <div className="p-3 max-h-[210px] overflow-y-auto studio-scroll">
                {activeTab === 'command' && (
                  <div className="space-y-2.5">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitCommand();
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={commandText}
                        onChange={(e) => setCommandText(e.target.value)}
                        placeholder='Type English or বাংলা — e.g. "put an angry old man at the hotel" or "নদীতে নৌকা দাও"'
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Spawn
                      </button>
                    </form>

                    {/* Live parsed intent preview before committing */}
                    {parsedIntent && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 px-1">
                        <span className="text-amber-400 font-medium">Parsed:</span>
                        <span>Entity: {parsedIntent.subtype || '—'}</span>
                        <span aria-hidden="true">·</span>
                        <span>Place: {parsedIntent.locationLabel}</span>
                        {parsedIntent.colorLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Color: {parsedIntent.colorLabel}</span>
                          </>
                        )}
                        {parsedIntent.emotion && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Emotion: {parsedIntent.emotion}</span>
                          </>
                        )}
                        {parsedIntent.action && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Action: {parsedIntent.action}</span>
                          </>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {COMMAND_EXAMPLES.map((ex) => (
                        <button
                          key={ex}
                          onClick={() => setCommandText(ex)}
                          className="px-2.5 py-1 rounded-md studio-surface-subtle text-[11px] text-slate-300 hover:text-white hover:border-amber-400/40 transition-colors"
                        >
                          {ex}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'build' && (
                  <div className="space-y-2.5">
                    <div className="relative max-w-xs">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={buildSearch}
                        onChange={(e) => setBuildSearch(e.target.value)}
                        placeholder="Search buildings & shops..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-black/40 border border-white/12 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                      {filteredBuildings.map((b) => (
                        <button
                          key={b.type}
                          onClick={() => controller.startPlacement(b.type)}
                          className={`text-left px-2.5 py-2 rounded-lg transition-colors border ${
                            snapshot.placingType === b.type
                              ? 'bg-amber-500/20 border-amber-400 text-white'
                              : 'studio-surface-subtle border-white/10 text-slate-200 hover:border-amber-400/50'
                          }`}
                        >
                          <div className="text-xs font-medium truncate">{b.label}</div>
                          <div className="text-[11px] text-slate-400 truncate">{b.bnLabel}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'cast' && (
                  <div className="space-y-3">
                    <div>
                      <div className="text-[11px] text-slate-400 mb-1.5">Land, Water & Air Vehicles</div>
                      <div className="flex flex-wrap gap-1.5">
                        {VEHICLE_PRESETS.map((v) => (
                          <button
                            key={v.type}
                            onClick={() => {
                              controller.quickSpawn('vehicle', v.type);
                              showToast(`Added ${v.label}`);
                            }}
                            className="px-2.5 py-1.5 rounded-lg studio-surface-subtle text-xs text-slate-200 hover:text-white hover:border-amber-400/50 transition-colors"
                          >
                            {v.label} · {v.bnLabel}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-start gap-6">
                      <div>
                        <div className="text-[11px] text-slate-400 mb-1.5">Characters</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              ['man', 'Man'],
                              ['woman', 'Woman'],
                              ['child', 'Child'],
                              ['elder', 'Elder'],
                            ] as const
                          ).map(([arch, label]) => (
                            <button
                              key={arch}
                              onClick={() => {
                                controller.quickSpawn('character', arch);
                                setActiveTab('customize');
                              }}
                              className="px-2.5 py-1.5 rounded-lg studio-surface-subtle text-xs text-slate-200 hover:text-white hover:border-amber-400/50 transition-colors"
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] text-slate-400 mb-1.5">Livestock</div>
                        <div className="flex flex-wrap gap-1.5">
                          {ANIMAL_PRESETS.map((a) => (
                            <button
                              key={a.type}
                              onClick={() => controller.quickSpawn('animal', a.type)}
                              className="px-2.5 py-1.5 rounded-lg studio-surface-subtle text-xs text-slate-200 hover:text-white hover:border-amber-400/50 transition-colors"
                            >
                              {a.label} · {a.bnLabel}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] text-slate-400 mb-1.5">Custom GLB/glTF</div>
                        <button
                          onClick={() => glbInputRef.current?.click()}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-white/15 text-xs text-slate-200 hover:text-white hover:border-amber-400/50 transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Import .GLB
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'customize' && (
                  <>
                    {!selected ? (
                      <div className="py-5 text-center text-xs text-slate-400">
                        Click any building, vehicle, character, or animal in the 3D scene to transform, customize, drive, or animate it.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="text-sm font-medium text-white">{selected.name}</span>
                            <span className="text-xs text-slate-400 ml-2">
                              {selected.category} · {selected.subtype}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => controller.focusOnEntity(selected.id)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-md studio-surface-subtle text-xs text-slate-200 hover:text-white"
                            >
                              <Compass className="w-3.5 h-3.5" />
                              Focus
                            </button>
                            {selected.category === 'vehicle' && (
                              <button
                                onClick={() => controller.toggleDriveSelected()}
                                className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                                  snapshot.drivingId === selected.id
                                    ? 'bg-emerald-500 text-slate-950'
                                    : 'bg-amber-500 text-slate-950'
                                }`}
                              >
                                {snapshot.drivingId === selected.id ? 'Stop Driving' : 'Drive'}
                              </button>
                            )}
                            <button
                              onClick={() => controller.deleteSelected()}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-950/70 border border-red-500/30 text-xs text-red-200 hover:bg-red-900"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>

                        {/* Transform sliders */}
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-[11px] text-slate-300">
                          <label className="flex flex-col gap-1">
                            <span>X: {selected.position[0].toFixed(1)}</span>
                            <input
                              type="range"
                              className="studio-slider"
                              min={-110}
                              max={110}
                              step={0.5}
                              value={selected.position[0]}
                              onChange={(e) => controller.updateSelectedTransform({ x: Number(e.target.value) })}
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span>Y: {selected.position[1].toFixed(1)}</span>
                            <input
                              type="range"
                              className="studio-slider"
                              min={0}
                              max={48}
                              step={0.2}
                              value={selected.position[1]}
                              onChange={(e) => controller.updateSelectedTransform({ y: Number(e.target.value) })}
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span>Z: {selected.position[2].toFixed(1)}</span>
                            <input
                              type="range"
                              className="studio-slider"
                              min={-95}
                              max={95}
                              step={0.5}
                              value={selected.position[2]}
                              onChange={(e) => controller.updateSelectedTransform({ z: Number(e.target.value) })}
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span>Yaw: {Math.round((selected.rotationY * 180) / Math.PI)}°</span>
                            <input
                              type="range"
                              className="studio-slider"
                              min={-Math.PI}
                              max={Math.PI}
                              step={0.05}
                              value={selected.rotationY}
                              onChange={(e) => controller.updateSelectedTransform({ rotationY: Number(e.target.value) })}
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span>Scale: {selected.scale.toFixed(2)}x</span>
                            <input
                              type="range"
                              className="studio-slider"
                              min={0.5}
                              max={2.2}
                              step={0.05}
                              value={selected.scale}
                              onChange={(e) => controller.updateSelectedTransform({ scale: Number(e.target.value) })}
                            />
                          </label>
                        </div>

                        {/* Color swatches */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] text-slate-400">Color</span>
                          {COLOR_SWATCHES.map((hex) => (
                            <button
                              key={hex}
                              onClick={() => controller.updateSelectedColor(hex)}
                              className="w-5 h-5 rounded-full border border-white/25 hover:scale-110 transition-transform"
                              style={{ backgroundColor: hex }}
                              aria-label={`Set color ${hex}`}
                            />
                          ))}
                        </div>

                        {/* Character-specific Outfit, Props, Emotion & Action */}
                        {selected.category === 'character' && selected.character && (
                          <div className="space-y-2 pt-2 border-t border-white/10">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                onClick={() =>
                                  controller.updateSelectedCharacter({ panjabi: !selected.character!.panjabi })
                                }
                                className={`px-2.5 py-1 rounded text-[11px] border ${
                                  selected.character.panjabi
                                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                    : 'studio-surface-subtle text-slate-300 border-white/10'
                                }`}
                              >
                                Panjabi
                              </button>
                              <button
                                onClick={() =>
                                  controller.updateSelectedCharacter({ topi: !selected.character!.topi })
                                }
                                className={`px-2.5 py-1 rounded text-[11px] border ${
                                  selected.character.topi
                                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                    : 'studio-surface-subtle text-slate-300 border-white/10'
                                }`}
                              >
                                Topi
                              </button>
                              <button
                                onClick={() =>
                                  controller.updateSelectedCharacter({ beard: !selected.character!.beard })
                                }
                                className={`px-2.5 py-1 rounded text-[11px] border ${
                                  selected.character.beard
                                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                    : 'studio-surface-subtle text-slate-300 border-white/10'
                                }`}
                              >
                                Beard
                              </button>

                              <select
                                value={selected.character.hairStyle}
                                onChange={(e) =>
                                  controller.updateSelectedCharacter({ hairStyle: e.target.value as HairStyle })
                                }
                                className="px-2 py-1 rounded bg-black/50 border border-white/15 text-[11px] text-white"
                              >
                                <option value="short">Hair: Short</option>
                                <option value="long">Hair: Long</option>
                                <option value="bun">Hair: Bun</option>
                                <option value="bald">Hair: None</option>
                              </select>

                              <select
                                value={selected.character.prop}
                                onChange={(e) =>
                                  controller.updateSelectedCharacter({ prop: e.target.value as CharacterProp })
                                }
                                className="px-2 py-1 rounded bg-black/50 border border-white/15 text-[11px] text-white"
                              >
                                <option value="none">Prop: None</option>
                                <option value="folder">Prop: File Folder</option>
                                <option value="money">Prop: Taka Bundle</option>
                                <option value="toy_gun">Prop: Toy Gun</option>
                              </select>
                            </div>

                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[11px] text-slate-400 mr-1">Mood:</span>
                              {EMOTIONS.map((em) => (
                                <button
                                  key={em.id}
                                  onClick={() => controller.updateSelectedCharacter({ emotion: em.id })}
                                  className={`px-2 py-0.5 rounded text-[11px] ${
                                    selected.character!.emotion === em.id
                                      ? 'bg-amber-500 text-slate-950 font-medium'
                                      : 'studio-surface-subtle text-slate-300 hover:text-white'
                                  }`}
                                >
                                  {em.label}
                                </button>
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[11px] text-slate-400 mr-1">Act:</span>
                              {ACTIONS.map((ac) => (
                                <button
                                  key={ac.id}
                                  onClick={() => controller.updateSelectedCharacter({ action: ac.id })}
                                  className={`px-2 py-0.5 rounded text-[11px] ${
                                    selected.character!.action === ac.id
                                      ? 'bg-amber-500 text-slate-950 font-medium'
                                      : 'studio-surface-subtle text-slate-300 hover:text-white'
                                  }`}
                                >
                                  {ac.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {activeTab === 'world' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-400 mr-1">Season:</span>
                      {(Object.keys(SEASON_CONFIGS) as SeasonId[]).map((sid) => (
                        <button
                          key={sid}
                          onClick={() => controller.setSeason(sid)}
                          className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                            snapshot.season === sid
                              ? 'bg-amber-500 text-slate-950 font-medium'
                              : 'studio-surface-subtle text-slate-300 hover:text-white'
                          }`}
                        >
                          {SEASON_CONFIGS[sid].label} · {SEASON_CONFIGS[sid].bnLabel}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[11px] text-slate-300">
                      <label className="flex flex-col gap-1">
                        <span>Sun Elevation: {Math.round(snapshot.sunElevation)}°</span>
                        <input
                          type="range"
                          className="studio-slider"
                          min={-14}
                          max={78}
                          step={1}
                          value={snapshot.sunElevation}
                          onChange={(e) => controller.setSunElevation(Number(e.target.value))}
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span>Exposure: {snapshot.exposure.toFixed(2)}</span>
                        <input
                          type="range"
                          className="studio-slider"
                          min={0.55}
                          max={1.85}
                          step={0.05}
                          value={snapshot.exposure}
                          onChange={(e) => controller.setExposure(Number(e.target.value))}
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-slate-400">Quality:</span>
                        {(
                          [
                            ['mobile', 'Mobile Low'],
                            ['balanced', 'Balanced'],
                            ['ultra', 'Desktop Ultra'],
                          ] as [QualityPreset, string][]
                        ).map(([q, label]) => (
                          <button
                            key={q}
                            onClick={() => controller.setQuality(q)}
                            className={`px-2 py-1 rounded text-[11px] ${
                              snapshot.quality === q
                                ? 'bg-amber-500 text-slate-950 font-medium'
                                : 'studio-surface-subtle text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-slate-400">Camera:</span>
                        {(
                          [
                            ['orbit', 'Orbit'],
                            ['drone', 'Drone'],
                            ['follow', 'Follow'],
                            ['dialogue', 'Dialogue Cuts'],
                          ] as [CameraMode, string][]
                        ).map(([mode, label]) => (
                          <button
                            key={mode}
                            onClick={() => controller.setCameraMode(mode)}
                            className={`px-2 py-1 rounded text-[11px] ${
                              snapshot.cameraMode === mode
                                ? 'bg-amber-500 text-slate-950 font-medium'
                                : 'studio-surface-subtle text-slate-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => jsonInputRef.current?.click()}
                          className="flex items-center gap-1 px-2.5 py-1 rounded studio-surface-subtle text-[11px] text-slate-200 hover:text-white"
                        >
                          <Upload className="w-3 h-3" />
                          Load JSON
                        </button>
                        <button
                          onClick={() => {
                            controller.resetScenes();
                            showToast('Reset scenes to default');
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded studio-surface-subtle text-[11px] text-slate-200 hover:text-white"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reset
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
