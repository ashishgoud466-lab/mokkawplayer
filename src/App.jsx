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
  vizStyle: 'bars', // bars | wave | off
  includeVaultInBackup: true,
  backupMode: 'merge', // merge | replace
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
  const [activeTab, setActiveTab] = useState('home'); // home | albums | library | record | settings | vault
  const [libraryFilter, setLibraryFilter] = useState('all'); // all | voice | music | favs | unassigned | notes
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
  const [repeat, setRepeat] = useState('off'); // off | all | one
  const [playbackRate, setPlaybackRate] = useState(1);
  const [loopA, setLoopA] = useState(null);
  const [loopB, setLoopB] = useState(null);
  const [sleepEndAt, setSleepEndAt] = useState(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);
  const [sleepLeftText, setSleepLeftText] = useState('');
  const [showFullPlayer, setShowFullPlayer] = useState(false);
  const [playerSubTab, setPlayerSubTab] = useState('player'); // player | notes | fx
  const [showQueue, setShowQueue] = useState(false);

  // --- Vault State ---
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [vaultSubTab, setVaultSubTab] = useState('songs'); // songs | albums
  const [pinDigits, setPinDigits] = useState('');
  const [showForgot, setShowForgot] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState('');
  const [pinError, setPinError] = useState('');

  // --- Recording Studio State ---
  const [recState, setRecState] = useState('idle'); // idle | recording | paused | review
  const [recMs, setRecMs] = useState(0);
  const [recDraftBlob, setRecDraftBlob] = useState(null);
  const [recDraftUrl, setRecDraftUrl] = useState('');
  const [recDraftTitle, setRecDraftTitle] = useState('');
  const [recDraftArtist, setRecDraftArtist] = useState('Mokkaw');
  const [recDraftAlbumIds, setRecDraftAlbumIds] = useState([]);
  const [recDraftHidden, setRecDraftHidden] = useState(false);
  const [recError, setRecError] = useState('');

  // --- Modals & Tools ---
  const [albumModal, setAlbumModal] = useState(null); // { mode: 'new'|'edit', album }
  const [albumForm, setAlbumForm] = useState({ name: '', desc: '', cover: null, emoji: '🌽', gradient: ALBUM_GRADIENTS[1], hidden: false });
  const [deleteAlbumModal, setDeleteAlbumModal] = useState(null);
  const [editSongModal, setEditSongModal] = useState(null);
  const [songMenu, setSongMenu] = useState(null);
  const [assignAlbumIds, setAssignAlbumIds] = useState(null); // array of songIds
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
  const [progressTask, setProgressTask] = useState(null); // { label, pct }

  // --- Toast & Undo ---
  const [toast, setToast] = useState(null); // { msg, undo? }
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
      } catch (err) {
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

  // --- Web Audio Engine Setup (EQ + Preamp + Stereo Panner + Analyser) ---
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
      analyserRef.cur