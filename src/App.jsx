import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play, Pause, SkipBack, SkipForward, Heart, Search, Plus, FolderPlus,
  Trash2, Edit3, Lock, Unlock, Share2, Download, Upload, Settings,
  Music, Disc, Clock, Shuffle, Repeat, ChevronUp, ChevronDown,
  X, Check, Sliders, ListMusic, EyeOff, Eye, Sun, Moon, MoreVertical,
  ArrowUpDown, CheckSquare, Square, FolderHeart
} from 'lucide-react';

// --- IndexedDB Helper (100% Local Storage for Audio & Metadata) ---
const DB_NAME = 'MokkawPlayerDB';
const DB_VERSION = 1;
const STORE_AUDIO = 'audioFiles';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveAudioBlob(id, blob) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    tx.objectStore(STORE_AUDIO).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getAudioBlob(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readonly');
    const req = tx.objectStore(STORE_AUDIO).get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function deleteAudioBlob(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    tx.objectStore(STORE_AUDIO).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// --- EQ Presets ---
const EQ_BANDS = [60, 250, 1000, 4000, 16000];
const EQ_LABELS = ['60Hz', '250Hz', '1kHz', '4kHz', '16kHz'];
const EQ_PRESETS = {
  Flat: [0, 0, 0, 0, 0],
  'Bass Boost': [7, 5, 0, 1, 2],
  Vocal: [-2, 1, 5, 4, 1],
  Warm: [4, 3, 1, -1, -2],
};

const formatTime = (sec) => {
  if (!sec || isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function App() {
  // --- Persisted State ---
  const [songs, setSongs] = useState(() => JSON.parse(localStorage.getItem('mokkaw_songs') || '[]'));
  const [albums, setAlbums] = useState(() => JSON.parse(localStorage.getItem('mokkaw_albums') || '[]'));
  const [recentlyPlayed, setRecentlyPlayed] = useState(() => JSON.parse(localStorage.getItem('mokkaw_recent') || '[]'));
  const [theme, setTheme] = useState(() => localStorage.getItem('mokkaw_theme') || 'dark');
  const [vaultPin, setVaultPin] = useState(() => localStorage.getItem('mokkaw_pin') || '1234');
  const [eqGains, setEqGains] = useState(() => JSON.parse(localStorage.getItem('mokkaw_eq') || '[0,0,0,0,0]'));
  const [eqPreset, setEqPreset] = useState('Flat');

  // --- Navigation & UI State ---
  const [activeTab, setActiveTab] = useState('home'); // home | albums | songs | favorites | add | settings | vault
  const [selectedAlbumId, setSelectedAlbumId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('dateDesc'); // dateDesc | dateAsc | nameAsc | durationDesc | favorites
  const [toast, setToast] = useState('');

  // --- Multi-Select Mode ---
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);

  // --- Player State ---
  const [currentSongId, setCurrentSongId] = useState(null);
  const [queue, setQueue] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // off | all | one
  const [playbackRate, setPlaybackRate] = useState(1);
  const [sleepTimer, setSleepTimer] = useState(null); // minutes
  const [showFullPlayer, setShowFullPlayer] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [showEq, setShowEq] = useState(false);

  // --- Modals ---
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [showForgot, setShowForgot] = useState(false);
  const [recoveryDate, setRecoveryDate] = useState('');
  const [newAlbumModal, setNewAlbumModal] = useState(false);
  const [albumNameInput, setAlbumNameInput] = useState('');
  const [albumCoverInput, setAlbumCoverInput] = useState(null);
  const [albumHiddenInput, setAlbumHiddenInput] = useState(false);
  const [editingSong, setEditingSong] = useState(null);
  const [editSongTitle, setEditSongTitle] = useState('');
  const [addToAlbumSongIds, setAddToAlbumSongIds] = useState(null);

  // --- Refs ---
  const audioRef = useRef(new Audio());
  const audioUrlRef = useRef(null);
  const audioCtxRef = useRef(null);
  const filtersRef = useRef([]);
  const fileInputRef = useRef(null);
  const coverInputRef = useRef(null);
  const restoreInputRef = useRef(null);

  const isDark = theme === 'dark';
  const bgMain = isDark ? 'bg-black text-white' : 'bg-zinc-50 text-zinc-900';
  const bgCard = isDark ? 'bg-zinc-950 border border-zinc-900' : 'bg-white border border-zinc-200';
  const bgInput = isDark ? 'bg-zinc-900 text-white placeholder-zinc-500' : 'bg-zinc-100 text-zinc-900 placeholder-zinc-500';

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  // --- Save State to localStorage ---
  useEffect(() => { localStorage.setItem('mokkaw_songs', JSON.stringify(songs)); }, [songs]);
  useEffect(() => { localStorage.setItem('mokkaw_albums', JSON.stringify(albums)); }, [albums]);
  useEffect(() => { localStorage.setItem('mokkaw_recent', JSON.stringify(recentlyPlayed)); }, [recentlyPlayed]);
  useEffect(() => { localStorage.setItem('mokkaw_theme', theme); }, [theme]);
  useEffect(() => { localStorage.setItem('mokkaw_pin', vaultPin); }, [vaultPin]);
  useEffect(() => { localStorage.setItem('mokkaw_eq', JSON.stringify(eqGains)); }, [eqGains]);

  // --- Setup Web Audio API 5-Band EQ ---
  const initAudioContext = () => {
    if (audioCtxRef.current) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audioRef.current);
      const filters = EQ_BANDS.map((freq, idx) => {
        const f = ctx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.gain.value = eqGains[idx] || 0;
        return f;
      });
      source.connect(filters[0]);
      for (let i = 0; i < filters.length - 1; i++) filters[i].connect(filters[i + 1]);
      filters[filters.length - 1].connect(ctx.destination);
      audioCtxRef.current = ctx;
      filtersRef.current = filters;
    } catch (e) {
      // Fallback gracefully if browser restricts AudioContext
    }
  };

  useEffect(() => {
    filtersRef.current.forEach((f, i) => {
      if (f) f.gain.value = eqGains[i] || 0;
    });
  }, [eqGains]);

  useEffect(() => {
    audioRef.current.playbackRate = playbackRate;
  }, [playbackRate]);

  // --- Sleep Timer ---
  useEffect(() => {
    if (!sleepTimer) return;
    const t = setTimeout(() => {
      audioRef.current.pause();
      setIsPlaying(false);
      setSleepTimer(null);
      notify('Sleep timer ended');
    }, sleepTimer * 60 * 1000);
    return () => clearTimeout(t);
  }, [sleepTimer]);

  // --- Audio Events ---
  useEffect(() => {
    const audio = audioRef.current;
    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => setDuration(audio.duration);
    const onEnd = () => handleNext(true);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('ended', onEnd);
    };
  }, [queue, currentSongId, shuffle, repeat]);

  const currentSong = useMemo(() => songs.find((s) => s.id === currentSongId) || null, [songs, currentSongId]);

  const playSong = async (song, customQueue = null) => {
    try {
      const blob = await getAudioBlob(song.id);
      if (!blob) {
        notify('Audio file not found locally');
        return;
      }
      initAudioContext();
      if (audioCtxRef.current?.state === 'suspended') {
        await audioCtxRef.current.resume();
      }
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      audioRef.current.src = url;
      audioRef.current.playbackRate = playbackRate;
      await audioRef.current.play();
      setCurrentSongId(song.id);
      setIsPlaying(true);
      if (customQueue) setQueue(customQueue.map((s) => s.id));
      setRecentlyPlayed((prev) => [song.id, ...prev.filter((id) => id !== song.id)].slice(0, 20));
    } catch (err) {
      notify('Could not play audio file');
    }
  };

  const togglePlay = () => {
    if (!currentSong) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleNext = (fromEnd = false) => {
    if (repeat === 'one' && fromEnd) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }
    if (!queue.length) return;
    let nextId;
    if (shuffle && queue.length > 1) {
      const others = queue.filter((id) => id !== currentSongId);
      nextId = others[Math.floor(Math.random() * others.length)];
    } else {
      const idx = queue.indexOf(currentSongId);
      if (idx === queue.length - 1) {
        if (repeat === 'all' || !fromEnd) nextId = queue[0];
        else { setIsPlaying(false); return; }
      } else {
        nextId = queue[idx + 1];
      }
    }
    const nextSong = songs.find((s) => s.id === nextId);
    if (nextSong) playSong(nextSong);
  };

  const handlePrev = () => {
    if (currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }
    if (!queue.length) return;
    const idx = queue.indexOf(currentSongId);
    const prevId = idx <= 0 ? queue[queue.length - 1] : queue[idx - 1];
    const prevSong = songs.find((s) => s.id === prevId);
    if (prevSong) playSong(prevSong);
  };

  // --- Import Audio / WhatsApp Voice Notes ---
  const handleFileImport = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const newSongs = [];
    for (const file of files) {
      const id = `song_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await saveAudioBlob(id, file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      newSongs.push({
        id,
        title: cleanName,
        originalName: file.name,
        addedAt: new Date(file.lastModified || Date.now()).toISOString(),
        size: file.size,
        favorite: false,
        hidden: activeTab === 'vault',
        albumIds: selectedAlbumId ? [selectedAlbumId] : [],
      });
    }
    setSongs((prev) => [...newSongs, ...prev]);
    notify(`Added ${newSongs.length} audio file(s)`);
    e.target.value = '';
  };

  // --- Album Management ---
  const handleCreateAlbum = () => {
    if (!albumNameInput.trim()) return;
    const newAlbum = {
      id: `alb_${Date.now()}`,
      name: albumNameInput.trim(),
      cover: albumCoverInput,
      hidden: albumHiddenInput || activeTab === 'vault',
      createdAt: new Date().toISOString(),
    };
    setAlbums((prev) => [...prev, newAlbum]);
    setAlbumNameInput('');
    setAlbumCoverInput(null);
    setAlbumHiddenInput(false);
    setNewAlbumModal(false);
    notify('Album created');
  };

  const handleCoverUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setAlbumCoverInput(reader.result);
    reader.readAsDataURL(file);
  };

  const moveAlbum = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= albums.length) return;
    const updated = [...albums];
    [updated[index], updated[target]] = [updated[target], updated[index]];
    setAlbums(updated);
  };

  // --- Song Actions ---
  const toggleFavorite = (id) => {
    setSongs((prev) => prev.map((s) => (s.id === id ? { ...s, favorite: !s.favorite } : s)));
  };

  const toggleHideSong = (ids) => {
    setSongs((prev) => prev.map((s) => (ids.includes(s.id) ? { ...s, hidden: !s.hidden } : s)));
    notify(`Updated visibility for ${ids.length} song(s)`);
    setSelectMode(false);
    setSelectedIds([]);
  };

  const deleteSongs = async (ids) => {
    for (const id of ids) await deleteAudioBlob(id);
    setSongs((prev) => prev.filter((s) => !ids.includes(s.id)));
    setRecentlyPlayed((prev) => prev.filter((id) => !ids.includes(id)));
    if (ids.includes(currentSongId)) {
      audioRef.current.pause();
      setIsPlaying(false);
      setCurrentSongId(null);
    }
    notify(`Deleted ${ids.length} song(s)`);
    setSelectMode(false);
    setSelectedIds([]);
  };

  const renameSong = () => {
    if (!editingSong || !editSongTitle.trim()) return;
    setSongs((prev) => prev.map((s) => (s.id === editingSong.id ? { ...s, title: editSongTitle.trim() } : s)));
    setEditingSong(null);
    notify('Renamed song');
  };

  const assignToAlbum = (albumId) => {
    if (!addToAlbumSongIds) return;
    setSongs((prev) =>
      prev.map((s) => {
        if (!addToAlbumSongIds.includes(s.id)) return s;
        const exists = s.albumIds.includes(albumId);
        return {
          ...s,
          albumIds: exists ? s.albumIds.filter((id) => id !== albumId) : [...s.albumIds, albumId],
        };
      })
    );
    notify('Updated album assignment');
  };

  // --- Sharing (Single Song / Album / Multi / Full Backup) ---
  const shareSongs = async (songIds) => {
    const chosen = songs.filter((s) => songIds.includes(s.id));
    if (!chosen.length) return;
    try {
      const files = [];
      for (const s of chosen.slice(0, 10)) {
        const blob = await getAudioBlob(s.id);
        if (blob) files.push(new File([blob], s.originalName || `${s.title}.mp3`, { type: blob.type || 'audio/mpeg' }));
      }
      if (navigator.canShare && files.length && navigator.canShare({ files })) {
        await navigator.share({ title: 'Mokkaw Player <3', files });
        return;
      }
      if (navigator.share) {
        await navigator.share({
          title: 'Mokkaw Player <3',
          text: `Songs from Mokkaw Player:\n${chosen.map((s) => `• ${s.title}`).join('\n')}`,
        });
        return;
      }
    } catch {}
    navigator.clipboard?.writeText(chosen.map((s) => s.title).join('\n'));
    notify('Copied song list to clipboard');
  };

  const exportAllData = () => {
    const data = { exportedAt: new Date().toISOString(), songs, albums, recentlyPlayed, theme, eqGains };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mokkaw-player-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    notify('Backup exported');
  };

  const importBackupData = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (Array.isArray(parsed.songs)) setSongs(parsed.songs);
        if (Array.isArray(parsed.albums)) setAlbums(parsed.albums);
        if (Array.isArray(parsed.recentlyPlayed)) setRecentlyPlayed(parsed.recentlyPlayed);
        notify('Backup metadata restored');
      } catch {
        notify('Invalid backup file');
      }
    };
    reader.readAsText(file);
  };

  // --- Filtered & Sorted Lists ---
  const visibleSongs = useMemo(() => {
    let list = songs.filter((s) => (activeTab === 'vault' ? s.hidden : !s.hidden));
    if (activeTab === 'favorites') list = list.filter((s) => s.favorite);
    if (selectedAlbumId) list = list.filter((s) => s.albumIds.includes(selectedAlbumId));
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((s) => s.title.toLowerCase().includes(q) || s.originalName.toLowerCase().includes(q));
    }
    return [...list].sort((a, b) => {
      if (sortBy === 'nameAsc') return a.title.localeCompare(b.title);
      if (sortBy === 'dateAsc') return new Date(a.addedAt) - new Date(b.addedAt);
      if (sortBy === 'favorites') return Number(b.favorite) - Number(a.favorite);
      return new Date(b.addedAt) - new Date(a.addedAt);
    });
  }, [songs, activeTab, selectedAlbumId, searchQuery, sortBy]);

  const visibleAlbums = useMemo(
    () => albums.filter((a) => (activeTab === 'vault' ? a.hidden : !a.hidden)),
    [albums, activeTab]
  );

  // --- Vault Unlock ---
  const handleUnlockVault = () => {
    if (pinInput === vaultPin) {
      setVaultUnlocked(true);
      setPinInput('');
      notify('Vault unlocked');
    } else {
      notify('Wrong PIN');
    }
  };

  const handleForgotRecovery = () => {
    if (recoveryDate.trim() === '20-10-24') {
      setVaultUnlocked(true);
      setShowForgot(false);
      setRecoveryDate('');
      notify('Recovered with our date <3');
    } else {
      notify('Wrong date — ask Shyam!');
    }
  };

  // --- Song Row Component ---
  const SongRow = ({ song, listContext }) => {
    const selected = selectedIds.includes(song.id);
    const active = currentSongId === song.id;
    return (
      <div
        onClick={() => {
          if (selectMode) {
            setSelectedIds((prev) => (prev.includes(song.id) ? prev.filter((x) => x !== song.id) : [...prev, song.id]));
          } else {
            playSong(song, listContext);
          }
        }}
        className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition ${
          active ? 'bg-rose-500/15 border border-rose-500/40' : bgCard
        }`}
      >
        {selectMode ? (
          selected ? <CheckSquare className="w-5 h-5 text-rose-500 shrink-0" /> : <Square className="w-5 h-5 text-zinc-500 shrink-0" />
        ) : (
          <div className="w-10 h-10 rounded-lg bg-zinc-900 flex items-center justify-center shrink-0">
            <Music className={`w-5 h-5 ${active ? 'text-rose-500' : 'text-zinc-400'}`} />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className={`font-medium truncate ${active ? 'text-rose-400' : ''}`}>{song.title}</p>
          <p className="text-xs text-zinc-500 truncate">
            {new Date(song.addedAt).toLocaleDateString()} • {(song.size / (1024 * 1024)).toFixed(1)} MB
          </p>
        </div>
        {!selectMode && (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => toggleFavorite(song.id)} className="p-2 rounded-full hover:bg-zinc-800">
              <Heart className={`w-4 h-4 ${song.favorite ? 'fill-rose-500 text-rose-500' : 'text-zinc-400'}`} />
            </button>
            <button onClick={() => { setEditingSong(song); setEditSongTitle(song.title); }} className="p-2 rounded-full hover:bg-zinc-800">
              <Edit3 className="w-4 h-4 text-zinc-400" />
            </button>
            <button onClick={() => setAddToAlbumSongIds([song.id])} className="p-2 rounded-full hover:bg-zinc-800">
              <FolderPlus className="w-4 h-4 text-zinc-400" />
            </button>
            <button onClick={() => shareSongs([song.id])} className="p-2 rounded-full hover:bg-zinc-800">
              <Share2 className="w-4 h-4 text-zinc-400" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`min-h-screen ${bgMain} pb-36 font-sans`}>
      <input ref={fileInputRef} type="file" accept="audio/*" multiple className="hidden" onChange={handleFileImport} />
      <input ref={restoreInputRef} type="file" accept=".json" className="hidden" onChange={importBackupData} />

      {/* Header */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-black/80 border-b border-zinc-900 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight">Mokkaw Player <span className="text-rose-500">&lt;3</span></h1>
          <p className="text-[11px] text-zinc-500">100% Local • Pure AMOLED</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
          <button onClick={() => setActiveTab('vault')} className="p-2 rounded-full bg-zinc-900 hover:bg-zinc-800">
            <Lock className={`w-4 h-4 ${activeTab === 'vault' ? 'text-rose-500' : 'text-zinc-300'}`} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-2xl mx-auto p-4 space-y-5">
        {/* Search Bar */}
        {activeTab !== 'settings' && activeTab !== 'vault' && (
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search songs or WhatsApp voice notes..."
              className={`w-full pl-10 pr-4 py-2.5 rounded-xl text-sm outline-none focus:ring-1 focus:ring-rose-500 ${bgInput}`}
            />
          </div>
        )}

        {/* Multi-Select Bulk Action Bar */}
        {selectMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-rose-950/40 border border-rose-500/40">
            <span className="text-xs font-semibold text-rose-300">{selectedIds.length} selected</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setSelectedIds(visibleSongs.map((s) => s.id))} className="text-xs px-2 py-1 rounded bg-zinc-900">All</button>
              <button onClick={() => setAddToAlbumSongIds(selectedIds)} className="text-xs px-2 py-1 rounded bg-zinc-900">Album</button>
              <button onClick={() => toggleHideSong(selectedIds)} className="text-xs px-2 py-1 rounded bg-zinc-900">Hide</button>
              <button onClick={() => shareSongs(selectedIds)} className="text-xs px-2 py-1 rounded bg-zinc-900">Share</button>
              <button onClick={() => deleteSongs(selectedIds)} className="text-xs px-2 py-1 rounded bg-rose-600 text-white">Delete</button>
              <button onClick={() => { setSelectMode(false); setSelectedIds([]); }} className="text-xs px-2 py-1 rounded bg-zinc-800">Cancel</button>
            </div>
          </div>
        )}

        {/* HOME TAB */}
        {activeTab === 'home' && !selectedAlbumId && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setActiveTab('favorites')} className={`p-4 rounded-2xl flex items-center gap-3 ${bgCard}`}>
                <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
                <div className="text-left">
                  <p className="text-sm font-semibold">Favorites</p>
                  <p className="text-xs text-zinc-500">{songs.filter((s) => s.favorite && !s.hidden).length} songs</p>
                </div>
              </button>
              <button onClick={() => setActiveTab('albums')} className={`p-4 rounded-2xl flex items-center gap-3 ${bgCard}`}>
                <Disc className="w-5 h-5 text-rose-400" />
                <div className="text-left">
                  <p className="text-sm font-semibold">Albums</p>
                  <p className="text-xs text-zinc-500">{albums.filter((a) => !a.hidden).length} folders</p>
                </div>
              </button>
            </div>

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-300">Recently Played</h2>
                <Clock className="w-4 h-4 text-zinc-500" />
              </div>
              {recentlyPlayed.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center rounded-xl border border-dashed border-zinc-800">
                  No songs played yet. Tap "+ Add" to import MP3s or WhatsApp voice notes.
                </p>
              ) : (
                <div className="space-y-2">
                  {recentlyPlayed.slice(0, 5).map((id) => {
                    const s = songs.find((x) => x.id === id && !x.hidden);
                    return s ? <SongRow key={s.id} song={s} listContext={visibleSongs} /> : null;
                  })}
                </div>
              )}
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-300">Recently Added</h2>
                <button onClick={() => setActiveTab('songs')} className="text-xs text-rose-400">See all</button>
              </div>
              {visibleSongs.slice(0, 5).length === 0 ? (
                <div className="py-10 text-center space-y-3 rounded-2xl border border-dashed border-zinc-800">
                  <Music className="w-8 h-8 text-zinc-600 mx-auto" />
                  <p className="text-sm text-zinc-400">Your library is empty</p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-semibold"
                  >
                    Import Audio / Voice Notes
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleSongs.slice(0, 5).map((s) => <SongRow key={s.id} song={s} listContext={visibleSongs} />)}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ALBUMS TAB */}
        {activeTab === 'albums' && !selectedAlbumId && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Albums & Folders</h2>
              <button
                onClick={() => { setAlbumHiddenInput(false); setNewAlbumModal(true); }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs"
              >
                <FolderPlus className="w-3.5 h-3.5 text-rose-500" /> New Album
              </button>
            </div>
            {visibleAlbums.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center rounded-xl border border-dashed border-zinc-800">
                No albums yet. Create one to organize your songs!
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {visibleAlbums.map((alb, idx) => (
                  <div key={alb.id} className={`rounded-2xl overflow-hidden ${bgCard}`}>
                    <div onClick={() => setSelectedAlbumId(alb.id)} className="cursor-pointer">
                      <div className="h-28 bg-zinc-900 flex items-center justify-center overflow-hidden">
                        {alb.cover ? <img src={alb.cover} alt={alb.name} className="w-full h-full object-cover" /> : <Disc className="w-10 h-10 text-zinc-700" />}
                      </div>
                      <div className="p-3">
                        <p className="font-semibold text-sm truncate">{alb.name}</p>
                        <p className="text-[11px] text-zinc-500">{songs.filter((s) => s.albumIds.includes(alb.id)).length} songs</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-3 pb-2 border-t border-zinc-900/80 pt-2">
                      <div className="flex gap-1">
                        <button onClick={() => moveAlbum(idx, -1)} className="p-1 rounded hover:bg-zinc-800"><ChevronUp className="w-3.5 h-3.5" /></button>
                        <button onClick={() => moveAlbum(idx, 1)} className="p-1 rounded hover:bg-zinc-800"><ChevronDown className="w-3.5 h-3.5" /></button>
                      </div>
                      <button
                        onClick={() => setAlbums((prev) => prev.filter((a) => a.id !== alb.id))}
                        className="p-1 rounded hover:bg-zinc-800 text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SONGS / FAVORITES / SELECTED ALBUM */}
        {(activeTab === 'songs' || activeTab === 'favorites' || selectedAlbumId) && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {selectedAlbumId && (
                  <button onClick={() => setSelectedAlbumId(null)} className="text-xs px-2 py-1 rounded bg-zinc-900">← Back</button>
                )}
                <h2 className="text-base font-bold truncate">
                  {selectedAlbumId ? albums.find((a) => a.id === selectedAlbumId)?.name : activeTab === 'favorites' ? 'Favorites' : 'All Songs'}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-zinc-900 text-xs px-2 py-1.5 rounded-lg outline-none"
                >
                  <option value="dateDesc">Newest</option>
                  <option value="dateAsc">Oldest</option>
                  <option value="nameAsc">A–Z</option>
                  <option value="favorites">Favorites</option>
                </select>
                <button
                  onClick={() => { setSelectMode(!selectMode); setSelectedIds([]); }}
                  className="text-xs px-2.5 py-1.5 rounded-lg bg-zinc-900"
                >
                  {selectMode ? 'Done' : 'Select'}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              {visibleSongs.map((s) => <SongRow key={s.id} song={s} listContext={visibleSongs} />)}
              {visibleSongs.length === 0 && (
                <p className="text-xs text-zinc-500 text-center py-8">No songs found here.</p>
              )}
            </div>
          </div>
        )}

        {/* HIDDEN VAULT TAB */}
        {activeTab === 'vault' && (
          <div className="space-y-4">
            {!vaultUnlocked ? (
              <div className={`p-6 rounded-2xl text-center space-y-4 ${bgCard}`}>
                <Lock className="w-8 h-8 text-rose-500 mx-auto" />
                <h2 className="text-lg font-bold">Hidden Vault</h2>
                {!showForgot ? (
                  <>
                    <input
                      type="password"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Enter Vault PIN (default 1234)"
                      className={`w-full px-4 py-2.5 rounded-xl text-center tracking-widest outline-none ${bgInput}`}
                    />
                    <button onClick={handleUnlockVault} className="w-full py-2.5 rounded-xl bg-rose-600 text-white font-semibold">
                      Unlock Vault
                    </button>
                    <button onClick={() => setShowForgot(true)} className="text-xs text-zinc-400 underline">
                      Forgot Password?
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-zinc-400">Enter our meeting date (DD-MM-YY) to unlock:</p>
                    <input
                      type="text"
                      value={recoveryDate}
                      onChange={(e) => setRecoveryDate(e.target.value)}
                      placeholder="e.g. 20-10-24"
                      className={`w-full px-4 py-2.5 rounded-xl text-center outline-none ${bgInput}`}
                    />
                    <button onClick={handleForgotRecovery} className="w-full py-2.5 rounded-xl bg-rose-600 text-white font-semibold">
                      Verify & Unlock
                    </button>
                    <button onClick={() => setShowForgot(false)} className="text-xs text-zinc-400">Back to PIN</button>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold flex items-center gap-2"><Unlock className="w-4 h-4 text-rose-500" /> Hidden Vault</h2>
                  <button onClick={() => setVaultUnlocked(false)} className="text-xs px-3 py-1 rounded bg-zinc-900">Lock</button>
                </div>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold"
                >
                  + Add Hidden Audio Directly
                </button>
                <div className="space-y-2">
                  {visibleSongs.map((s) => <SongRow key={s.id} song={s} listContext={visibleSongs} />)}
                  {visibleSongs.length === 0 && (
                    <p className="text-xs text-zinc-500 text-center py-6">No hidden songs yet.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold">Settings</h2>
            <div className={`p-4 rounded-2xl flex items-center justify-between ${bgCard}`}>
              <span className="text-sm font-medium">Theme</span>
              <button
                onClick={() => setTheme(isDark ? 'light' : 'dark')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900 text-xs"
              >
                {isDark ? <Moon className="w-3.5 h-3.5 text-rose-400" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
                {isDark ? 'AMOLED Dark' : 'Light'}
              </button>
            </div>

            <div className={`p-4 rounded-2xl space-y-3 ${bgCard}`}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">5-Band Equalizer</span>
                <div className="flex gap-1">
                  {Object.keys(EQ_PRESETS).map((p) => (
                    <button
                      key={p}
                      onClick={() => { setEqPreset(p); setEqGains(EQ_PRESETS[p]); }}
                      className={`text-[10px] px-2 py-1 rounded ${eqPreset === p ? 'bg-rose-600 text-white' : 'bg-zinc-900'}`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-5 gap-2 pt-2">
                {EQ_LABELS.map((label, i) => (
                  <div key={label} className="flex flex-col items-center gap-1">
                    <input
                      type="range"
                      min="-12"
                      max="12"
                      value={eqGains[i]}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setEqPreset('Custom');
                        setEqGains((prev) => prev.map((g, idx) => (idx === i ? val : g)));
                      }}
                      className="w-16 accent-rose-500 -rotate-90 my-6"
                    />
                    <span className="text-[10px] text-zinc-400">{label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={`p-4 rounded-2xl space-y-3 ${bgCard}`}>
              <span className="text-sm font-medium">Backup & Restore Data</span>
              <div className="flex gap-2">
                <button onClick={exportAllData} className="flex-1 py-2 rounded-xl bg-zinc-900 text-xs flex items-center justify-center gap-1.5">
                  <Download className="w-3.5 h-3.5" /> Export JSON
                </button>
                <button onClick={() => restoreInputRef.current?.click()} className="flex-1 py-2 rounded-xl bg-zinc-900 text-xs flex items-center justify-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> Restore JSON
                </button>
              </div>
            </div>

            <div className={`p-4 rounded-2xl space-y-2 ${bgCard}`}>
              <span className="text-sm font-medium">Change Vault PIN</span>
              <input
                type="password"
                value={vaultPin}
                onChange={(e) => setVaultPin(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl text-sm outline-none ${bgInput}`}
              />
              <p className="text-[11px] text-zinc-500">Recovery date stays set to 20-10-24 &lt;3</p>
            </div>
          </div>
        )}
      </main>

      {/* Mini Player Bar */}
      {currentSong && (
        <div
          onClick={() => setShowFullPlayer(true)}
          className="fixed bottom-16 left-2 right-2 max-w-2xl mx-auto rounded-2xl bg-zinc-950/95 backdrop-blur border border-zinc-800 p-3 flex items-center gap-3 z-40 cursor-pointer"
        >
          <div className="w-10 h-10 rounded-lg bg-rose-500/20 flex items-center justify-center">
            <Music className="w-5 h-5 text-rose-500" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">{currentSong.title}</p>
            <p className="text-[11px] text-zinc-400">{formatTime(currentTime)} / {formatTime(duration)}</p>
          </div>
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <button onClick={togglePlay} className="p-2 rounded-full bg-rose-600 text-white">
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button onClick={() => handleNext(false)} className="p-2 rounded-full hover:bg-zinc-800">
              <SkipForward className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Full Screen Now Playing Modal */}
      {showFullPlayer && currentSong && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between p-6">
          <div className="flex items-center justify-between">
            <button onClick={() => setShowFullPlayer(false)} className="p-2 rounded-full bg-zinc-900">
              <ChevronDown className="w-5 h-5" />
            </button>
            <span className="text-xs text-zinc-400 uppercase tracking-widest">Now Playing</span>
            <button onClick={() => shareSongs([currentSong.id])} className="p-2 rounded-full bg-zinc-900">
              <Share2 className="w-4 h-4" />
            </button>
          </div>

          <div className="w-56 h-56 mx-auto rounded-3xl bg-zinc-950 border border-zinc-800 flex items-center justify-center">
            <Music className="w-20 h-20 text-rose-500/80" />
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="text-xl font-bold truncate">{currentSong.title}</h2>
                <p className="text-xs text-zinc-500">{new Date(currentSong.addedAt).toLocaleDateString()}</p>
              </div>
              <button onClick={() => toggleFavorite(currentSong.id)} className="p-2">
                <Heart className={`w-6 h-6 ${currentSong.favorite ? 'fill-rose-500 text-rose-500' : 'text-zinc-400'}`} />
              </button>
            </div>

            <div>
              <input
                type="range"
                min="0"
                max={duration || 100}
                value={currentTime}
                onChange={(e) => { audioRef.current.currentTime = Number(e.target.value); }}
                className="w-full accent-rose-500"
              />
              <div className="flex justify-between text-[11px] text-zinc-500 mt-1">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <div className="flex items-center justify-around">
              <button onClick={() => setShuffle(!shuffle)} className={shuffle ? 'text-rose-500' : 'text-zinc-500'}>
                <Shuffle className="w-5 h-5" />
              </button>
              <button onClick={handlePrev} className="p-2"><SkipBack className="w-7 h-7" /></button>
              <button onClick={togglePlay} className="w-16 h-16 rounded-full bg-rose-600 flex items-center justify-center text-white">
                {isPlaying ? <Pause className="w-7 h-7" /> : <Play className="w-7 h-7 ml-1" />}
              </button>
              <button onClick={() => handleNext(false)} className="p-2"><SkipForward className="w-7 h-7" /></button>
              <button
                onClick={() => setRepeat(repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off')}
                className={repeat !== 'off' ? 'text-rose-500' : 'text-zinc-500'}
              >
                <Repeat className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 text-xs text-zinc-400">
              <button onClick={() => setPlaybackRate((r) => (r >= 2 ? 0.5 : r + 0.25))} className="px-3 py-1.5 rounded-full bg-zinc-900">
                Speed: {playbackRate}x
              </button>
              <button onClick={() => setSleepTimer(sleepTimer ? null : 15)} className="px-3 py-1.5 rounded-full bg-zinc-900">
                Sleep: {sleepTimer ? `${sleepTimer}m` : 'Off'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals: New Album, Rename Song, Assign Album */}
      {newAlbumModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm p-5 rounded-2xl space-y-3 ${bgCard}`}>
            <h3 className="font-bold">Create Album</h3>
            <input
              type="text"
              value={albumNameInput}
              onChange={(e) => setAlbumNameInput(e.target.value)}
              placeholder="Album name..."
              className={`w-full px-3 py-2 rounded-xl text-sm outline-none ${bgInput}`}
            />
            <button onClick={() => coverInputRef.current?.click()} className="w-full py-2 rounded-xl bg-zinc-900 text-xs">
              {albumCoverInput ? 'Cover Selected ✓' : 'Pick Cover Image (optional)'}
            </button>
            <input ref={coverInputRef} type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
            <div className="flex gap-2">
              <button onClick={() => setNewAlbumModal(false)} className="flex-1 py-2 rounded-xl bg-zinc-900 text-xs">Cancel</button>
              <button onClick={handleCreateAlbum} className="flex-1 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold">Create</button>
            </div>
          </div>
        </div>
      )}

      {editingSong && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm p-5 rounded-2xl space-y-3 ${bgCard}`}>
            <h3 className="font-bold">Rename Song</h3>
            <input
              type="text"
              value={editSongTitle}
              onChange={(e) => setEditSongTitle(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-sm outline-none ${bgInput}`}
            />
            <div className="flex gap-2">
              <button onClick={() => setEditingSong(null)} className="flex-1 py-2 rounded-xl bg-zinc-900 text-xs">Cancel</button>
              <button onClick={renameSong} className="flex-1 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold">Save</button>
            </div>
          </div>
        </div>
      )}

      {addToAlbumSongIds && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm p-5 rounded-2xl space-y-3 ${bgCard}`}>
            <h3 className="font-bold">Add to Album</h3>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {albums.map((alb) => (
                <button
                  key={alb.id}
                  onClick={() => assignToAlbum(alb.id)}
                  className="w-full text-left px-3 py-2 rounded-xl bg-zinc-900 text-sm hover:bg-zinc-800"
                >
                  {alb.name}
                </button>
              ))}
              {albums.length === 0 && <p className="text-xs text-zinc-500">No albums yet.</p>}
            </div>
            <button onClick={() => setAddToAlbumSongIds(null)} className="w-full py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold">Done</button>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-black/95 border-t border-zinc-900 px-2 py-2 flex justify-around z-30">
        {[
          { id: 'home', label: 'Home', icon: Music },
          { id: 'albums', label: 'Albums', icon: Disc },
          { id: 'songs', label: 'All', icon: ListMusic },
          { id: 'favorites', label: 'Favs', icon: Heart },
          { id: 'settings', label: 'Settings', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setSelectedAlbumId(null); setSelectMode(false); }}
              className={`flex flex-col items-center gap-1 px-3 py-1 ${active ? 'text-rose-500' : 'text-zinc-500'}`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 bg-zinc-900 border border-rose-500/40 text-white text-xs px-4 py-2 rounded-full z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
