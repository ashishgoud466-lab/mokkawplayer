import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  saveBlob, getBlob, deleteBlob, clearAllBlobs, kvGet, kvSet, clearAllKV,
  blobToBase64, base64ToBlob, getAudioDuration, parseWhatsAppMeta,
  cleanWhatsAppTitle, formatDuration, formatClock, formatBytes,
  formatShortDate, estimateStorage,
} from './db.js';

// --- Crisp Inline SVG Icons (100% offline, zero icon library bloat) ---
const PATHS = {
  home: <><path d="M3 10.5L12 3l9 7.5" /><path d="M5 9.5V20a1 1 0 001 1h12a1 1 0 001-1V9.5" /></>,
  music: <><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></>,
  disc: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" /></>,
  heart: <path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  folderPlus: <><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" /><path d="M12 11v6M9 14h6" /></>,
  folder: <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />,
  trash: <><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" /></>,
  lock: <><rect x="3" y="11" width="18" height="10" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></>,
  unlock: <><rect x="3" y="11" width="18" height="10" rx="2" /><path d="M7 11V7a5 5 0 019.9-1" /></>,
  share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></>,
  download: <><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><path d="M7 10l5 5 5-5M12 15V3" /></>,
  upload: <><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><path d="M17 8l-5-5-5 5M12 3v12" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" /></>,
  play: <polygon points="6 4 20 12 6 20 6 4" />,
  pause: <><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></>,
  prev: <><polygon points="19 20 9 12 19 4 19 20" /><line x1="5" y1="19" x2="5" y2="5" /></>,
  next: <><polygon points="5 4 15 12 5 20 5 4" /><line x1="19" y1="5" x2="19" y2="19" /></>,
  shuffle: <><polyline points="16 3 21 3 21 8" /><line x1="4" y1="20" x2="21" y2="3" /><polyline points="21 16 21 21 16 21" /><line x1="15" y1="15" x2="21" y2="21" /><line x1="4" y1="4" x2="9" y2="9" /></>,
  repeat: <><polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 014-4h14" /><polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 01-4 4H3" /></>,
  chevUp: <polyline points="18 15 12 9 6 15" />,
  chevDown: <polyline points="6 9 12 15 18 9" />,
  chevLeft: <polyline points="15 18 9 12 15 6" />,
  chevRight: <polyline points="9 18 15 12 9 6" />,
  x: <><path d="M18 6L6 18M6 6l12 12" /></>,
  check: <polyline points="20 6 9 17 4 12" />,
  list: <><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></>,
  eyeOff: <><path d="M17.9 17.9A10 10 0 0112 20c-7 0-11-8-11-8a18.5 18.5 0 015-5.9M9.9 4.2A9.1 9.1 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.2 3.2M1 1l22 22" /></>,
  eye: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />,
  more: <><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></>,
  checkSq: <><polyline points="9 11 12 14 22 4" /><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" /></>,
  sq: <rect x="3" y="3" width="18" height="18" rx="3" />,
  mic: <><path d="M12 2a3 3 0 00-3 3v7a3 3 0 006 0V5a3 3 0 00-3-3z" /><path d="M19 10v2a7 7 0 01-14 0v-2M12 19v3M8 22h8" /></>,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  volume: <><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.5 8.5a5 5 0 010 7M19 5a9 9 0 010 14" /></>,
  mute: <><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15 15" /></>,
  bookmark: <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />,
  sliders: <><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></>,
  undo: <><polyline points="1 4 1 10 7 10" /><path d="M3.5 15a9 9 0 102.1-9.4L1 10" /></>,
  wand: <><path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8L19 13M17.8 6.2L19 5M3 21l9-9M12.2 6.2L11 5" /></>,
  copy: <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></>,
  database: <><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /></>,
  queueAdd: <><path d="M3 6h14M3 12h14M3 18h10M19 15v6M16 18h6" /></>,
  rew10: <><path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" /><path d="M3 3v5h5" /></>,
  fwd10: <><path d="M21 12a9 9 0 11-9-9c2.52 0 4.93 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /></>,
};

function Icon({ name, size = 18, filled = false, className = '', style = {} }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ flexShrink: 0, ...style }}
    >
      {PATHS[name] || null}
    </svg>
  );
}

// --- Constants ---
const ACCENTS = [
  { id: 'gold', name: 'Gold', color: '#f59e0b', soft: 'rgba(245, 158, 11, 0.14)', text: '#000000' },
  { id: 'rose', name: 'Rose', color: '#f43f5e', soft: 'rgba(244, 63, 94, 0.14)', text: '#ffffff' },
  { id: 'lavender', name: 'Lavender', color: '#a78bfa', soft: 'rgba(167, 139, 250, 0.14)', text: '#000000' },
  { id: 'emerald', name: 'Emerald', color: '#10b981', soft: 'rgba(16, 185, 129, 0.14)', text: '#000000' },
  { id: 'sky', name: 'Sky', color: '#38bdf8', soft: 'rgba(56, 189, 248, 0.14)', text: '#000000' },
  { id: 'white', name: 'Minimal', color: '#f4f4f5', soft: 'rgba(244, 244, 245, 0.14)', text: '#000000' },
];

const ALBUM_GRADIENTS = [
  'linear-gradient(135deg, #27272a, #09090b)',
  'linear-gradient(135deg, #78350f, #1c1917)',
  'linear-gradient(135deg, #881337, #09090b)',
  'linear-gradient(135deg, #3b0764, #09090b)',
  'linear-gradient(135deg, #064e3b, #09090b)',
  'linear-gradient(135deg, #0c4a6e, #09090b)',
];

const ALBUM_EMOJIS = ['🌽', '🎵', '🎙️', '🎧', '💿', '✨', '🌙', '🔥', '💛', '📁', '🎶', '⭐'];

const EQ_BANDS = [60, 250, 1000, 4000, 16000];
const EQ_LABELS = ['60Hz', '250Hz', '1kHz', '4kHz', '16kHz'];
const EQ_PRESETS = {
  Flat: [0, 0, 0, 0, 0],
  'Bass Boost': [7, 5, 1, 0, 1],
  Vocal: [-2, 1, 5, 4, 1],
  'Voice Note': [-4, 2, 6, 4, -1],
  Warm: [4, 3, 1, -1, -2],
  'Late Night': [-3, 1, 2, -1, -4],
};

const RECOVERY_DATE = '20-10-24';

const DEFAULT_SETTINGS = {
  theme: 'dark',
  accent: 'gold',
  compact: false,
  vaultPin: '1234',
  eqGains: [0, 0, 0, 0, 0],
  eqPreset: 'Flat',
  preamp: 0,
  balance: 0,
  mono: false,
  preservePitch: true,
  softFade: true,
  autoResume: true,
  keepAwake: false,
  vizStyle: 'bars',
  includeVaultInBackup: true,
  backupMode: 'merge',
  lastTrackId: null,
  lastPosition: 0,
  totalListenSec: 0,
  noiseSuppression: true,
  echoCancellation: true,
  autoGain: true,
};

function uid(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRecorderMime() {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/ogg;codecs=opus',
    'audio/mp4',
    'audio/webm',
  ];
  if (typeof MediaRecorder === 'undefined') return '';
  for (const m of candidates) {
    if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

function Switch({ checked, onChange }) {
  return (
    <button type="button" className={`switch ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}>
      <span className="switch-knob" />
    </button>
  );
}

function DedicationFooter() {
  return (
    <footer className="dedication-footer">
      <p className="dedication-main">Happy Birthday Mokkaw</p>
      <p className="dedication-sub">A gift from Shyam</p>
    </footer>
  );
}

export default function App() {
  // --- Core Persisted State ---
  const [hydrated, setHydrated] = useState(false);
  const [songs, setSongs] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [recentlyPlayed, setRecentlyPlayed] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  // --- Navigation & Filters ---
  const [activeTab, setActiveTab] = useState('home');
  const [libraryFilter, setLibraryFilter] = useState('all');
  const [selectedAlbumId, setSelectedAlbumId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('dateDesc');
  const [dragActive, setDragActive] = useState(false);

  // --- Multi-Select ---
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [albumSelectMode, setAlbumSelectMode] = useState(false);
  const [selectedAlbumIds, setSelectedAlbumIds] = useState([]);

  // --- Player State ---
  const [currentSongId, setCurrentSongId] = useState(null);
  const [queue, setQueue] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [loopA, setLoopA] = useState(null);
  const [loopB, setLoopB] = useState(null);
  const [sleepEndAt, setSleepEndAt] = useState(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);
  const [sleepLeftText, setSleepLeftText] = useState('');
  const [showFullPlayer, setShowFullPlayer] = useState(false);
  const [playerSubTab, setPlayerSubTab] = useState('player');
  const [showQueue, setShowQueue] = useState(false);

  // --- Vault State ---
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [vaultSubTab, setVaultSubTab] = useState('songs');
  const [pinDigits, setPinDigits] = useState('');
  const [showForgot, setShowForgot] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState('');
  const [pinError, setPinError] = useState('');

  // --- Recording Studio State ---
  const [recState, setRecState] = useState('idle');
  const [recMs, setRecMs] = useState(0);
  const [recDraftBlob, setRecDraftBlob] = useState(null);
  const [recDraftUrl, setRecDraftUrl] = useState('');
  const [recDraftTitle, setRecDraftTitle] = useState('');
  const [recDraftArtist, setRecDraftArtist] = useState('Mokkaw');
  const [recDraftAlbumIds, setRecDraftAlbumIds] = useState([]);
  const [recDraftHidden, setRecDraftHidden] = useState(false);
  const [recError, setRecError] = useState('');

  // --- Modals & Tools ---
  const [albumModal, setAlbumModal] = useState(null);
  const [albumForm, setAlbumForm] = useState({ name: '', desc: '', cover: null, emoji: '🌽', gradient: ALBUM_GRADIENTS[1], hidden: false });
  const [deleteAlbumModal, setDeleteAlbumModal] = useState(null);
  const [editSongModal, setEditSongModal] = useState(null);
  const [songMenu, setSongMenu] = useState(null);
  const [assignAlbumIds, setAssignAlbumIds] = useState(null);
  const [bulkRenameOpen, setBulkRenameOpen] = useState(false);
  const [bulkPrefix, setBulkPrefix] = useState('');
  const [bulkSuffix, setBulkSuffix] = useState('');
  const [bulkFind, setBulkFind] = useState('');
  const [bulkReplace, setBulkReplace] = useState('');
  const [bulkNumber, setBulkNumber] = useState(false);
  const [dupesModal, setDupesModal] = useState(false);
  const [wipeConfirm, setWipeConfirm] = useState(0);
  const [momentInput, setMomentInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [storageEst, setStorageEst] = useState(null);
  const [progressTask, setProgressTask] = useState(null);

  // --- Toast & Undo ---
  const [toast, setToast] = useState(null);
  const undoRef = useRef(null);
  const toastTimerRef = useRef(null);

  // --- Audio & Recording Refs ---
  const audioRef = useRef(new Audio());
  const audioUrlRef = useRef('');
  const audioCtxRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const eqFiltersRef = useRef([]);
  const preampRef = useRef(null);
  const pannerRef = useRef(null);
  const analyserRef = useRef(null);
  const vizCanvasRef = useRef(null);
  const vizRafRef = useRef(null);
  const wakeLockRef = useRef(null);
  const listenTickRef = useRef(0);

  const mediaRecorderRef = useRef(null);
  const recStreamRef = useRef(null);
  const recChunksRef = useRef([]);
  const recTimerRef = useRef(null);
  const recStartRef = useRef(0);
  const recAccumRef = useRef(0);
  const recCanvasRef = useRef(null);
  const recCtxRef = useRef(null);
  const recAnalyserRef = useRef(null);
  const recRafRef = useRef(null);

  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const coverInputRef = useRef(null);
  const restoreInputRef = useRef(null);
  const importTargetRef = useRef({ hidden: false, albumId: null });

  const currentSong = useMemo(() => songs.find((s) => s.id === currentSongId) || null, [songs, currentSongId]);
  const selectedAlbum = useMemo(() => albums.find((a) => a.id === selectedAlbumId) || null, [albums, selectedAlbumId]);

  const notify = useCallback((msg, undoFn = null) => {
    clearTimeout(toastTimerRef.current);
    setToast({ msg, hasUndo: Boolean(undoFn) });
    undoRef.current = undoFn;
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      undoRef.current = null;
    }, undoFn ? 6000 : 2800);
  }, []);

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // --- Cleanup active resources on unmount ---
  useEffect(() => {
    return () => {
      clearInterval(recTimerRef.current);
      if (recRafRef.current) cancelAnimationFrame(recRafRef.current);
      if (vizRafRef.current) cancelAnimationFrame(vizRafRef.current);
      if (recStreamRef.current) recStreamRef.current.getTracks().forEach((t) => t.stop());
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  // --- Theme & Accent Application ---
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    const acc = ACCENTS.find((a) => a.id === settings.accent) || ACCENTS[0];
    root.style.setProperty('--accent', acc.color);
    root.style.setProperty('--accent-soft', acc.soft);
    root.style.setProperty('--accent-text', acc.text);
  }, [settings.theme, settings.accent]);

  // --- Hydrate from IndexedDB ---
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [savedSongs, savedAlbums, savedRecent, savedSettings] = await Promise.all([
          kvGet('songs', []),
          kvGet('albums', []),
          kvGet('recent', []),
          kvGet('settings', null),
        ]);
        if (!active) return;
        const safeSongs = Array.isArray(savedSongs) ? savedSongs : [];
        const safeAlbums = Array.isArray(savedAlbums) ? savedAlbums : [];
        const mergedSettings = { ...DEFAULT_SETTINGS, ...(savedSettings || {}) };
        setSongs(safeSongs);
        setAlbums(safeAlbums);
        setRecentlyPlayed(Array.isArray(savedRecent) ? savedRecent : []);
        setSettings(mergedSettings);
        if (mergedSettings.autoResume && mergedSettings.lastTrackId) {
          const found = safeSongs.find((s) => s.id === mergedSettings.lastTrackId && !s.hidden);
          if (found) {
            setCurrentSongId(found.id);
            setQueue(safeSongs.filter((s) => !s.hidden).map((s) => s.id));
            setCurrentTime(mergedSettings.lastPosition || 0);
            setDuration(found.duration || 0);
          }
        }
        estimateStorage().then((est) => active && setStorageEst(est));
      } catch {
        notify('Storage initialization failed');
      } finally {
        if (active) setHydrated(true);
      }
    })();
    return () => { active = false; };
  }, [notify]);

  // --- Persist State to IndexedDB ---
  useEffect(() => { if (hydrated) kvSet('songs', songs).catch(() => {}); }, [songs, hydrated]);
  useEffect(() => { if (hydrated) kvSet('albums', albums).catch(() => {}); }, [albums, hydrated]);
  useEffect(() => { if (hydrated) kvSet('recent', recentlyPlayed).catch(() => {}); }, [recentlyPlayed, hydrated]);
  useEffect(() => { if (hydrated) kvSet('settings', settings).catch(() => {}); }, [settings, hydrated]);

  // --- Web Audio Engine Setup ---
  const ensureAudioGraph = useCallback(() => {
    if (audioCtxRef.current) return audioCtxRef.current;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audioRef.current);
      const preamp = ctx.createGain();
      preamp.gain.value = Math.pow(10, (settings.preamp || 0) / 20);

      const filters = EQ_BANDS.map((freq, idx) => {
        const f = ctx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = idx === 0 || idx === EQ_BANDS.length - 1 ? 0.8 : 1.1;
        f.gain.value = settings.eqGains[idx] || 0;
        return f;
      });

      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (panner) panner.pan.value = settings.balance || 0;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;

      source.connect(preamp);
      preamp.connect(filters[0]);
      for (let i = 0; i < filters.length - 1; i++) filters[i].connect(filters[i + 1]);
      if (panner) {
        filters[filters.length - 1].connect(panner);
        panner.connect(analyser);
      } else {
        filters[filters.length - 1].connect(analyser);
      }
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      sourceNodeRef.current = source;
      preampRef.current = preamp;
      eqFiltersRef.current = filters;
      pannerRef.current = panner;
      analyserRef.current = analyser;
      return ctx;
    } catch {
      return null;
    }
  }, [settings.balance, settings.eqGains, settings.preamp]);

  useEffect(() => {
    eqFiltersRef.current.forEach((f, idx) => {
      if (f) f.gain.value = settings.eqGains[idx] || 0;
    });
  }, [settings.eqGains]);

  useEffect(() => {
    if (preampRef.current) {
      preampRef.current.gain.value = Math.pow(10, (settings.preamp || 0) / 20);
    }
  }, [settings.preamp]);

  useEffect(() => {
    if (pannerRef.current) {
      pannerRef.current.pan.value = settings.balance || 0;
      pannerRef.current.channelCount = settings.mono ? 1 : 2;
      pannerRef.current.channelCountMode = settings.mono ? 'explicit' : 'max';
    }
  }, [settings.balance, settings.mono]);

  useEffect(() => {
    audioRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const a = audioRef.current;
    a.playbackRate = playbackRate;
    if ('preservesPitch' in a) a.preservesPitch = settings.preservePitch;
    if ('webkitPreservesPitch' in a) a.webkitPreservesPitch = settings.preservePitch;
  }, [playbackRate, settings.preservePitch]);

  // --- Wake Lock API ---
  useEffect(() => {
    const wantsLock = settings.keepAwake && (isPlaying || recState === 'recording');
    if (wantsLock && 'wakeLock' in navigator) {
      navigator.wakeLock.request('screen').then((lock) => {
        wakeLockRef.current = lock;
      }).catch(() => {});
    } else if (!wantsLock && wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, [settings.keepAwake, isPlaying, recState]);

  // --- Sleep Timer Countdown + Fade-Out ---
  useEffect(() => {
    if (!sleepEndAt) {
      setSleepLeftText(sleepEndOfTrack ? 'End' : '');
      return;
    }
    const id = setInterval(() => {
      const leftMs = sleepEndAt - Date.now();
      if (leftMs <= 0) {
        audioRef.current.pause();
        audioRef.current.volume = muted ? 0 : volume;
        setIsPlaying(false);
        setSleepEndAt(null);
        setSleepLeftText('');
        notify('Sleep timer ended');
      } else {
        const s = Math.ceil(leftMs / 1000);
        setSleepLeftText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
        if (leftMs <= 10000 && !muted) {
          audioRef.current.volume = Math.max(0.05, volume * (leftMs / 10000));
        }
      }
    }, 500);
    return () => clearInterval(id);
  }, [sleepEndAt, sleepEndOfTrack, volume, muted, notify]);

  // --- Play / Pause / Skip Core ---
  const playSong = useCallback(async (song, listContext = null, startAt = 0) => {
    if (!song) return;
    try {
      const blob = await getBlob(song.id);
      if (!blob) {
        notify('Audio file missing from device storage');
        return;
      }
      const ctx = ensureAudioGraph();
      if (ctx && ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = audioRef.current;
      audio.src = url;
      audio.playbackRate = playbackRate;
      if ('preservesPitch' in audio) audio.preservesPitch = settings.preservePitch;
      if (startAt > 0) audio.currentTime = startAt;
      audio.volume = settings.softFade && !muted ? 0.05 : (muted ? 0 : volume);

      await audio.play();
      if (settings.softFade && !muted) {
        let step = 0;
        const fadeId = setInterval(() => {
          step += 1;
          audio.volume = Math.min(volume, volume * (step / 6));
          if (step >= 6) clearInterval(fadeId);
        }, 40);
      }

      setCurrentSongId(song.id);
      setIsPlaying(true);
      setLoopA(null);
      setLoopB(null);
      if (Array.isArray(listContext) && listContext.length) {
        const ids = listContext.map((s) => s.id);
        setQueue(shuffle ? [song.id, ...shuffleArray(ids.filter((id) => id !== song.id))] : ids);
      } else if (!queue.includes(song.id)) {
        setQueue((prev) => [song.id, ...prev]);
      }

      setRecentlyPlayed((prev) => [song.id, ...prev.filter((id) => id !== song.id)].slice(0, 30));
      setSongs((prev) => prev.map((s) => (
        s.id === song.id
          ? { ...s, playCount: (s.playCount || 0) + 1, lastPlayedAt: new Date().toISOString() }
          : s
      )));
      updateSettings({ lastTrackId: song.id, lastPosition: startAt || 0 });
    } catch {
      notify('Could not play this audio format');
    }
  }, [ensureAudioGraph, notify, playbackRate, queue, settings.preservePitch, settings.softFade, shuffle, updateSettings, volume, muted]);

  const togglePlay = useCallback(async () => {
    if (!currentSong) return;
    const audio = audioRef.current;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      if (!audio.src) {
        await playSong(currentSong, null, currentTime || settings.lastPosition || 0);
        return;
      }
      const ctx = ensureAudioGraph();
      if (ctx && ctx.state === 'suspended') await ctx.resume().catch(() => {});
      audio.play().then(() => setIsPlaying(true)).catch(() => notify('Tap a song to start playback'));
    }
  }, [currentSong, currentTime, ensureAudioGraph, isPlaying, notify, playSong, settings.lastPosition]);

  const handleNext = useCallback((fromEnded = false) => {
    if (fromEnded && sleepEndOfTrack) {
      setSleepEndOfTrack(false);
      setSleepLeftText('');
      setIsPlaying(false);
      notify('Paused at end of track');
      return;
    }
    if (fromEnded && repeat === 'one' && currentSong) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }
    if (!queue.length) return;
    const idx = queue.indexOf(currentSongId);
    let nextId;
    if (shuffle && queue.length > 1 && fromEnded) {
      const others = queue.filter((id) => id !== currentSongId);
      nextId = others[Math.floor(Math.random() * others.length)];
    } else if (idx >= queue.length - 1) {
      if (repeat === 'all' || !fromEnded) nextId = queue[0];
      else { setIsPlaying(false); return; }
    } else {
      nextId = queue[idx + 1];
    }
    const nextSong = songs.find((s) => s.id === nextId);
    if (nextSong) playSong(nextSong);
  }, [currentSong, currentSongId, notify, playSong, queue, repeat, shuffle, sleepEndOfTrack, songs]);

  const handlePrev = useCallback(() => {
    if (currentTime > 3 && audioRef.current.src) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (!queue.length) return;
    const idx = queue.indexOf(currentSongId);
    const prevId = idx <= 0 ? queue[queue.length - 1] : queue[idx - 1];
    const prevSong = songs.find((s) => s.id === prevId);
    if (prevSong) playSong(prevSong);
  }, [currentSongId, currentTime, playSong, queue, songs]);

  const seekBy = useCallback((delta) => {
    const a = audioRef.current;
    if (!a.src) return;
    const target = Math.max(0, Math.min(duration || a.duration || 0, a.currentTime + delta));
    a.currentTime = target;
    setCurrentTime(target);
  }, [duration]);

  const seekTo = useCallback((sec) => {
    const a = audioRef.current;
    if (!a.src) {
      if (currentSong) playSong(currentSong, null, sec);
      return;
    }
    a.currentTime = sec;
    setCurrentTime(sec);
  }, [currentSong, playSong]);

  // --- Audio Element Listeners + A-B Loop ---
  useEffect(() => {
    const audio = audioRef.current;
    const onTime = () => {
      const t = audio.currentTime;
      setCurrentTime(t);
      if (loopA !== null && loopB !== null && loopB > loopA && t >= loopB) {
        audio.currentTime = loopA;
      }
      listenTickRef.current += 1;
      if (listenTickRef.current >= 20) {
        listenTickRef.current = 0;
        if (!audio.paused && currentSongId) {
          setSettings((prev) => ({
            ...prev,
            lastTrackId: currentSongId,
            lastPosition: t,
            totalListenSec: (prev.totalListenSec || 0) + 5,
          }));
        }
      }
    };
    const onMeta = () => {
      const d = audio.duration;
      if (Number.isFinite(d) && d > 0) {
        setDuration(d);
        if (currentSongId) {
          setSongs((prev) => prev.map((s) => (
            s.id === currentSongId && (!s.duration || s.duration === 0) ? { ...s, duration: d } : s
          )));
        }
      }
    };
    const onEnd = () => handleNext(true);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('ended', onEnd);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onMeta);
      audio.removeEventListener('ended', onEnd);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, [currentSongId, handleNext, loopA, loopB]);

  // --- Media Session API (Android Lock Screen Controls) ---
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentSong) return;
    try {
      const albumCover = albums.find((a) => currentSong.albumIds?.includes(a.id) && a.cover)?.cover;
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: currentSong.title,
        artist: currentSong.artist || (currentSong.isVoiceNote ? 'Voice Note' : 'Mokkaw Jonna Begum'),
        album: albums.find((a) => currentSong.albumIds?.includes(a.id))?.name || 'MP<3',
        artwork: albumCover ? [{ src: albumCover, sizes: '512x512', type: 'image/png' }] : [],
      });
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => handlePrev());
      navigator.mediaSession.setActionHandler('nexttrack', () => handleNext(false));
      navigator.mediaSession.setActionHandler('seekbackward', () => seekBy(-10));
      navigator.mediaSession.setActionHandler('seekforward', () => seekBy(10));
    } catch {}
  }, [albums, currentSong, handleNext, handlePrev, seekBy, togglePlay]);

  // --- Live Canvas Audio Visualizer ---
  useEffect(() => {
    if (!showFullPlayer || playerSubTab !== 'player' || settings.vizStyle === 'off' || !vizCanvasRef.current) {
      if (vizRafRef.current) cancelAnimationFrame(vizRafRef.current);
      return;
    }
    const canvas = vizCanvasRef.current;
    const ctx2d = canvas.getContext('2d');
    const analyser = analyserRef.current;
    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx2d.clearRect(0, 0, w, h);
      const acc = (ACCENTS.find((a) => a.id === settings.accent) || ACCENTS[0]).color;
      if (analyser && isPlaying) {
        if (settings.vizStyle === 'bars') {
          const data = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(data);
          const count = 32;
          const step = w / count;
          ctx2d.fillStyle = acc;
          for (let i = 0; i < count; i++) {
            const val = data[Math.floor((i * data.length) / count)] / 255;
            const barH = Math.max(3, val * (h - 8));
            ctx2d.fillRect(i * step + 2, h - barH - 4, step - 4, barH);
          }
        } else {
          const data = new Uint8Array(analyser.fftSize);
          analyser.getByteTimeDomainData(data);
          ctx2d.strokeStyle = acc;
          ctx2d.lineWidth = 2;
          ctx2d.beginPath();
          for (let i = 0; i < data.length; i++) {
            const x = (i / (data.length - 1)) * w;
            const y = (data[i] / 255) * h;
            if (i === 0) ctx2d.moveTo(x, y);
            else ctx2d.lineTo(x, y);
          }
          ctx2d.stroke();
        }
      } else {
        ctx2d.strokeStyle = 'rgba(139,139,152,0.35)';
        ctx2d.lineWidth = 2;
        ctx2d.beginPath();
        ctx2d.moveTo(8, h / 2);
        ctx2d.lineTo(w - 8, h / 2);
        ctx2d.stroke();
      }
      vizRafRef.current = requestAnimationFrame(draw);
    };
    vizRafRef.current = requestAnimationFrame(draw);
    return () => { if (vizRafRef.current) cancelAnimationFrame(vizRafRef.current); };
  }, [isPlaying, playerSubTab, settings.accent, settings.vizStyle, showFullPlayer]);

  // --- File / Folder Import ---
  const triggerImport = (hidden = false, albumId = null, folder = false) => {
    importTargetRef.current = { hidden, albumId };
    if (folder) folderInputRef.current?.click();
    else fileInputRef.current?.click();
  };

  const ingestFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => {
      if (f.type && f.type.startsWith('audio/')) return true;
      return /\.(mp3|m4a|opus|ogg|wav|aac|flac|amr|webm|3gp|wma)$/i.test(f.name || '');
    });
    if (!files.length) {
      notify('No supported audio files selected');
      return;
    }
    const { hidden, albumId } = importTargetRef.current;
    const added = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setProgressTask({ label: `Importing ${i + 1}/${files.length}...`, pct: Math.round(((i + 1) / files.length) * 100) });
      const id = uid('song');
      await saveBlob(id, f);
      const dur = await getAudioDuration(f);
      const meta = parseWhatsAppMeta(f.name, f.lastModified);
      added.push({
        id,
        title: meta.cleanTitle,
        originalName: f.name,
        artist: meta.isVoiceNote ? 'WhatsApp' : '',
        mimeType: f.type || 'audio/mpeg',
        size: f.size || 0,
        duration: dur,
        addedAt: new Date().toISOString(),
        recordedAt: meta.recordedAt,
        isVoiceNote: meta.isVoiceNote,
        isWhatsAppRaw: meta.isWhatsAppRaw,
        source: 'import',
        favorite: false,
        hidden: Boolean(hidden),
        albumIds: albumId ? [albumId] : [],
        notes: '',
        moments: [],
        playCount: 0,
        lastPlayedAt: null,
      });
    }
    setProgressTask(null);
    setSongs((prev) => [...added, ...prev]);
    estimateStorage().then(setStorageEst);
    notify(`Added ${added.length} audio file${added.length > 1 ? 's' : ''}`);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    importTargetRef.current = { hidden: activeTab === 'vault', albumId: selectedAlbumId };
    ingestFiles(e.dataTransfer?.files);
  };

  // --- Recording Studio Logic ---
  const stopRecMeter = () => {
    if (recRafRef.current) cancelAnimationFrame(recRafRef.current);
    if (recCtxRef.current) { recCtxRef.current.close().catch(() => {}); recCtxRef.current = null; }
  };

  const startRecMeter = (stream) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 64;
      src.connect(an);
      recCtxRef.current = ctx;
      recAnalyserRef.current = an;

      const draw = () => {
        const canvas = recCanvasRef.current;
        if (!canvas) { recRafRef.current = requestAnimationFrame(draw); return; }
        const c = canvas.getContext('2d');
        const data = new Uint8Array(an.frequencyBinCount);
        an.getByteFrequencyData(data);
        c.clearRect(0, 0, canvas.width, canvas.height);
        c.fillStyle = '#ef4444';
        const count = 24;
        const step = canvas.width / count;
        for (let i = 0; i < count; i++) {
          const val = data[Math.floor((i * data.length) / count)] / 255;
          const bh = Math.max(4, val * (canvas.height - 8));
          c.fillRect(i * step + 3, (canvas.height - bh) / 2, step - 6, bh);
        }
        recRafRef.current = requestAnimationFrame(draw);
      };
      recRafRef.current = requestAnimationFrame(draw);
    } catch {}
  };

  const startRecording = async () => {
    setRecError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setRecError('Microphone recording is not available on this device.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          noiseSuppression: settings.noiseSuppression,
          echoCancellation: settings.echoCancellation,
          autoGainControl: settings.autoGain,
        },
      });
      recStreamRef.current = stream;
      const mime = pickRecorderMime();
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || mime || 'audio/webm';
        const blob = new Blob(recChunksRef.current, { type });
        if (recDraftUrl) URL.revokeObjectURL(recDraftUrl);
        const url = URL.createObjectURL(blob);
        const now = new Date();
        setRecDraftBlob(blob);
        setRecDraftUrl(url);
        setRecDraftTitle(`Recording • ${formatShortDate(now.toISOString())} ${now.toTimeString().slice(0, 5)}`);
        setRecState('review');
        stopRecMeter();
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start(250);
      recAccumRef.current = 0;
      recStartRef.current = Date.now();
      setRecMs(0);
      setRecState('recording');
      startRecMeter(stream);
      recTimerRef.current = setInterval(() => {
        setRecMs(recAccumRef.current + (Date.now() - recStartRef.current));
      }, 100);
    } catch {
      setRecError('Microphone permission denied. Allow mic access in Android App Settings.');
    }
  };

  const pauseOrResumeRecording = () => {
    const r = mediaRecorderRef.current;
    if (!r) return;
    if (recState === 'recording' && r.pause) {
      r.pause();
      recAccumRef.current += Date.now() - recStartRef.current;
      clearInterval(recTimerRef.current);
      setRecState('paused');
    } else if (recState === 'paused' && r.resume) {
      r.resume();
      recStartRef.current = Date.now();
      setRecState('recording');
      recTimerRef.current = setInterval(() => {
        setRecMs(recAccumRef.current + (Date.now() - recStartRef.current));
      }, 100);
    }
  };

  const stopRecording = () => {
    clearInterval(recTimerRef.current);
    const r = mediaRecorderRef.current;
    if (r && r.state !== 'inactive') r.stop();
  };

  const discardRecording = () => {
    if (recDraftUrl) URL.revokeObjectURL(recDraftUrl);
    setRecDraftBlob(null);
    setRecDraftUrl('');
    setRecDraftAlbumIds([]);
    setRecDraftHidden(false);
    setRecMs(0);
    setRecState('idle');
  };

  const saveRecordingToLibrary = async () => {
    if (!recDraftBlob) return;
    const id = uid('rec');
    const ext = recDraftBlob.type.includes('mp4') ? 'm4a' : recDraftBlob.type.includes('ogg') ? 'ogg' : 'webm';
    const title = recDraftTitle.trim() || `Recording ${formatShortDate(new Date().toISOString())}`;
    const filename = `${title.replace(/[^\w\s-]/g, '').trim()}.${ext}`;
    await saveBlob(id, recDraftBlob);
    const dur = (await getAudioDuration(recDraftBlob)) || recMs / 1000;
    const now = new Date().toISOString();
    const song = {
      id,
      title,
      originalName: filename,
      artist: recDraftArtist.trim() || 'Mokkaw',
      mimeType: recDraftBlob.type || 'audio/webm',
      size: recDraftBlob.size,
      duration: dur,
      addedAt: now,
      recordedAt: now,
      isVoiceNote: true,
      isWhatsAppRaw: false,
      source: 'recording',
      favorite: false,
      hidden: recDraftHidden,
      albumIds: recDraftAlbumIds,
      notes: '',
      moments: [],
      playCount: 0,
      lastPlayedAt: null,
    };
    setSongs((prev) => [song, ...prev]);
    discardRecording();
    estimateStorage().then(setStorageEst);
    notify(song.hidden ? 'Saved recording to Hidden Vault' : 'Recording saved to library');
  };

  const shareDraftBlob = async () => {
    if (!recDraftBlob) return;
    const ext = recDraftBlob.type.includes('mp4') ? 'm4a' : recDraftBlob.type.includes('ogg') ? 'ogg' : 'webm';
    const file = new File([recDraftBlob], `${recDraftTitle || 'recording'}.${ext}`, { type: recDraftBlob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ title: recDraftTitle || 'Recording', files: [file] }); return; } catch {}
    }
    const a = document.createElement('a');
    a.href = recDraftUrl;
    a.download = file.name;
    a.click();
    notify('Saved recording file to Downloads');
  };

  // --- Song Deletion with Real 6s Undo ---
  const deleteSongs = (ids) => {
    if (!ids.length) return;
    const idSet = new Set(ids);
    const removedSongs = songs.filter((s) => idSet.has(s.id));
    if (!removedSongs.length) return;
    const prevRecent = [...recentlyPlayed];
    setSongs((prev) => prev.filter((s) => !idSet.has(s.id)));
    setRecentlyPlayed((prev) => prev.filter((id) => !idSet.has(id)));
    setQueue((prev) => prev.filter((id) => !idSet.has(id)));
    if (idSet.has(currentSongId)) {
      audioRef.current.pause();
      setIsPlaying(false);
      setCurrentSongId(null);
      setShowFullPlayer(false);
    }
    setSelectMode(false);
    setSelectedIds([]);

    let undone = false;
    const purgeTimer = setTimeout(() => {
      if (!undone) {
        ids.forEach((id) => deleteBlob(id).catch(() => {}));
        estimateStorage().then(setStorageEst);
      }
    }, 6200);

    notify(`Removed ${removedSongs.length} song${removedSongs.length > 1 ? 's' : ''}`, () => {
      undone = true;
      clearTimeout(purgeTimer);
      setSongs((prev) => [...removedSongs, ...prev]);
      setRecentlyPlayed(prevRecent);
      notify('Restored!');
    });
  };

  // --- Song Helpers ---
  const toggleFav = (id) => setSongs((prev) => prev.map((s) => (s.id === id ? { ...s, favorite: !s.favorite } : s)));
  const toggleHideSongs = (ids, forceVal = null) => {
    setSongs((prev) => prev.map((s) => (
      ids.includes(s.id) ? { ...s, hidden: forceVal === null ? !s.hidden : forceVal } : s
    )));
    notify(`Updated visibility for ${ids.length} song(s)`);
    setSelectMode(false);
    setSelectedIds([]);
  };

  const playNextInQueue = (songId) => {
    setQueue((prev) => {
      const rest = prev.filter((id) => id !== songId);
      const curIdx = currentSongId ? rest.indexOf(currentSongId) : -1;
      rest.splice(curIdx + 1, 0, songId);
      return rest;
    });
    notify('Queued to play next');
  };

  const addToQueueEnd = (songId) => {
    setQueue((prev) => (prev.includes(songId) ? prev : [...prev, songId]));
    notify('Added to queue');
  };

  // --- Sharing & Downloading Actual Audio Files ---
  const shareSongIds = async (ids, label = 'MP<3') => {
    const chosen = songs.filter((s) => ids.includes(s.id));
    if (!chosen.length) return;
    const files = [];
    for (const s of chosen.slice(0, 15)) {
      const b = await getBlob(s.id);
      if (b) {
        const ext = (s.originalName || '').includes('.') ? s.originalName.split('.').pop() : 'mp3';
        const safeName = `${(s.title || 'audio').replace(/[\\/:*?"<>|]/g, '').trim()}.${ext}`;
        files.push(new File([b], safeName, { type: b.type || s.mimeType || 'audio/mpeg' }));
      }
    }
    if (files.length && navigator.canShare && navigator.canShare({ files })) {
      try {
        await navigator.share({ title: label, files });
        return;
      } catch {}
    }
    if (files.length === 1) {
      const a = document.createElement('a');
      const u = URL.createObjectURL(files[0]);
      a.href = u;
      a.download = files[0].name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 2000);
      notify('Saved audio to Downloads');
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: label, text: chosen.map((s) => `• ${s.title}`).join('\n') });
        return;
      } catch {}
    }
    notify('Use Export Backup in Settings to share multiple files');
  };

  const downloadSongFile = async (song) => {
    const b = await getBlob(song.id);
    if (!b) return notify('Audio missing');
    const ext = (song.originalName || '').includes('.') ? song.originalName.split('.').pop() : 'mp3';
    const url = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${song.title.replace(/[\\/:*?"<>|]/g, '')}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify('Downloaded audio file');
  };

  // --- Backup & Restore Hub ---
  const triggerDownloadJson = (obj, filename) => {
    const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const exportBackup = async ({ includeAudio = true, onlyAlbum = null }) => {
    const targetSongs = onlyAlbum
      ? songs.filter((s) => s.albumIds?.includes(onlyAlbum.id))
      : songs.filter((s) => (settings.includeVaultInBackup ? true : !s.hidden));
    const targetAlbums = onlyAlbum
      ? [onlyAlbum]
      : albums.filter((a) => (settings.includeVaultInBackup ? true : !a.hidden));

    const payload = {
      app: 'MP<3 - Mokkaw Jonna Begum',
      version: 2,
      exportedAt: new Date().toISOString(),
      includesAudio: includeAudio,
      albums: targetAlbums,
      songs: targetSongs,
      recentlyPlayed: onlyAlbum ? [] : recentlyPlayed,
      settings: onlyAlbum ? null : { ...settings, lastTrackId: null, lastPosition: 0 },
      audioData: {},
    };

    if (includeAudio && targetSongs.length > 0) {
      for (let i = 0; i < targetSongs.length; i++) {
        const s = targetSongs[i];
        setProgressTask({ label: `Packing audio ${i + 1}/${targetSongs.length}...`, pct: Math.round(((i + 1) / targetSongs.length) * 100) });
        const b = await getBlob(s.id);
        if (b) {
          payload.audioData[s.id] = await blobToBase64(b);
        }
      }
    }
    setProgressTask(null);
    const tag = onlyAlbum ? `album-${onlyAlbum.name.replace(/\W+/g, '_')}` : includeAudio ? 'full-with-audio' : 'metadata-only';
    triggerDownloadJson(payload, `mokkaw-mp3-${tag}-${new Date().toISOString().slice(0, 10)}.json`);
    notify(`Exported ${targetSongs.length} song(s)${includeAudio ? ' with audio' : ''}`);
  };

  const handleRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setProgressTask({ label: 'Reading backup...', pct: 10 });
      const text = await file.text();
      const parsed = JSON.parse(text);
      const inSongs = Array.isArray(parsed.songs) ? parsed.songs : [];
      const inAlbums = Array.isArray(parsed.albums) ? parsed.albums : [];
      const audioMap = parsed.audioData || {};
      const audioKeys = Object.keys(audioMap);

      if (settings.backupMode === 'replace') {
        await clearAllBlobs();
      }
      for (let i = 0; i < audioKeys.length; i++) {
        const k = audioKeys[i];
        setProgressTask({ label: `Restoring audio ${i + 1}/${audioKeys.length}...`, pct: Math.round(((i + 1) / audioKeys.length) * 100) });
        const metaSong = inSongs.find((s) => s.id === k);
        const blob = base64ToBlob(audioMap[k], metaSong?.mimeType || 'audio/mpeg');
        await saveBlob(k, blob);
      }
      if (settings.backupMode === 'replace') {
        setSongs(inSongs);
        setAlbums(inAlbums);
        setRecentlyPlayed(Array.isArray(parsed.recentlyPlayed) ? parsed.recentlyPlayed : []);
        if (parsed.settings) setSettings((prev) => ({ ...prev, ...parsed.settings }));
      } else {
        setAlbums((prev) => {
          const map = new Map(prev.map((a) => [a.id, a]));
          inAlbums.forEach((a) => map.set(a.id, a));
          return Array.from(map.values());
        });
        setSongs((prev) => {
          const map = new Map(prev.map((s) => [s.id, s]));
          inSongs.forEach((s) => map.set(s.id, s));
          return Array.from(map.values());
        });
      }
      setProgressTask(null);
      estimateStorage().then(setStorageEst);
      notify(`Restored ${inSongs.length} song(s) & ${inAlbums.length} album(s)`);
    } catch {
      setProgressTask(null);
      notify('Invalid backup file');
    }
  };

  // --- Album CRUD & Reorder ---
  const openNewAlbum = (hidden = false) => {
    setAlbumForm({ name: '', desc: '', cover: null, emoji: '🌽', gradient: ALBUM_GRADIENTS[1], hidden });
    setAlbumModal({ mode: 'new' });
  };

  const openEditAlbum = (album) => {
    setAlbumForm({
      name: album.name,
      desc: album.desc || '',
      cover: album.cover || null,
      emoji: album.emoji || '🌽',
      gradient: album.gradient || ALBUM_GRADIENTS[0],
      hidden: Boolean(album.hidden),
    });
    setAlbumModal({ mode: 'edit', album });
  };

  const saveAlbumModal = () => {
    if (!albumForm.name.trim()) return notify('Enter an album name');
    if (albumModal.mode === 'new') {
      const a = {
        id: uid('alb'),
        name: albumForm.name.trim(),
        desc: albumForm.desc.trim(),
        cover: albumForm.cover,
        emoji: albumForm.emoji,
        gradient: albumForm.gradient,
        hidden: Boolean(albumForm.hidden),
        createdAt: new Date().toISOString(),
      };
      setAlbums((prev) => [...prev, a]);
      notify('Album created');
    } else {
      setAlbums((prev) => prev.map((a) => (a.id === albumModal.album.id ? { ...a, ...albumForm, name: albumForm.name.trim(), desc: albumForm.desc.trim() } : a)));
      notify('Album updated');
    }
    setAlbumModal(null);
  };

  const moveAlbum = (albumId, dir) => {
    setAlbums((prev) => {
      const idx = prev.findIndex((a) => a.id === albumId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const confirmDeleteAlbum = (album, deleteSongsToo) => {
    let deletedAny = false;
    if (deleteSongsToo) {
      const ids = songs.filter((s) => s.albumIds?.includes(album.id)).map((s) => s.id);
      if (ids.length) {
        deleteSongs(ids);
        deletedAny = true;
      }
    } else {
      setSongs((prev) => prev.map((s) => ({ ...s, albumIds: (s.albumIds || []).filter((id) => id !== album.id) })));
    }
    setAlbums((prev) => prev.filter((a) => a.id !== album.id));
    if (selectedAlbumId === album.id) setSelectedAlbumId(null);
    setDeleteAlbumModal(null);
    if (!deletedAny) notify('Album deleted');
  };

  // --- Tools: WhatsApp Cleaner, Bulk Rename, Duplicate Finder ---
  const rawWaSongs = useMemo(
    () => songs.filter((s) => /^(PTT|AUD|VN)[-_]?\d{8}/i.test(s.originalName || '') && s.title !== cleanWhatsAppTitle(s)),
    [songs]
  );

  const runWhatsAppCleaner = () => {
    if (!rawWaSongs.length) return notify('All WhatsApp names already look clean');
    setSongs((prev) => prev.map((s) => (
      /^(PTT|AUD|VN)[-_]?\d{8}/i.test(s.originalName || '')
        ? { ...s, title: cleanWhatsAppTitle(s), isWhatsAppRaw: false }
        : s
    )));
    notify(`Cleaned ${rawWaSongs.length} WhatsApp name(s)`);
  };

  const runBulkRename = () => {
    const scope = selectedIds.length ? new Set(selectedIds) : new Set(songs.filter((s) => !s.hidden).map((s) => s.id));
    let counter = 1;
    setSongs((prev) => prev.map((s) => {
      if (!scope.has(s.id)) return s;
      let t = s.title;
      if (bulkFind) t = t.split(bulkFind).join(bulkReplace);
      if (bulkPrefix) t = `${bulkPrefix}${t}`;
      if (bulkSuffix) t = `${t}${bulkSuffix}`;
      if (bulkNumber) {
        t = `${String(counter).padStart(2, '0')} - ${t}`;
        counter += 1;
      }
      return { ...s, title: t.trim() || s.title };
    }));
    setBulkRenameOpen(false);
    setBulkPrefix(''); setBulkSuffix(''); setBulkFind(''); setBulkReplace(''); setBulkNumber(false);
    notify('Bulk rename applied');
  };

  const duplicateGroups = useMemo(() => {
    const map = new Map();
    songs.forEach((s) => {
      const key = `${(s.originalName || '').toLowerCase()}__${s.size}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(s);
    });
    return Array.from(map.values()).filter((g) => g.length > 1);
  }, [songs]);

  // --- Filtered & Sorted Views ---
  const filterAndSort = useCallback((list) => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? list.filter((s) => (
        (s.title || '').toLowerCase().includes(q)
        || (s.artist || '').toLowerCase().includes(q)
        || (s.originalName || '').toLowerCase().includes(q)
        || (s.notes || '').toLowerCase().includes(q)
        || (s.moments || []).some((m) => (m.label || '').toLowerCase().includes(q))
        || (s.albumIds || []).some((aid) => albums.find((a) => a.id === aid)?.name.toLowerCase().includes(q))
      ))
      : list;

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'dateAsc': return new Date(a.addedAt) - new Date(b.addedAt);
        case 'recDesc': return new Date(b.recordedAt || b.addedAt) - new Date(a.recordedAt || a.addedAt);
        case 'recAsc': return new Date(a.recordedAt || a.addedAt) - new Date(b.recordedAt || b.addedAt);
        case 'durDesc': return (b.duration || 0) - (a.duration || 0);
        case 'durAsc': return (a.duration || 0) - (b.duration || 0);
        case 'nameAsc': return (a.title || '').localeCompare(b.title || '');
        case 'nameDesc': return (b.title || '').localeCompare(a.title || '');
        case 'favs': return Number(b.favorite) - Number(a.favorite) || new Date(b.addedAt) - new Date(a.addedAt);
        case 'plays': return (b.playCount || 0) - (a.playCount || 0);
        case 'sizeDesc': return (b.size || 0) - (a.size || 0);
        default: return new Date(b.addedAt) - new Date(a.addedAt);
      }
    });
  }, [albums, searchQuery, sortBy]);

  const publicSongs = useMemo(() => songs.filter((s) => !s.hidden), [songs]);
  const hiddenSongs = useMemo(() => songs.filter((s) => s.hidden), [songs]);
  const publicAlbums = useMemo(() => albums.filter((a) => !a.hidden), [albums]);
  const hiddenAlbums = useMemo(() => albums.filter((a) => a.hidden), [albums]);

  const visibleLibrarySongs = useMemo(() => {
    let base = activeTab === 'vault' ? hiddenSongs : publicSongs;
    if (selectedAlbumId) {
      base = songs.filter((s) => s.albumIds?.includes(selectedAlbumId) && (activeTab === 'vault' ? true : !s.hidden));
    } else if (activeTab === 'library') {
      if (libraryFilter === 'voice') base = base.filter((s) => s.isVoiceNote);
      else if (libraryFilter === 'music') base = base.filter((s) => !s.isVoiceNote);
      else if (libraryFilter === 'favs') base = base.filter((s) => s.favorite);
      else if (libraryFilter === 'unassigned') base = base.filter((s) => !s.albumIds?.length);
      else if (libraryFilter === 'notes') base = base.filter((s) => (s.notes || '').trim() || (s.moments || []).length > 0);
    }
    return filterAndSort(base);
  }, [activeTab, filterAndSort, hiddenSongs, libraryFilter, publicSongs, selectedAlbumId, songs]);

  const homeSearchHits = useMemo(() => (searchQuery.trim() ? filterAndSort(publicSongs) : []), [filterAndSort, publicSongs, searchQuery]);

  const recentPlayedSongs = useMemo(
    () => recentlyPlayed.map((id) => publicSongs.find((s) => s.id === id)).filter(Boolean).slice(0, 8),
    [publicSongs, recentlyPlayed]
  );
  const topPlayedSongs = useMemo(
    () => [...publicSongs].filter((s) => (s.playCount || 0) >= 2).sort((a, b) => (b.playCount || 0) - (a.playCount || 0)).slice(0, 4),
    [publicSongs]
  );
  const onThisDaySongs = useMemo(() => {
    const now = new Date();
    return publicSongs.filter((s) => {
      const d = new Date(s.recordedAt || s.addedAt);
      return d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() < now.getFullYear();
    });
  }, [publicSongs]);

  const recordingsList = useMemo(() => songs.filter((s) => s.source === 'recording' && !s.hidden), [songs]);

  const totalSize = useMemo(() => songs.reduce((sum, s) => sum + (s.size || 0), 0), [songs]);
  const totalDuration = useMemo(() => songs.reduce((sum, s) => sum + (s.duration || 0), 0), [songs]);

  // --- Vault Keypad ---
  const pressPinKey = (digit) => {
    setPinError('');
    if (pinDigits.length >= settings.vaultPin.length) return;
    const next = pinDigits + digit;
    setPinDigits(next);
    if (next.length === settings.vaultPin.length) {
      if (next === settings.vaultPin) {
        setVaultUnlocked(true);
        setPinDigits('');
        notify('Vault unlocked');
      } else {
        setPinError('Incorrect PIN');
        setTimeout(() => setPinDigits(''), 350);
      }
    }
  };

  const verifyForgotDate = () => {
    if (recoveryInput.trim() === RECOVERY_DATE) {
      setVaultUnlocked(true);
      setShowForgot(false);
      setRecoveryInput('');
      setPinError('');
      notify('Vault unlocked');
    } else {
      setPinError('Wrong date — ask Shyam!');
    }
  };

  // --- Reusable Render Helpers ---
  const getAlbumArt = (song) => albums.find((a) => song.albumIds?.includes(a.id) && a.cover)?.cover || null;

  const renderSongRow = (song, listContext) => {
    const active = currentSongId === song.id;
    const checked = selectedIds.includes(song.id);
    const cover = getAlbumArt(song);
    return (
      <div
        key={song.id}
        className={`song-row ${settings.compact ? 'compact' : ''} ${active ? 'playing' : ''}`}
        onClick={() => {
          if (selectMode) {
            setSelectedIds((prev) => (prev.includes(song.id) ? prev.filter((x) => x !== song.id) : [...prev, song.id]));
          } else {
            playSong(song, listContext);
          }
        }}
      >
        {selectMode ? (
          <Icon name={checked ? 'checkSq' : 'sq'} size={20} style={{ color: checked ? 'var(--accent)' : 'var(--text-muted)' }} />
        ) : (
          <div className="song-art">
            {cover ? <img src={cover} alt="" /> : <Icon name={song.source === 'recording' ? 'mic' : song.isVoiceNote ? 'mic' : 'music'} size={18} style={{ color: active ? 'var(--accent)' : undefined }} />}
          </div>
        )}
        <div className="flex-1">
          <p className="md bold truncate" style={{ margin: 0, color: active ? 'var(--accent)' : 'var(--text)' }}>{song.title}</p>
          <p className="xs muted truncate" style={{ margin: '2px 0 0' }}>
            {song.artist ? `${song.artist} • ` : ''}
            {formatDuration(song.duration)} • {formatShortDate(song.recordedAt || song.addedAt)}
            {(song.playCount || 0) > 0 ? ` • ${song.playCount}x` : ''}
          </p>
        </div>
        {!selectMode && (
          <div className="row" style={{ gap: 2 }} onClick={(e) => e.stopPropagation()}>
            <button className="icon-btn ghost" onClick={() => toggleFav(song.id)} aria-label="Favorite">
              <Icon name="heart" size={16} filled={song.favorite} style={{ color: song.favorite ? 'var(--accent)' : 'var(--text-muted)' }} />
            </button>
            <button className="icon-btn ghost" onClick={() => deleteSongs([song.id])} aria-label="Delete">
              <Icon name="trash" size={15} style={{ color: 'var(--text-muted)' }} />
            </button>
            <button className="icon-btn ghost" onClick={() => setSongMenu(song)} aria-label="More">
              <Icon name="more" size={16} style={{ color: 'var(--text-muted)' }} />
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderAlbumGrid = (list, isVaultView = false) => (
    <div className="grid-2">
      {list.map((alb, idx) => {
        const count = songs.filter((s) => s.albumIds?.includes(alb.id)).length;
        const checked = selectedAlbumIds.includes(alb.id);
        return (
          <div key={alb.id} className={`album-card ${checked ? 'selected' : ''}`}>
            <div
              className="album-cover"
              style={{ background: alb.gradient || ALBUM_GRADIENTS[0] }}
              onClick={() => {
                if (albumSelectMode) {
                  setSelectedAlbumIds((prev) => (prev.includes(alb.id) ? prev.filter((x) => x !== alb.id) : [...prev, alb.id]));
                } else {
                  setSelectedAlbumId(alb.id);
                }
              }}
            >
              {alb.cover ? <img src={alb.cover} alt={alb.name} /> : <span>{alb.emoji || '🌽'}</span>}
              {albumSelectMode && (
                <div style={{ position: 'absolute', top: 8, left: 8, background: 'rgba(0,0,0,0.65)', borderRadius: 6, padding: 2 }}>
                  <Icon name={checked ? 'checkSq' : 'sq'} size={18} style={{ color: checked ? 'var(--accent)' : '#fff' }} />
                </div>
              )}
            </div>
            <div style={{ padding: '10px 10px 6px' }} onClick={() => !albumSelectMode && setSelectedAlbumId(alb.id)}>
              <p className="md bold truncate" style={{ margin: 0 }}>{alb.name}</p>
              <p className="xs muted truncate" style={{ margin: '2px 0 0' }}>{count} song{count === 1 ? '' : 's'}{alb.desc ? ` • ${alb.desc}` : ''}</p>
            </div>
            <div className="row-between" style={{ padding: '4px 8px 8px', borderTop: '1px solid var(--border)' }}>
              <div className="row" style={{ gap: 2 }}>
                <button className="icon-btn ghost" onClick={() => moveAlbum(alb.id, -1)} disabled={idx === 0}><Icon name="chevLeft" size={14} /></button>
                <button className="icon-btn ghost" onClick={() => moveAlbum(alb.id, 1)} disabled={idx === list.length - 1}><Icon name="chevRight" size={14} /></button>
              </div>
              <div className="row" style={{ gap: 2 }}>
                <button
                  className="icon-btn ghost"
                  onClick={() => {
                    const trackList = songs.filter((s) => s.albumIds?.includes(alb.id) && (isVaultView ? true : !s.hidden));
                    if (!trackList.length) return notify('Album is empty');
                    setShuffle(true);
                    const sh = shuffleArray(trackList);
                    playSong(sh[0], sh);
                  }}
                >
                  <Icon name="shuffle" size={14} style={{ color: 'var(--accent)' }} />
                </button>
                <button className="icon-btn ghost" onClick={() => openEditAlbum(alb)}><Icon name="edit" size={14} /></button>
                <button className="icon-btn ghost" onClick={() => setDeleteAlbumModal(alb)}><Icon name="trash" size={14} style={{ color: 'var(--danger)' }} /></button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  // --- Shared Album Detail View ---
  const renderAlbumDetail = () => {
    const albTracks = visibleLibrarySongs;
    const totalDur = albTracks.reduce((sum, s) => sum + (s.duration || 0), 0);
    return (
      <div className="col" style={{ gap: 12 }}>
        <div className="row-between">
          <button className="btn btn-pill" onClick={() => { setSelectedAlbumId(null); setSelectMode(false); setSelectedIds([]); }}>
            <Icon name="chevLeft" size={15} /> Back
          </button>
          <div className="row" style={{ gap: 6 }}>
            <button className="icon-btn" onClick={() => exportBackup({ includeAudio: true, onlyAlbum: selectedAlbum })} title="Export album with audio">
              <Icon name="download" size={16} />
            </button>
            <button className="icon-btn" onClick={() => shareSongIds(albTracks.map((s) => s.id), selectedAlbum.name)} title="Share album">
              <Icon name="share" size={16} />
            </button>
            <button className="icon-btn" onClick={() => openEditAlbum(selectedAlbum)} title="Edit album">
              <Icon name="edit" size={16} />
            </button>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <div
            className="song-art"
            style={{ width: 76, height: 76, borderRadius: 16, fontSize: 32, background: selectedAlbum.gradient || ALBUM_GRADIENTS[0] }}
          >
            {selectedAlbum.cover ? <img src={selectedAlbum.cover} alt="" /> : <span>{selectedAlbum.emoji || '🌽'}</span>}
          </div>
          <div className="flex-1">
            <h2 style={{ margin: 0, fontSize: 19 }}>{selectedAlbum.name}</h2>
            {selectedAlbum.desc && <p className="xs muted" style={{ margin: '3px 0 0' }}>{selectedAlbum.desc}</p>}
            <p className="xs dim" style={{ margin: '4px 0 0' }}>{albTracks.length} songs • {formatDuration(totalDur)}</p>
          </div>
        </div>

        <div className="row-wrap">
          <button className="btn btn-primary btn-pill" onClick={() => albTracks.length ? playSong(albTracks[0], albTracks) : notify('Add songs first')}>
            <Icon name="play" size={14} filled /> Play All
          </button>
          <button className="btn btn-pill" onClick={() => { if (!albTracks.length) return notify('Add songs first'); setShuffle(true); const s = shuffleArray(albTracks); playSong(s[0], s); }}>
            <Icon name="shuffle" size={14} /> Shuffle
          </button>
          <button className="btn btn-pill" onClick={() => triggerImport(Boolean(selectedAlbum.hidden), selectedAlbum.id)}>
            <Icon name="plus" size={14} /> Add Songs
          </button>
          <button className="btn btn-pill" onClick={() => { setSelectMode(!selectMode); setSelectedIds([]); }}>
            {selectMode ? 'Done' : 'Select'}
          </button>
          <select className="select" style={{ width: 'auto', padding: '6px 10px', fontSize: 12 }} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="dateDesc">Newest</option>
            <option value="dateAsc">Oldest</option>
            <option value="recDesc">Recorded ↓</option>
            <option value="recAsc">Recorded ↑</option>
            <option value="durDesc">Longest</option>
            <option value="durAsc">Shortest</option>
            <option value="nameAsc">A–Z</option>
            <option value="nameDesc">Z–A</option>
            <option value="favs">Favorites</option>
            <option value="plays">Most Played</option>
          </select>
        </div>

        {selectMode && (
          <div className="bulk-bar">
            <div className="row-between">
              <span className="xs bold">{selectedIds.length} selected</span>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn btn-pill" onClick={() => setSelectedIds(albTracks.map((s) => s.id))}>All</button>
                <button className="btn btn-pill" onClick={() => setSelectedIds([])}>Clear</button>
              </div>
            </div>
            <div className="row-wrap">
              <button className="btn btn-pill" onClick={() => { setSongs((prev) => prev.map((s) => (selectedIds.includes(s.id) ? { ...s, favorite: true } : s))); notify('Favorited'); }}>Fav</button>
              <button className="btn btn-pill" onClick={() => setAssignAlbumIds(selectedIds)}>Albums</button>
              <button className="btn btn-pill" onClick={() => toggleHideSongs(selectedIds)}>{activeTab === 'vault' ? 'Unhide' : 'Hide'}</button>
              <button className="btn btn-pill" onClick={() => shareSongIds(selectedIds)}>Share</button>
              <button className="btn btn-danger btn-pill" onClick={() => deleteSongs(selectedIds)}>Delete</button>
            </div>
          </div>
        )}

        <div className="col">
          {albTracks.length === 0 ? (
            <div className="dropzone">
              <p className="sm muted" style={{ margin: '0 0 10px' }}>No songs inside this album yet.</p>
              <button className="btn btn-primary" onClick={() => triggerImport(Boolean(selectedAlbum.hidden), selectedAlbum.id)}>
                <Icon name="plus" size={16} /> Import Audio Here
              </button>
            </div>
          ) : albTracks.map((s) => renderSongRow(s, albTracks))}
        </div>
      </div>
    );
  };

  return (
    <div
      className="app-shell"
      onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
    >
      {/* Hidden File Inputs */}
      <input ref={fileInputRef} type="file" accept="audio/*,.opus,.ogg,.m4a,.mp3,.wav,.aac,.flac,.amr,.webm,.3gp" multiple style={{ display: 'none' }} onChange={(e) => { ingestFiles(e.target.files); e.target.value = ''; }} />
      <input ref={folderInputRef} type="file" webkitdirectory="" directory="" multiple style={{ display: 'none' }} onChange={(e) => { ingestFiles(e.target.files); e.target.value = ''; }} />
      <input ref={restoreInputRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleRestoreFile} />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          const r = new FileReader();
          r.onload = () => setAlbumForm((prev) => ({ ...prev, cover: r.result }));
          r.readAsDataURL(f);
        }}
      />

      {/* Sticky Topbar */}
      <header className="topbar">
        <div onClick={() => { setActiveTab('home'); setSelectedAlbumId(null); }} style={{ cursor: 'pointer' }}>
          <h1 className="brand-title">MP<span className="brand-heart">&lt;3</span></h1>
          <p className="brand-sub">Mokkaw Jonna Begum 🌽</p>
        </div>
        <div className="topbar-actions">
          <button className="btn btn-primary btn-pill" onClick={() => triggerImport(activeTab === 'vault' && vaultUnlocked, selectedAlbumId)}>
            <Icon name="plus" size={14} /> Add
          </button>
          <button
            className="icon-btn"
            onClick={() => { setActiveTab('vault'); setSelectedAlbumId(null); setSelectMode(false); }}
            title="Hidden Vault"
            style={{ borderColor: activeTab === 'vault' ? 'var(--accent)' : undefined }}
          >
            <Icon name={vaultUnlocked ? 'unlock' : 'lock'} size={16} style={{ color: activeTab === 'vault' || vaultUnlocked ? 'var(--accent)' : undefined }} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="content">
        {progressTask && (
          <div className="card card-tight col" style={{ gap: 6, borderColor: 'var(--accent)' }}>
            <div className="row-between xs bold">
              <span>{progressTask.label}</span>
              <span>{progressTask.pct}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progressTask.pct}%` }} />
            </div>
          </div>
        )}

        {dragActive && (
          <div className="dropzone active">
            <p className="md bold" style={{ margin: 0 }}>Drop MP3 or WhatsApp voice notes to import</p>
          </div>
        )}

        {(activeTab === 'home' || activeTab === 'library' || activeTab === 'albums') && !selectedAlbumId && (
          <div className="search-wrap">
            <span className="search-icon"><Icon name="search" size={16} /></span>
            <input
              className="input"
              placeholder="Search songs, voice notes, dates, notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button className="search-clear" onClick={() => setSearchQuery('')}><Icon name="x" size={16} /></button>
            )}
          </div>
        )}

        {/* HOME TAB */}
        {activeTab === 'home' && !selectedAlbumId && (
          searchQuery.trim() ? (
            <div className="col">
              <h2 className="section-title">Search Results ({homeSearchHits.length})</h2>
              {homeSearchHits.length ? homeSearchHits.map((s) => renderSongRow(s, homeSearchHits)) : <p className="sm muted" style={{ textAlign: 'center', padding: 24 }}>No matching songs found.</p>}
            </div>
          ) : (
            <>
              <div className="h-scroll">
                <button className="btn btn-pill active" onClick={() => setActiveTab('record')}><Icon name="mic" size={13} /> Record</button>
                <button className="btn btn-pill" onClick={() => { setLibraryFilter('favs'); setActiveTab('library'); }}><Icon name="heart" size={13} /> Favorites ({publicSongs.filter((s) => s.favorite).length})</button>
                <button className="btn btn-pill" onClick={() => { setLibraryFilter('voice'); setActiveTab('library'); }}><Icon name="mic" size={13} /> Voice Notes ({publicSongs.filter((s) => s.isVoiceNote).length})</button>
                <button className="btn btn-pill" onClick={() => setActiveTab('albums')}><Icon name="disc" size={13} /> Albums ({publicAlbums.length})</button>
                <button className="btn btn-pill" onClick={() => { setLibraryFilter('all'); setActiveTab('library'); }}><Icon name="list" size={13} /> All ({publicSongs.length})</button>
              </div>

              {publicSongs.length === 0 && (
                <div className="dropzone col" style={{ alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 56, height: 56, borderRadius: 18, background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28 }}>🌽</div>
                  <div>
                    <p className="lg bold" style={{ margin: 0 }}>Ready for her songs &amp; voice notes</p>
                    <p className="xs muted" style={{ margin: '5px 0 0' }}>Stored offline on this phone. Import MP3s, WhatsApp voice notes, entire folders, or record straight in.</p>
                  </div>
                  <div className="row-wrap" style={{ justifyContent: 'center' }}>
                    <button className="btn btn-primary" onClick={() => triggerImport(false, null, false)}>
                      <Icon name="plus" size={15} /> Import Files
                    </button>
                    <button className="btn" onClick={() => triggerImport(false, null, true)}>
                      <Icon name="folder" size={15} /> Import Folder
                    </button>
                    <button className="btn" onClick={() => setActiveTab('record')}>
                      <Icon name="mic" size={15} /> Record
                    </button>
                  </div>
                </div>
              )}

              {recentPlayedSongs.length > 0 && (
                <section className="col">
                  <div className="row-between">
                    <h2 className="section-title">Recently Played</h2>
                    <Icon name="clock" size={15} style={{ color: 'var(--text-muted)' }} />
                  </div>
                  <div className="h-scroll">
                    {recentPlayedSongs.map((s) => {
                      const active = currentSongId === s.id;
                      return (
                        <div key={s.id} className={`recent-card ${active ? 'playing' : ''}`} onClick={() => playSong(s, publicSongs)}>
                          <div className="row-between">
                            <span className="badge accent">{s.isVoiceNote ? 'VOICE' : 'MP3'}</span>
                            <span className="xs dim">{formatDuration(s.duration)}</span>
                          </div>
                          <div>
                            <p className="sm bold truncate" style={{ margin: 0 }}>{s.title}</p>
                            <p className="xs muted truncate" style={{ margin: '2px 0 0' }}>{s.artist || formatShortDate(s.recordedAt || s.addedAt)}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {publicAlbums.length > 0 && (
                <section className="col">
                  <div className="row-between">
                    <h2 className="section-title">Albums</h2>
                    <button className="xs bold" style={{ color: 'var(--accent)' }} onClick={() => setActiveTab('albums')}>Manage</button>
                  </div>
                  <div className="h-scroll">
                    {publicAlbums.map((alb) => (
                      <div key={alb.id} className="album-mini-card" onClick={() => { setSelectedAlbumId(alb.id); setActiveTab('albums'); }}>
                        <div className="album-cover" style={{ background: alb.gradient || ALBUM_GRADIENTS[0] }}>
                          {alb.cover ? <img src={alb.cover} alt="" /> : <span>{alb.emoji || '🌽'}</span>}
                        </div>
                        <div style={{ padding: 8 }}>
                          <p className="sm bold truncate" style={{ margin: 0 }}>{alb.name}</p>
                          <p className="xs muted" style={{ margin: '2px 0 0' }}>{songs.filter((s) => s.albumIds?.includes(alb.id)).length} songs</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {publicSongs.length > 0 && (
                <section className="col">
                  <div className="row-between">
                    <h2 className="section-title">Recently Added</h2>
                    <button className="xs bold" style={{ color: 'var(--accent)' }} onClick={() => { setLibraryFilter('all'); setActiveTab('library'); }}>See all</button>
                  </div>
                  {publicSongs.slice(0, 5).map((s) => renderSongRow(s, publicSongs))}
                </section>
              )}

              {topPlayedSongs.length > 0 && (
                <section className="col">
                  <h2 className="section-title">Most Played</h2>
                  {topPlayedSongs.map((s) => renderSongRow(s, topPlayedSongs))}
                </section>
              )}

              {onThisDaySongs.length > 0 && (
                <section className="col">
                  <h2 className="section-title">On This Day</h2>
                  {onThisDaySongs.map((s) => renderSongRow(s, onThisDaySongs))}
                </section>
              )}
            </>
          )
        )}

        {/* ALBUMS TAB */}
        {activeTab === 'albums' && (
          selectedAlbum ? renderAlbumDetail() : (
            <div className="col" style={{ gap: 12 }}>
              <div className="row-between">
                <h2 className="section-title" style={{ fontSize: 18 }}>Albums &amp; Folders</h2>
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn btn-pill" onClick={() => { setAlbumSelectMode(!albumSelectMode); setSelectedAlbumIds([]); }}>
                    {albumSelectMode ? 'Done' : 'Select'}
                  </button>
                  <button className="btn btn-primary btn-pill" onClick={() => openNewAlbum(false)}>
                    <Icon name="folderPlus" size={14} /> New
                  </button>
                </div>
              </div>

              {albumSelectMode && (
                <div className="bulk-bar">
                  <div className="row-between">
                    <span className="xs bold">{selectedAlbumIds.length} album(s) selected</span>
                    <div className="row" style={{ gap: 6 }}>
                      <button className="btn btn-pill" onClick={() => setSelectedAlbumIds(publicAlbums.map((a) => a.id))}>All</button>
                      <button className="btn btn-pill" onClick={() => setSelectedAlbumIds([])}>Clear</button>
                    </div>
                  </div>
                  <div className="row-wrap">
                    <button
                      className="btn btn-pill"
                      onClick={() => {
                        const sIds = songs.filter((s) => s.albumIds?.some((id) => selectedAlbumIds.includes(id))).map((s) => s.id);
                        shareSongIds(sIds, 'Selected Albums');
                      }}
                    >
                      Share
                    </button>
                    <button
                      className="btn btn-pill"
                      onClick={() => {
                        setAlbums((prev) => prev.map((a) => (selectedAlbumIds.includes(a.id) ? { ...a, hidden: true } : a)));
                        setAlbumSelectMode(false); setSelectedAlbumIds([]);
                        notify('Moved albums to Vault');
                      }}
                    >
                      Hide
                    </button>
                    <button
                      className="btn btn-danger btn-pill"
                      onClick={() => {
                        setAlbums((prev) => prev.filter((a) => !selectedAlbumIds.includes(a.id)));
                        setSongs((prev) => prev.map((s) => ({ ...s, albumIds: (s.albumIds || []).filter((id) => !selectedAlbumIds.includes(id)) })));
                        setAlbumSelectMode(false); setSelectedAlbumIds([]);
                        notify('Deleted albums (songs kept)');
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}

              {publicAlbums.length === 0 ? (
                <div className="dropzone">
                  <p className="sm muted" style={{ margin: '0 0 10px' }}>No albums created yet. Group songs &amp; voice notes into custom folders.</p>
                  <button className="btn btn-primary" onClick={() => openNewAlbum(false)}><Icon name="folderPlus" size={16} /> Create First Album</button>
                </div>
              ) : renderAlbumGrid(publicAlbums.filter((a) => !searchQuery.trim() || a.name.toLowerCase().includes(searchQuery.toLowerCase())), false)}
            </div>
          )
        )}

        {/* LIBRARY TAB */}
        {activeTab === 'library' && (
          selectedAlbum ? renderAlbumDetail() : (
            <div className="col" style={{ gap: 12 }}>
              <div className="h-scroll">
                {[
                  ['all', 'All Songs'],
                  ['favs', 'Favorites'],
                  ['voice', 'Voice Notes'],
                  ['music', 'Music'],
                  ['unassigned', 'No Album'],
                  ['notes', 'With Notes'],
                ].map(([id, label]) => (
                  <button key={id} className={`btn btn-pill ${libraryFilter === id ? 'active' : ''}`} onClick={() => setLibraryFilter(id)}>
                    {label}
                  </button>
                ))}
              </div>

              <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div className="row" style={{ gap: 6 }}>
                  <button className="btn btn-primary btn-pill" onClick={() => visibleLibrarySongs.length && playSong(visibleLibrarySongs[0], visibleLibrarySongs)}>
                    <Icon name="play" size={13} filled /> Play
                  </button>
                  <button className="btn btn-pill" onClick={() => { if (!visibleLibrarySongs.length) return; setShuffle(true); const s = shuffleArray(visibleLibrarySongs); playSong(s[0], s); }}>
                    <Icon name="shuffle" size={13} /> Shuffle
                  </button>
                  <button className="btn btn-pill" onClick={() => { setSelectMode(!selectMode); setSelectedIds([]); }}>
                    {selectMode ? 'Done' : 'Select'}
                  </button>
                </div>
                <select className="select" style={{ width: 'auto', padding: '6px 10px', fontSize: 12 }} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                  <option value="dateDesc">Newest Added</option>
                  <option value="dateAsc">Oldest Added</option>
                  <option value="recDesc">Recorded (Newest)</option>
                  <option value="recAsc">Recorded (Oldest)</option>
                  <option value="durDesc">Length: Longest first</option>
                  <option value="durAsc">Length: Shortest first</option>
                  <option value="nameAsc">Name A–Z</option>
                  <option value="nameDesc">Name Z–A</option>
                  <option value="favs">Favorites First</option>
                  <option value="plays">Most Played</option>
                  <option value="sizeDesc">Largest File</option>
                </select>
              </div>

              {selectMode && (
                <div className="bulk-bar">
                  <div className="row-between">
                    <span className="xs bold">{selectedIds.length} selected</span>
                    <div className="row" style={{ gap: 6 }}>
                      <button className="btn btn-pill" onClick={() => setSelectedIds(visibleLibrarySongs.map((s) => s.id))}>All</button>
                      <button className="btn btn-pill" onClick={() => setSelectedIds([])}>Clear</button>
                    </div>
                  </div>
                  <div className="row-wrap">
                    <button className="btn btn-pill" onClick={() => { setSongs((prev) => prev.map((s) => (selectedIds.includes(s.id) ? { ...s, favorite: true } : s))); notify('Added to Favorites'); }}>Fav</button>
                    <button className="btn btn-pill" onClick={() => setAssignAlbumIds(selectedIds)}>Albums</button>
                    <button className="btn btn-pill" onClick={() => toggleHideSongs(selectedIds, true)}>Hide</button>
                    <button className="btn btn-pill" onClick={() => setBulkRenameOpen(true)}>Rename</button>
                    <button className="btn btn-pill" onClick={() => shareSongIds(selectedIds)}>Share</button>
                    <button className="btn btn-danger btn-pill" onClick={() => deleteSongs(selectedIds)}>Delete</button>
                  </div>
                </div>
              )}

              <div className="col">
                {visibleLibrarySongs.length === 0 ? (
                  <div className="dropzone">
                    <p className="sm muted" style={{ margin: '0 0 10px' }}>Nothing here yet.</p>
                    <button className="btn btn-primary" onClick={() => triggerImport(false, null)}><Icon name="plus" size={16} /> Add Audio Files</button>
                  </div>
                ) : visibleLibrarySongs.map((s) => renderSongRow(s, visibleLibrarySongs))}
              </div>
            </div>
          )
        )}

        {/* RECORDING STUDIO TAB */}
        {activeTab === 'record' && (
          <div className="col" style={{ gap: 14 }}>
            <div className="card col" style={{ gap: 14, textAlign: 'center' }}>
              <div className="row-between">
                <h2 className="section-title" style={{ fontSize: 17 }}>Recording Studio</h2>
                {recState === 'recording' && <span className="row xs bold" style={{ color: 'var(--danger)' }}><span className="rec-dot" /> REC</span>}
                {recState === 'paused' && <span className="badge">PAUSED</span>}
              </div>

              <canvas ref={recCanvasRef} width={480} height={88} className="canvas-viz" style={{ height: 72 }} />

              <div style={{ fontSize: 36, fontWeight: 800, fontVariantNumeric: 'tabular-nums', letterSpacing: '0.03em' }}>
                {formatClock(recMs)}
              </div>

              {recError && <p className="xs" style={{ color: 'var(--danger)', margin: 0 }}>{recError}</p>}

              {recState !== 'review' ? (
                <div className="row" style={{ justifyContent: 'center', gap: 22 }}>
                  {(recState === 'recording' || recState === 'paused') && (
                    <button className="icon-btn" style={{ width: 48, height: 48 }} onClick={pauseOrResumeRecording} title={recState === 'recording' ? 'Pause' : 'Resume'}>
                      <Icon name={recState === 'recording' ? 'pause' : 'play'} size={20} filled />
                    </button>
                  )}
                  <div className="rec-btn-outer" onClick={() => (recState === 'idle' ? startRecording() : stopRecording())} style={{ cursor: 'pointer' }}>
                    <div className={`rec-btn-inner ${recState !== 'idle' ? 'recording' : ''}`}>
                      <Icon name={recState === 'idle' ? 'mic' : 'stop'} size={26} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="col" style={{ textAlign: 'left', gap: 10 }}>
                  <audio controls src={recDraftUrl} style={{ width: '100%', height: 38 }} />
                  <input className="input" value={recDraftTitle} onChange={(e) => setRecDraftTitle(e.target.value)} placeholder="Recording name" />
                  <input className="input" value={recDraftArtist} onChange={(e) => setRecDraftArtist(e.target.value)} placeholder="Recorded by / Sender" />
                  <div className="row-between card card-tight">
                    <span className="sm">Save directly to Hidden Vault</span>
                    <Switch checked={recDraftHidden} onChange={setRecDraftHidden} />
                  </div>
                  {albums.length > 0 && (
                    <div className="row-wrap">
                      {albums.map((alb) => {
                        const on = recDraftAlbumIds.includes(alb.id);
                        return (
                          <button
                            key={alb.id}
                            className={`btn btn-pill ${on ? 'active' : ''}`}
                            onClick={() => setRecDraftAlbumIds((prev) => (on ? prev.filter((x) => x !== alb.id) : [...prev, alb.id]))}
                          >
                            {alb.emoji || '🌽'} {alb.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="grid-2">
                    <button className="btn btn-primary" onClick={saveRecordingToLibrary}><Icon name="check" size={16} /> Save to App</button>
                    <button className="btn" onClick={shareDraftBlob}><Icon name="share" size={16} /> Share / Send</button>
                  </div>
                  <button className="btn btn-danger" onClick={discardRecording}><Icon name="trash" size={15} /> Discard</button>
                </div>
              )}

              {recState === 'idle' && (
                <div className="col" style={{ textAlign: 'left', marginTop: 4, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <div className="row-between"><span className="xs muted">Noise Suppression</span><Switch checked={settings.noiseSuppression} onChange={(v) => updateSettings({ noiseSuppression: v })} /></div>
                  <div className="row-between"><span className="xs muted">Echo Cancellation</span><Switch checked={settings.echoCancellation} onChange={(v) => updateSettings({ echoCancellation: v })} /></div>
                  <div className="row-between"><span className="xs muted">Auto Gain Control</span><Switch checked={settings.autoGain} onChange={(v) => updateSettings({ autoGain: v })} /></div>
                </div>
              )}
            </div>

            <div className="col">
              <h2 className="section-title">Saved Recordings ({recordingsList.length})</h2>
              {recordingsList.length === 0 ? (
                <p className="xs muted" style={{ textAlign: 'center', padding: 14 }}>Recordings you save will appear here.</p>
              ) : recordingsList.map((s) => renderSongRow(s, recordingsList))}
            </div>
          </div>
        )}

        {/* HIDDEN VAULT TAB */}
        {activeTab === 'vault' && (
          !vaultUnlocked ? (
            <div className="card col" style={{ gap: 14, textAlign: 'center', padding: '24px 16px' }}>
              <div style={{ width: 52, height: 52, margin: '0 auto', borderRadius: 16, background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="lock" size={24} style={{ color: 'var(--accent)' }} />
              </div>
              <h2 style={{ margin: 0, fontSize: 19 }}>Hidden Vault</h2>

              {!showForgot ? (
                <>
                  <div className="pin-dots">
                    {Array.from({ length: Math.max(4, settings.vaultPin.length) }).map((_, i) => (
                      <span key={i} className={`pin-dot ${i < pinDigits.length ? 'filled' : ''}`} />
                    ))}
                  </div>
                  {pinError && <p className="xs bold" style={{ color: 'var(--danger)', margin: 0 }}>{pinError}</p>}
                  <div className="keypad">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                      <button key={d} className="key-btn" onClick={() => pressPinKey(d)}>{d}</button>
                    ))}
                    <button className="key-btn xs" onClick={() => setPinDigits('')}>CLR</button>
                    <button className="key-btn" onClick={() => pressPinKey('0')}>0</button>
                    <button className="key-btn" onClick={() => setPinDigits((p) => p.slice(0, -1))}>⌫</button>
                  </div>
                  <button className="xs muted" style={{ textDecoration: 'underline', marginTop: 4 }} onClick={() => { setShowForgot(true); setPinError(''); }}>
                    Forgot Password?
                  </button>
                </>
              ) : (
                <div className="col" style={{ gap: 10, maxWidth: 280, margin: '0 auto', width: '100%' }}>
                  <p className="sm muted" style={{ margin: 0 }}>Ask Shyam and enter your meeting date (DD-MM-YY):</p>
                  <input className="input" style={{ textAlign: 'center', letterSpacing: '0.1em' }} placeholder="DD-MM-YY" value={recoveryInput} onChange={(e) => setRecoveryInput(e.target.value)} />
                  {pinError && <p className="xs bold" style={{ color: 'var(--danger)', margin: 0 }}>{pinError}</p>}
                  <button className="btn btn-primary" onClick={verifyForgotDate}>Unlock Vault</button>
                  <button className="btn" onClick={() => { setShowForgot(false); setPinError(''); }}>Back to PIN</button>
                </div>
              )}
            </div>
          ) : selectedAlbum ? renderAlbumDetail() : (
            <div className="col" style={{ gap: 12 }}>
              <div className="row-between">
                <h2 className="section-title row" style={{ fontSize: 18 }}><Icon name="unlock" size={18} style={{ color: 'var(--accent)' }} /> Hidden Vault</h2>
                <button className="btn btn-pill" onClick={() => { setVaultUnlocked(false); setSelectedAlbumId(null); }}>Lock</button>
              </div>
              <div className="row-wrap">
                <button className={`btn btn-pill ${vaultSubTab === 'songs' ? 'active' : ''}`} onClick={() => setVaultSubTab('songs')}>Songs ({hiddenSongs.length})</button>
                <button className={`btn btn-pill ${vaultSubTab === 'albums' ? 'active' : ''}`} onClick={() => setVaultSubTab('albums')}>Albums ({hiddenAlbums.length})</button>
                <button className="btn btn-primary btn-pill" onClick={() => (vaultSubTab === 'songs' ? triggerImport(true, null) : openNewAlbum(true))}>
                  <Icon name="plus" size={13} /> {vaultSubTab === 'songs' ? 'Add Hidden Audio' : 'New Hidden Album'}
                </button>
              </div>
              {vaultSubTab === 'songs' ? (
                <div className="col">
                  {hiddenSongs.length === 0 ? <p className="xs muted" style={{ textAlign: 'center', padding: 20 }}>No hidden songs yet.</p> : hiddenSongs.map((s) => renderSongRow(s, hiddenSongs))}
                </div>
              ) : (
                hiddenAlbums.length === 0 ? <p className="xs muted" style={{ textAlign: 'center', padding: 20 }}>No hidden albums yet.</p> : renderAlbumGrid(hiddenAlbums, true)
              )}
            </div>
          )
        )}

        {/* SETTINGS & BACKUP HUB */}
        {activeTab === 'settings' && (
          <div className="col" style={{ gap: 14 }}>
            <h2 className="section-title" style={{ fontSize: 19 }}>Settings &amp; Backup Hub</h2>

            <div className="card col" style={{ gap: 12 }}>
              <h3 className="section-title">Appearance</h3>
              <div className="row-between">
                <span className="sm">Theme</span>
                <button className="btn btn-pill" onClick={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}>
                  <Icon name={settings.theme === 'dark' ? 'moon' : 'sun'} size={14} /> {settings.theme === 'dark' ? 'AMOLED Black' : 'Light'}
                </button>
              </div>
              <div>
                <p className="xs muted" style={{ margin: '0 0 8px' }}>Accent Color</p>
                <div className="row-wrap">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      className={`accent-swatch ${settings.accent === a.id ? 'active' : ''}`}
                      style={{ background: a.color }}
                      title={a.name}
                      onClick={() => updateSettings({ accent: a.id })}
                    />
                  ))}
                </div>
              </div>
              <div className="row-between"><span className="sm">Compact song rows</span><Switch checked={settings.compact} onChange={(v) => updateSettings({ compact: v })} /></div>
              <div className="row-between"><span className="sm">Keep screen awake while playing</span><Switch checked={settings.keepAwake} onChange={(v) => updateSettings({ keepAwake: v })} /></div>
              <div className="row-between"><span className="sm">Auto-resume last track position</span><Switch checked={settings.autoResume} onChange={(v) => updateSettings({ autoResume: v })} /></div>
              <div className="row-between"><span className="sm">Soft fade-in on play</span><Switch checked={settings.softFade} onChange={(v) => updateSettings({ softFade: v })} /></div>
              <div className="row-between">
                <span className="sm">Visualizer style</span>
                <select className="select" style={{ width: 'auto', padding: '6px 10px', fontSize: 12 }} value={settings.vizStyle} onChange={(e) => updateSettings({ vizStyle: e.target.value })}>
                  <option value="bars">Bars</option>
                  <option value="wave">Wave</option>
                  <option value="off">Off</option>
                </select>
              </div>
            </div>

            <div className="card col" style={{ gap: 10 }}>
              <div className="row-between">
                <h3 className="section-title">5-Band Equalizer</h3>
                <span className="badge accent">{settings.eqPreset}</span>
              </div>
              <div className="row-wrap">
                {Object.keys(EQ_PRESETS).map((p) => (
                  <button key={p} className={`btn btn-pill ${settings.eqPreset === p ? 'active' : ''}`} onClick={() => updateSettings({ eqPreset: p, eqGains: EQ_PRESETS[p] })}>{p}</button>
                ))}
              </div>
              <div className="eq-grid">
                {EQ_LABELS.map((lbl, i) => (
                  <div key={lbl} className="eq-col">
                    <span className="xs dim">{settings.eqGains[i] > 0 ? `+${settings.eqGains[i]}` : settings.eqGains[i]}</span>
                    <div className="eq-slider-wrap">
                      <input
                        type="range"
                        min="-12"
                        max="12"
                        step="1"
                        className="range eq-slider"
                        value={settings.eqGains[i]}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          const next = settings.eqGains.map((g, idx) => (idx === i ? val : g));
                          updateSettings({ eqPreset: 'Custom', eqGains: next });
                        }}
                      />
                    </div>
                    <span className="xs muted">{lbl}</span>
                  </div>
                ))}
              </div>
              <div className="row-between">
                <span className="xs muted">Preamp ({settings.preamp} dB)</span>
                <input type="range" min="-6" max="9" step="1" className="range" style={{ width: 150 }} value={settings.preamp} onChange={(e) => updateSettings({ preamp: Number(e.target.value) })} />
              </div>
              <div className="row-between">
                <span className="xs muted">Stereo Balance ({settings.balance === 0 ? 'Center' : settings.balance < 0 ? `L ${Math.abs(settings.balance * 100).toFixed(0)}%` : `R ${(settings.balance * 100).toFixed(0)}%`})</span>
                <input type="range" min="-1" max="1" step="0.1" className="range" style={{ width: 150 }} value={settings.balance} onChange={(e) => updateSettings({ balance: Number(e.target.value) })} />
              </div>
              <div className="row-between"><span className="sm">Mono audio downmix</span><Switch checked={settings.mono} onChange={(v) => updateSettings({ mono: v })} /></div>
              <div className="row-between"><span className="sm">Preserve pitch on speed change</span><Switch checked={settings.preservePitch} onChange={(v) => updateSettings({ preservePitch: v })} /></div>
            </div>

            <div className="card col" style={{ gap: 10 }}>
              <h3 className="section-title">Import &amp; File Tools</h3>
              <div className="grid-2">
                <button className="btn" onClick={() => triggerImport(false, null, false)}><Icon name="plus" size={15} /> Import Files</button>
                <button className="btn" onClick={() => triggerImport(false, null, true)}><Icon name="folder" size={15} /> Import Folder</button>
              </div>
              <button className="btn" onClick={runWhatsAppCleaner}><Icon name="wand" size={15} /> Clean WhatsApp Names ({rawWaSongs.length})</button>
              <button className="btn" onClick={() => setBulkRenameOpen(true)}><Icon name="edit" size={15} /> Bulk Rename Tool</button>
              <button className="btn" onClick={() => setDupesModal(true)}><Icon name="copy" size={15} /> Duplicate Finder ({duplicateGroups.length})</button>
            </div>

            <div className="card col" style={{ gap: 10 }}>
              <h3 className="section-title">Backup &amp; Restore</h3>
              <div className="row-between"><span className="sm">Include Hidden Vault in backups</span><Switch checked={settings.includeVaultInBackup} onChange={(v) => updateSettings({ includeVaultInBackup: v })} /></div>
              <button className="btn btn-primary" onClick={() => exportBackup({ includeAudio: true })}>
                <Icon name="download" size={16} /> Export Full Library (WITH Audio)
              </button>
              <button className="btn" onClick={() => exportBackup({ includeAudio: false })}>
                <Icon name="database" size={15} /> Export Metadata Only (.json)
              </button>
              <div className="row-between" style={{ marginTop: 4 }}>
                <span className="xs muted">Restore Mode</span>
                <div className="row" style={{ gap: 6 }}>
                  <button className={`btn btn-pill ${settings.backupMode === 'merge' ? 'active' : ''}`} onClick={() => updateSettings({ backupMode: 'merge' })}>Merge</button>
                  <button className={`btn btn-pill ${settings.backupMode === 'replace' ? 'active' : ''}`} onClick={() => updateSettings({ backupMode: 'replace' })}>Replace</button>
                </div>
              </div>
              <button className="btn" onClick={() => restoreInputRef.current?.click()}>
                <Icon name="upload" size={15} /> Restore Backup File (.json)
              </button>
            </div>

            <div className="card col" style={{ gap: 10 }}>
              <h3 className="section-title">Hidden Vault PIN</h3>
              <div className="row">
                <input className="input" type="password" inputMode="numeric" placeholder="New PIN (4–6 digits)" value={newPinInput} onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))} />
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    if (newPinInput.length < 4) return notify('PIN must be 4–6 digits');
                    updateSettings({ vaultPin: newPinInput });
                    setNewPinInput('');
                    notify('Vault PIN updated');
                  }}
                >
                  Save
                </button>
              </div>
              <p className="xs dim" style={{ margin: 0 }}>Forgot Password recovery date: {RECOVERY_DATE}</p>
            </div>

            <div className="card col" style={{ gap: 8 }}>
              <h3 className="section-title">Library Stats &amp; Storage</h3>
              <div className="grid-3" style={{ textAlign: 'center' }}>
                <div className="card card-tight"><p className="lg bold" style={{ margin: 0 }}>{songs.length}</p><p className="xs muted" style={{ margin: 0 }}>Tracks</p></div>
                <div className="card card-tight"><p className="lg bold" style={{ margin: 0 }}>{albums.length}</p><p className="xs muted" style={{ margin: 0 }}>Albums</p></div>
                <div className="card card-tight"><p className="lg bold" style={{ margin: 0 }}>{formatBytes(totalSize)}</p><p className="xs muted" style={{ margin: 0 }}>Audio</p></div>
              </div>
              <p className="xs muted" style={{ margin: '2px 0 0' }}>
                Total Library Length: {formatDuration(totalDuration)} • Time Listened: {formatDuration(settings.totalListenSec || 0)}
                {hiddenSongs.length > 0 ? ` • Hidden: ${hiddenSongs.length}` : ''}
              </p>
              {storageEst && storageEst.quota > 0 && (
                <div>
                  <div className="row-between xs dim" style={{ marginBottom: 4 }}>
                    <span>Device Quota Used</span>
                    <span>{formatBytes(storageEst.usage)} / {formatBytes(storageEst.quota)}</span>
                  </div>
                  <div className="progress-bar"><div className="progress-fill" style={{ width: `${Math.min(100, (storageEst.usage / storageEst.quota) * 100)}%` }} /></div>
                </div>
              )}
            </div>

            <div className="card col" style={{ gap: 8, borderColor: 'rgba(239,68,68,0.3)' }}>
              <h3 className="section-title" style={{ color: 'var(--danger)' }}>Reset Options</h3>
              <button className="btn" onClick={() => { setRecentlyPlayed([]); notify('Cleared Recently Played'); }}>Clear Recently Played</button>
              <button
                className="btn btn-danger"
                onClick={async () => {
                  if (wipeConfirm === 0) {
                    setWipeConfirm(1);
                    setTimeout(() => setWipeConfirm(0), 4000);
                    return notify('Tap again to erase everything');
                  }
                  await clearAllBlobs();
                  await clearAllKV();
                  audioRef.current.pause();
                  setSongs([]); setAlbums([]); setRecentlyPlayed([]); setQueue([]);
                  setCurrentSongId(null); setIsPlaying(false); setWipeConfirm(0);
                  notify('All local data wiped');
                }}
              >
                <Icon name="trash" size={15} /> {wipeConfirm ? 'Confirm: Wipe All Songs & Albums' : 'Wipe Entire Library'}
              </button>
            </div>
          </div>
        )}

        <DedicationFooter />
      </main>

      {/* Mini Player Bar */}
      {currentSong && !showFullPlayer && (
        <div className="mini-player" onClick={() => setShowFullPlayer(true)}>
          <div className="mini-progress-track">
            <div className="mini-progress-fill" style={{ width: `${duration ? Math.min(100, (currentTime / duration) * 100) : 0}%` }} />
          </div>
          <div className="row" style={{ padding: '9px 12px' }}>
            <div className="song-art" style={{ width: 38, height: 38 }}>
              {getAlbumArt(currentSong) ? <img src={getAlbumArt(currentSong)} alt="" /> : <Icon name="music" size={17} style={{ color: 'var(--accent)' }} />}
            </div>
            <div className="flex-1">
              <p className="sm bold truncate" style={{ margin: 0 }}>{currentSong.title}</p>
              <p className="xs muted truncate" style={{ margin: '1px 0 0' }}>
                {formatDuration(currentTime)} / {formatDuration(duration)}
                {sleepLeftText ? ` • Sleep ${sleepLeftText}` : ''}
              </p>
            </div>
            <div className="row" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
              <button className="icon-btn accent" style={{ width: 36, height: 36 }} onClick={togglePlay}>
                <Icon name={isPlaying ? 'pause' : 'play'} size={17} filled />
              </button>
              <button className="icon-btn ghost" onClick={() => handleNext(false)}>
                <Icon name="next" size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <nav className="bottom-nav">
        {[
          { id: 'home', label: 'Home', icon: 'home' },
          { id: 'albums', label: 'Albums', icon: 'disc' },
          { id: 'library', label: 'Library', icon: 'list' },
          { id: 'record', label: 'Record', icon: 'mic' },
          { id: 'settings', label: 'Settings', icon: 'settings' },
        ].map((t) => (
          <button
            key={t.id}
            className={`nav-item ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => { setActiveTab(t.id); setSelectedAlbumId(null); setSelectMode(false); setAlbumSelectMode(false); }}
          >
            <Icon name={t.icon} size={20} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {/* FULL-SCREEN NOW PLAYING */}
      {showFullPlayer && currentSong && (
        <div className="full-player">
          <div className="row-between">
            <button className="icon-btn" onClick={() => setShowFullPlayer(false)}><Icon name="chevDown" size={20} /></button>
            <div className="row" style={{ gap: 4 }}>
              {['player', 'notes', 'fx'].map((tab) => (
                <button key={tab} className={`btn btn-pill ${playerSubTab === tab ? 'active' : ''}`} onClick={() => setPlayerSubTab(tab)}>
                  {tab === 'player' ? 'Player' : tab === 'notes' ? 'Notes' : 'Audio FX'}
                </button>
              ))}
            </div>
            <button className="icon-btn" onClick={() => setShowQueue(true)}><Icon name="list" size={18} /></button>
          </div>

          {playerSubTab === 'player' && (
            <>
              <div className="player-art-box">
                {getAlbumArt(currentSong) ? (
                  <img src={getAlbumArt(currentSong)} alt="" />
                ) : (
                  <span style={{ fontSize: 64 }}>{currentSong.isVoiceNote ? '🎙️' : '🌽'}</span>
                )}
              </div>

              {settings.vizStyle !== 'off' && (
                <canvas ref={vizCanvasRef} width={440} height={60} className="canvas-viz" />
              )}

              <div className="row-between">
                <div className="flex-1">
                  <h2 className="truncate" style={{ margin: 0, fontSize: 20 }}>{currentSong.title}</h2>
                  <p className="xs muted truncate" style={{ margin: '3px 0 0' }}>
                    {currentSong.artist ? `${currentSong.artist} • ` : ''}
                    {formatShortDate(currentSong.recordedAt || currentSong.addedAt)}
                  </p>
                </div>
                <button className="icon-btn ghost" onClick={() => toggleFav(currentSong.id)}>
                  <Icon name="heart" size={24} filled={currentSong.favorite} style={{ color: currentSong.favorite ? 'var(--accent)' : 'var(--text-muted)' }} />
                </button>
              </div>

              <div>
                <input
                  type="range"
                  className="range"
                  min="0"
                  max={duration || 100}
                  step="0.2"
                  value={Math.min(currentTime, duration || 100)}
                  onChange={(e) => seekTo(Number(e.target.value))}
                />
                <div className="row-between xs muted" style={{ marginTop: 4 }}>
                  <span>{formatDuration(currentTime)}</span>
                  <span>-{formatDuration(Math.max(0, (duration || 0) - currentTime))}</span>
                </div>
              </div>

              <div className="row-between" style={{ padding: '4px 6px' }}>
                <button className="icon-btn ghost" onClick={() => setShuffle(!shuffle)}><Icon name="shuffle" size={20} style={{ color: shuffle ? 'var(--accent)' : 'var(--text-muted)' }} /></button>
                <button className="icon-btn ghost" onClick={handlePrev}><Icon name="prev" size={24} /></button>
                <button className="icon-btn ghost" onClick={() => seekBy(-10)}><Icon name="rew10" size={22} /></button>
                <button className="icon-btn accent" style={{ width: 64, height: 64 }} onClick={togglePlay}><Icon name={isPlaying ? 'pause' : 'play'} size={28} filled /></button>
                <button className="icon-btn ghost" onClick={() => seekBy(10)}><Icon name="fwd10" size={22} /></button>
                <button className="icon-btn ghost" onClick={() => handleNext(false)}><Icon name="next" size={24} /></button>
                <button className="icon-btn ghost" onClick={() => setRepeat(repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off')} title={`Repeat: ${repeat}`}>
                  <Icon name="repeat" size={20} style={{ color: repeat !== 'off' ? 'var(--accent)' : 'var(--text-muted)' }} />
                  {repeat === 'one' && <span style={{ fontSize: 9, fontWeight: 800, color: 'var(--accent)' }}>1</span>}
                </button>
              </div>

              <div className="row">
                <button className="icon-btn ghost" onClick={() => setMuted(!muted)}><Icon name={muted || volume === 0 ? 'mute' : 'volume'} size={18} /></button>
                <input type="range" className="range" min="0" max="1" step="0.02" value={muted ? 0 : volume} onChange={(e) => { setMuted(false); setVolume(Number(e.target.value)); }} />
              </div>

              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                <button
                  className={`btn btn-pill ${loopA !== null ? 'active' : ''}`}
                  onClick={() => {
                    if (loopA === null) { setLoopA(currentTime); notify(`Loop A @ ${formatDuration(currentTime)}`); }
                    else if (loopB === null) { setLoopB(currentTime > loopA ? currentTime : loopA + 2); notify('A–B Loop ON'); }
                    else { setLoopA(null); setLoopB(null); notify('A–B Loop cleared'); }
                  }}
                >
                  A–B {loopA !== null ? `${formatDuration(loopA)}${loopB !== null ? `→${formatDuration(loopB)}` : '→?'}` : 'Loop'}
                </button>
                <button
                  className="btn btn-pill"
                  onClick={() => {
                    const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
                    const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
                    setPlaybackRate(next);
                  }}
                >
                  {playbackRate}x
                </button>
                <button className={`btn btn-pill ${sleepLeftText ? 'active' : ''}`} onClick={() => setPlayerSubTab('fx')}>
                  <Icon name="clock" size={13} /> {sleepLeftText || 'Sleep'}
                </button>
                <button className="btn btn-pill" onClick={() => shareSongIds([currentSong.id])}><Icon name="share" size={13} /> Share</button>
                <button className="btn btn-pill" onClick={() => setAssignAlbumIds([currentSong.id])}><Icon name="folderPlus" size={13} /> Albums</button>
                <button className="btn btn-pill" onClick={() => setEditSongModal({ ...currentSong })}><Icon name="edit" size={13} /> Edit</button>
              </div>
            </>
          )}

          {playerSubTab === 'notes' && (
            <div className="col" style={{ gap: 12 }}>
              <label className="xs bold muted">Personal Notes / Lyrics</label>
              <textarea
                className="textarea"
                placeholder="Write notes, transcript, or memories for this track..."
                value={currentSong.notes || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setSongs((prev) => prev.map((s) => (s.id === currentSong.id ? { ...s, notes: val } : s)));
                }}
              />
              <label className="xs bold muted">Timestamped Moments</label>
              <div className="row">
                <input className="input" placeholder={`Moment caption at ${formatDuration(currentTime)}`} value={momentInput} onChange={(e) => setMomentInput(e.target.value)} />
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    const m = { id: uid('mom'), time: currentTime, label: momentInput.trim() || 'Marked moment' };
                    setSongs((prev) => prev.map((s) => (s.id === currentSong.id ? { ...s, moments: [...(s.moments || []), m].sort((a, b) => a.time - b.time) } : s)));
                    setMomentInput('');
                    notify(`Pinned @ ${formatDuration(m.time)}`);
                  }}
                >
                  <Icon name="bookmark" size={15} /> Pin
                </button>
              </div>
              <div className="col">
                {(currentSong.moments || []).length === 0 ? (
                  <p className="xs muted" style={{ textAlign: 'center', padding: 14 }}>Tap Pin to bookmark favorite seconds of this track.</p>
                ) : (currentSong.moments || []).map((m) => (
                  <div key={m.id} className="song-row compact" onClick={() => { seekTo(m.time); setPlayerSubTab('player'); }}>
                    <span className="badge accent">{formatDuration(m.time)}</span>
                    <span className="sm flex-1 truncate">{m.label}</span>
                    <button
                      className="icon-btn ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSongs((prev) => prev.map((s) => (s.id === currentSong.id ? { ...s, moments: (s.moments || []).filter((x) => x.id !== m.id) } : s)));
                      }}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {playerSubTab === 'fx' && (
            <div className="col" style={{ gap: 12 }}>
              <div className="card col" style={{ gap: 10 }}>
                <div className="row-between">
                  <span className="sm bold">5-Band Equalizer</span>
                  <span className="badge accent">{settings.eqPreset}</span>
                </div>
                <div className="row-wrap">
                  {Object.keys(EQ_PRESETS).map((p) => (
                    <button key={p} className={`btn btn-pill ${settings.eqPreset === p ? 'active' : ''}`} onClick={() => updateSettings({ eqPreset: p, eqGains: EQ_PRESETS[p] })}>{p}</button>
                  ))}
                </div>
                <div className="eq-grid">
                  {EQ_LABELS.map((lbl, i) => (
                    <div key={lbl} className="eq-col">
                      <span className="xs dim">{settings.eqGains[i] > 0 ? `+${settings.eqGains[i]}` : settings.eqGains[i]}</span>
                      <div className="eq-slider-wrap">
                        <input
                          type="range"
                          min="-12"
                          max="12"
                          className="range eq-slider"
                          value={settings.eqGains[i]}
                          onChange={(e) => {
                            const next = settings.eqGains.map((g, idx) => (idx === i ? Number(e.target.value) : g));
                            updateSettings({ eqPreset: 'Custom', eqGains: next });
                          }}
                        />
                      </div>
                      <span className="xs muted">{lbl}</span>
                    </div>
                  ))}
                </div>
                <div className="row-between"><span className="xs muted">Preamp ({settings.preamp} dB)</span><input type="range" min="-6" max="9" className="range" style={{ width: 150 }} value={settings.preamp} onChange={(e) => updateSettings({ preamp: Number(e.target.value) })} /></div>
                <div className="row-between"><span className="xs muted">Balance</span><input type="range" min="-1" max="1" step="0.1" className="range" style={{ width: 150 }} value={settings.balance} onChange={(e) => updateSettings({ balance: Number(e.target.value) })} /></div>
                <div className="row-between"><span className="sm">Mono Output</span><Switch checked={settings.mono} onChange={(v) => updateSettings({ mono: v })} /></div>
              </div>

              <div className="card col" style={{ gap: 10 }}>
                <span className="sm bold">Sleep Timer</span>
                <div className="row-wrap">
                  {[0, 5, 10, 15, 30, 45, 60].map((m) => (
                    <button
                      key={m}
                      className="btn btn-pill"
                      onClick={() => {
                        setSleepEndOfTrack(false);
                        setSleepEndAt(m === 0 ? null : Date.now() + m * 60000);
                        notify(m === 0 ? 'Sleep timer off' : `Sleep timer: ${m} min`);
                      }}
                    >
                      {m === 0 ? 'Off' : `${m}m`}
                    </button>
                  ))}
                  <button
                    className={`btn btn-pill ${sleepEndOfTrack ? 'active' : ''}`}
                    onClick={() => { setSleepEndAt(null); setSleepEndOfTrack(!sleepEndOfTrack); notify(!sleepEndOfTrack ? 'Stops after this song' : 'Sleep timer off'); }}
                  >
                    End of track
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* QUEUE DRAWER */}
      {showQueue && (
        <div className="overlay" onClick={() => setShowQueue(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <h3 style={{ margin: 0 }}>Up Next Queue ({queue.length})</h3>
              <button className="icon-btn ghost" onClick={() => setShowQueue(false)}><Icon name="x" size={18} /></button>
            </div>
            <div className="row-wrap">
              <button className="btn btn-pill" onClick={() => setQueue((prev) => shuffleArray(prev))}><Icon name="shuffle" size={13} /> Shuffle</button>
              <button
                className="btn btn-pill"
                onClick={() => {
                  if (!queue.length) return;
                  const alb = { id: uid('alb'), name: `Queue ${formatShortDate(new Date().toISOString())}`, desc: 'Saved from queue', cover: null, emoji: '🎶', gradient: ALBUM_GRADIENTS[0], hidden: false, createdAt: new Date().toISOString() };
                  setAlbums((prev) => [...prev, alb]);
                  setSongs((prev) => prev.map((s) => (queue.includes(s.id) ? { ...s, albumIds: Array.from(new Set([...(s.albumIds || []), alb.id])) } : s)));
                  notify('Saved queue as new album');
                }}
              >
                Save as Album
              </button>
              <button className="btn btn-danger btn-pill" onClick={() => setQueue(currentSongId ? [currentSongId] : [])}>Clear</button>
            </div>
            <div className="col" style={{ maxHeight: '50vh', overflowY: 'auto' }}>
              {queue.map((qid, idx) => {
                const s = songs.find((x) => x.id === qid);
                if (!s) return null;
                return (
                  <div key={qid} className={`song-row compact ${qid === currentSongId ? 'playing' : ''}`} onClick={() => playSong(s)}>
                    <span className="xs dim" style={{ width: 20 }}>{idx + 1}</span>
                    <span className="sm flex-1 truncate">{s.title}</span>
                    <div className="row" style={{ gap: 2 }} onClick={(e) => e.stopPropagation()}>
                      <button className="icon-btn ghost" disabled={idx === 0} onClick={() => setQueue((p) => { const c = [...p]; [c[idx], c[idx - 1]] = [c[idx - 1], c[idx]]; return c; })}><Icon name="chevUp" size={14} /></button>
                      <button className="icon-btn ghost" disabled={idx === queue.length - 1} onClick={() => setQueue((p) => { const c = [...p]; [c[idx], c[idx + 1]] = [c[idx + 1], c[idx]]; return c; })}><Icon name="chevDown" size={14} /></button>
                      <button className="icon-btn ghost" onClick={() => setQueue((p) => p.filter((x) => x !== qid))}><Icon name="x" size={14} /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SONG ACTION MENU */}
      {songMenu && (
        <div className="overlay" onClick={() => setSongMenu(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <div className="flex-1">
                <p className="md bold truncate" style={{ margin: 0 }}>{songMenu.title}</p>
                <p className="xs muted truncate" style={{ margin: '2px 0 0' }}>{songMenu.originalName} • {formatBytes(songMenu.size)}</p>
              </div>
              <button className="icon-btn ghost" onClick={() => setSongMenu(null)}><Icon name="x" size={18} /></button>
            </div>
            <button className="btn" onClick={() => { playNextInQueue(songMenu.id); setSongMenu(null); }}><Icon name="queueAdd" size={16} /> Play Next</button>
            <button className="btn" onClick={() => { addToQueueEnd(songMenu.id); setSongMenu(null); }}><Icon name="list" size={16} /> Add to Queue</button>
            <button className="btn" onClick={() => { setEditSongModal({ ...songMenu }); setSongMenu(null); }}><Icon name="edit" size={16} /> Rename / Edit Details</button>
            <button className="btn" onClick={() => { setAssignAlbumIds([songMenu.id]); setSongMenu(null); }}><Icon name="folderPlus" size={16} /> Add to Albums</button>
            <button className="btn" onClick={() => { toggleHideSongs([songMenu.id]); setSongMenu(null); }}><Icon name={songMenu.hidden ? 'eye' : 'eyeOff'} size={16} /> {songMenu.hidden ? 'Unhide from Vault' : 'Hide in Vault'}</button>
            <button className="btn" onClick={() => { shareSongIds([songMenu.id]); setSongMenu(null); }}><Icon name="share" size={16} /> Share Audio</button>
            <button className="btn" onClick={() => { downloadSongFile(songMenu); setSongMenu(null); }}><Icon name="download" size={16} /> Download Audio File</button>
            <button className="btn btn-danger" onClick={() => { deleteSongs([songMenu.id]); setSongMenu(null); }}><Icon name="trash" size={16} /> Remove Song</button>
          </div>
        </div>
      )}

      {/* EDIT SONG MODAL */}
      {editSongModal && (
        <div className="overlay" onClick={() => setEditSongModal(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Edit Song Details</h3>
            <label className="xs muted">Title</label>
            <input className="input" value={editSongModal.title} onChange={(e) => setEditSongModal((p) => ({ ...p, title: e.target.value }))} />
            <label className="xs muted">Sender / Artist</label>
            <input className="input" value={editSongModal.artist || ''} onChange={(e) => setEditSongModal((p) => ({ ...p, artist: e.target.value }))} />
            <label className="xs muted">Date Recorded</label>
            <input className="input" type="date" value={(editSongModal.recordedAt || editSongModal.addedAt || '').slice(0, 10)} onChange={(e) => e.target.value && setEditSongModal((p) => ({ ...p, recordedAt: new Date(e.target.value + 'T12:00:00').toISOString() }))} />
            <label className="xs muted">Notes / Lyrics</label>
            <textarea className="textarea" value={editSongModal.notes || ''} onChange={(e) => setEditSongModal((p) => ({ ...p, notes: e.target.value }))} />
            <div className="grid-2">
              <button className="btn" onClick={() => setEditSongModal(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setSongs((prev) => prev.map((s) => (s.id === editSongModal.id ? { ...s, title: editSongModal.title.trim() || s.title, artist: editSongModal.artist || '', recordedAt: editSongModal.recordedAt, notes: editSongModal.notes || '' } : s)));
                  setEditSongModal(null);
                  notify('Saved changes');
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ALBUM CREATE / EDIT MODAL */}
      {albumModal && (
        <div className="overlay" onClick={() => setAlbumModal(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>{albumModal.mode === 'new' ? 'Create Album' : 'Edit Album'}</h3>
            <input className="input" placeholder="Album name" value={albumForm.name} onChange={(e) => setAlbumForm((p) => ({ ...p, name: e.target.value }))} />
            <input className="input" placeholder="Description (optional)" value={albumForm.desc} onChange={(e) => setAlbumForm((p) => ({ ...p, desc: e.target.value }))} />
            <div className="row-wrap">
              {ALBUM_EMOJIS.map((em) => (
                <button key={em} className={`btn btn-pill ${albumForm.emoji === em && !albumForm.cover ? 'active' : ''}`} onClick={() => setAlbumForm((p) => ({ ...p, emoji: em, cover: null }))}>{em}</button>
              ))}
            </div>
            <div className="row-wrap">
              {ALBUM_GRADIENTS.map((g, i) => (
                <button key={i} className={`accent-swatch ${albumForm.gradient === g ? 'active' : ''}`} style={{ background: g }} onClick={() => setAlbumForm((p) => ({ ...p, gradient: g }))} />
              ))}
            </div>
            <div className="grid-2">
              <button className="btn" onClick={() => coverInputRef.current?.click()}>{albumForm.cover ? 'Change Cover ✓' : 'Upload Cover'}</button>
              {albumForm.cover && <button className="btn btn-danger" onClick={() => setAlbumForm((p) => ({ ...p, cover: null }))}>Remove Cover</button>}
            </div>
            <div className="row-between card card-tight">
              <span className="sm">Hide in Vault</span>
              <Switch checked={albumForm.hidden} onChange={(v) => setAlbumForm((p) => ({ ...p, hidden: v }))} />
            </div>
            <div className="grid-2">
              <button className="btn" onClick={() => setAlbumModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveAlbumModal}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE ALBUM CHOICE MODAL */}
      {deleteAlbumModal && (
        <div className="overlay" onClick={() => setDeleteAlbumModal(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Delete “{deleteAlbumModal.name}”?</h3>
            <p className="sm muted" style={{ margin: 0 }}>Choose whether to keep the songs inside All Songs or delete them as well.</p>
            <button className="btn" onClick={() => confirmDeleteAlbum(deleteAlbumModal, false)}>Delete album only (keep songs)</button>
            <button className="btn btn-danger" onClick={() => confirmDeleteAlbum(deleteAlbumModal, true)}>Delete album AND its songs</button>
            <button className="btn" onClick={() => setDeleteAlbumModal(null)}>Cancel</button>
          </div>
        </div>
      )}

      {/* ASSIGN TO ALBUMS MODAL */}
      {assignAlbumIds && (
        <div className="overlay" onClick={() => setAssignAlbumIds(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Assign to Albums</h3>
            <div className="col" style={{ maxHeight: 260, overflowY: 'auto' }}>
              {albums.length === 0 ? <p className="xs muted">Create an album first.</p> : albums.map((alb) => {
                const allIn = assignAlbumIds.every((sid) => songs.find((s) => s.id === sid)?.albumIds?.includes(alb.id));
                return (
                  <button
                    key={alb.id}
                    className={`btn row-between ${allIn ? 'btn-primary' : ''}`}
                    style={{ width: '100%' }}
                    onClick={() => {
                      setSongs((prev) => prev.map((s) => {
                        if (!assignAlbumIds.includes(s.id)) return s;
                        const cur = s.albumIds || [];
                        return { ...s, albumIds: allIn ? cur.filter((x) => x !== alb.id) : Array.from(new Set([...cur, alb.id])) };
                      }));
                    }}
                  >
                    <span>{alb.emoji || '🌽'} {alb.name}</span>
                    {allIn && <Icon name="check" size={16} />}
                  </button>
                );
              })}
            </div>
            <button className="btn btn-primary" onClick={() => setAssignAlbumIds(null)}>Done</button>
          </div>
        </div>
      )}

      {/* BULK RENAME MODAL */}
      {bulkRenameOpen && (
        <div className="overlay" onClick={() => setBulkRenameOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Bulk Rename ({selectedIds.length || publicSongs.length} songs)</h3>
            <input className="input" placeholder="Find text (optional)" value={bulkFind} onChange={(e) => setBulkFind(e.target.value)} />
            <input className="input" placeholder="Replace with" value={bulkReplace} onChange={(e) => setBulkReplace(e.target.value)} />
            <input className="input" placeholder="Add prefix (optional)" value={bulkPrefix} onChange={(e) => setBulkPrefix(e.target.value)} />
            <input className="input" placeholder="Add suffix (optional)" value={bulkSuffix} onChange={(e) => setBulkSuffix(e.target.value)} />
            <div className="row-between"><span className="sm">Add track numbers (01 - ...)</span><Switch checked={bulkNumber} onChange={setBulkNumber} /></div>
            <div className="grid-2">
              <button className="btn" onClick={() => setBulkRenameOpen(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={runBulkRename}>Apply</button>
            </div>
          </div>
        </div>
      )}

      {/* DUPLICATE FINDER MODAL */}
      {dupesModal && (
        <div className="overlay" onClick={() => setDupesModal(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <h3 style={{ margin: 0 }}>Duplicate Finder ({duplicateGroups.length})</h3>
              <button className="icon-btn ghost" onClick={() => setDupesModal(false)}><Icon name="x" size={18} /></button>
            </div>
            {duplicateGroups.length === 0 ? (
              <p className="sm muted" style={{ textAlign: 'center', padding: 14 }}>No duplicate audio files detected.</p>
            ) : (
              <div className="col">
                {duplicateGroups.map((group, gi) => (
                  <div key={gi} className="card card-tight col">
                    <div className="row-between">
                      <span className="xs bold truncate">{group[0].originalName}</span>
                      <button
                        className="btn btn-danger btn-pill"
                        onClick={() => deleteSongs(group.slice(1).map((s) => s.id))}
                      >
                        Keep 1
                      </button>
                    </div>
                    <p className="xs dim" style={{ margin: 0 }}>{group.length} copies • {formatBytes(group[0].size)} each</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Toast Notification with Undo */}
      {toast && (
        <div className="toast">
          <span>{toast.msg}</span>
          {toast.hasUndo && (
            <button
              style={{ color: 'var(--accent)', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4 }}
              onClick={() => {
                if (undoRef.current) undoRef.current();
                undoRef.current = null;
                setToast(null);
              }}
            >
              <Icon name="undo" size={13} /> Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
