
import React, { useState, useEffect } from 'react';
import { Coordinates, Zone, MusicTrack, Language } from '../types';
import { X, Music, Upload, Loader2, Sparkles, Image as ImageIcon, Search, ChevronRight, Play, Download } from 'lucide-react';
import { generateZoneDetails } from '../services/geminiService';
import { audioStorage, LAST_CHOSEN_SONG_ID } from '../src/services/audioStorage';
import { searchMusic, downloadTrack, JamendoTrack } from '../services/musicService';

interface ZoneModalProps {
  location: Coordinates;
  points?: Coordinates[];
  onSave: (zone: Zone) => void;
  onCancel: () => void;
  language: Language;
  uiTheme: 'dark' | 'light';
  uiStyle: 'classic' | 'pixel' | 'liquid-glass';
}

const ZoneModal: React.FC<ZoneModalProps> = ({ location, points, onSave, onCancel, language, uiTheme, uiStyle }) => {
  const [name, setName] = useState('');
  const [notificationMessage, setNotificationMessage] = useState('');
  const [radius, setRadius] = useState(50);
  const [musicFile, setMusicFile] = useState<File | null>(null);
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<JamendoTrack[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  // Load last chosen song on mount
  useEffect(() => {
    const loadLastSong = async () => {
      try {
        const lastAudio = await audioStorage.getAudio(LAST_CHOSEN_SONG_ID);
        if (lastAudio) {
          setMusicFile(lastAudio.file as File);
          const lastCover = localStorage.getItem('musicmaps_last_cover');
          if (lastCover) {
            setCoverImage(lastCover);
          }
        }
      } catch (err) {
        console.error("Error loading last song:", err);
      }
    };
    loadLastSong();
  }, []);

  const t = {
    es: {
      title: 'Nueva Zona',
      idLabel: 'Identificador',
      idPlaceholder: 'Nombre de la ubicación',
      suggestTip: 'Sugerir nombre con IA',
      notifLabel: 'Mensaje de Notificación',
      notifPlaceholder: 'Ej. Llegar al trabajo, comprar pan (Opcional)',
      rangeLabel: 'Rango Geográfico',
      audioTitle: 'Configuración de Audio',
      audioDesc: 'Música y portada personalizada',
      uploadAudio: 'Subir Audio',
      uploadCover: 'Subir Portada',
      optional: '(Opcional)',
      saveBtn: 'Guardar Cambios',
      changeCover: 'Cambiar Portada',
      searchMusic: 'Buscar Música Gratis',
      localFile: 'Archivo Local',
      searchPlaceholder: 'Busca por género o nombre...',
      searching: 'Buscando...',
      downloading: 'Descargando audio...',
      pickTrack: 'Seleccionar',
      noResults: 'No se encontraron canciones',
      minChars: 'Escribe al menos 2 letras'
    },
    en: {
      title: 'New Zone',
      idLabel: 'Identifier',
      idPlaceholder: 'Location name',
      suggestTip: 'Suggest name with IA',
      notifLabel: 'Notification Message',
      notifPlaceholder: 'e.g., At work, buy milk (Optional)',
      rangeLabel: 'Geographic Range',
      audioTitle: 'Audio Setup',
      audioDesc: 'Custom music and cover',
      uploadAudio: 'Upload Audio',
      uploadCover: 'Upload Cover',
      optional: '(Optional)',
      saveBtn: 'Save Changes',
      changeCover: 'Change Cover',
      searchMusic: 'Search Free Music',
      localFile: 'Local File',
      searchPlaceholder: 'Search by genre or name...',
      searching: 'Searching...',
      downloading: 'Downloading audio...',
      pickTrack: 'Select',
      noResults: 'No songs found',
      minChars: 'Type at least 2 characters'
    },
    pt: {
      title: 'Nova Zona',
      idLabel: 'Identificador',
      idPlaceholder: 'Nome do local',
      suggestTip: 'Sugerir nome com IA',
      notifLabel: 'Mensagem de Notificação',
      notifPlaceholder: 'Ex. No trabalho, comprar pão (Opcional)',
      rangeLabel: 'Alcance Geográfico',
      audioTitle: 'Configuração de Áudio',
      audioDesc: 'Música e capa personalizada',
      uploadAudio: 'Carregar Áudio',
      uploadCover: 'Carregar Capa',
      optional: '(Opcional)',
      saveBtn: 'Salvar Alterações',
      changeCover: 'Mudar Capa',
      searchMusic: 'Buscar Música Grátis',
      localFile: 'Arquivo Local',
      searchPlaceholder: 'Procure por gênero ou nome...',
      searching: 'Buscando...',
      downloading: 'Baixando áudio...',
      pickTrack: 'Selecionar',
      noResults: 'Nenhuma música encontrada',
      minChars: 'Digite pelo menos 2 caracteres'
    }
  }[language];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setMusicFile(e.target.files[0]);
    }
  };

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCoverImage(event.target?.result as string);
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const handleGeminiSuggestion = async () => {
    setIsGenerating(true);
    try {
      const details = await generateZoneDetails(location.lat, location.lng);
      setName(details.suggestedName);
    } catch (e) {
      console.error(e);
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (searchMode && !searchQuery) {
      handleSearch();
    }
  }, [searchMode]);

  const handleSearch = async () => {
    setIsSearching(true);
    try {
      const results = await searchMusic(searchQuery);
      setSearchResults(results);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSearching(false);
    }
  };

  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleSelectTrack = async (track: JamendoTrack) => {
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const blob = await downloadTrack(track.audiodownload);
      const file = new File([blob], `${track.name}.mp3`, { type: 'audio/mpeg' });
      setMusicFile(file);
      setCoverImage(track.image);
      setSearchMode(false);
      if (!name) setName(track.name);
    } catch (e) {
      console.error(e);
      setDownloadError(language === 'es' ? 'Error al descargar. Intenta con otra canción.' : 'Download failed. Try another song.');
      setTimeout(() => setDownloadError(null), 3000);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSave = () => {
    if (!name || !musicFile) return;

    const zoneId = Date.now().toString();
    const newZone: Zone = {
      id: zoneId,
      name,
      notificationMessage: notificationMessage.trim() || undefined,
      center: location,
      radius: points ? 0 : radius,
      points,
      music: {
        id: zoneId,
        file: musicFile,
        url: URL.createObjectURL(musicFile),
        name: musicFile.name,
        coverUrl: coverImage || undefined
      },
    };

    onSave(newZone);
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4">
      <div className={`${uiStyle === 'pixel' ? (uiTheme === 'light' ? 'bg-[#fdf8f5]' : 'bg-[#1a1c1e]') : uiStyle === 'liquid-glass' ? (uiTheme === 'light' ? 'bg-white/40 backdrop-blur-2xl' : 'bg-white/5 backdrop-blur-2xl') : (uiTheme === 'light' ? 'bg-[#f5f5f5]' : 'bg-[#121212]')} border ${uiTheme === 'light' ? 'border-black/5' : 'border-white/5'} w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.8)] flex flex-col gap-4 sm:gap-6 animate-in slide-in-from-bottom-20 duration-500 max-h-[95vh] sm:max-h-[90vh] overflow-y-auto custom-scrollbar`}>
        
        <div className="flex justify-between items-center">
          <h2 className={`text-xl sm:text-2xl font-black ${uiTheme === 'light' ? 'text-black' : 'text-white'} tracking-tighter`}>
            {t.title}
          </h2>
          <button onClick={onCancel} className={`p-2 ${uiStyle === 'pixel' ? 'bg-primary/20 text-primary' : uiStyle === 'liquid-glass' ? 'bg-white/10 text-white' : (uiTheme === 'light' ? 'hover:bg-black/5 text-black/40' : 'hover:bg-[#282828] text-[#B3B3B3]')} rounded-full transition-colors`}>
            <X className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        </div>

        <div className="space-y-4 sm:space-y-6">
          <div className="space-y-2">
            <label className={`text-[9px] sm:text-[10px] ${uiTheme === 'light' ? 'text-black/40' : 'text-[#B3B3B3]'} font-black uppercase tracking-[0.2em]`}>{t.idLabel}</label>
            <div className="flex gap-2">
              <input 
                type="text" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.idPlaceholder}
                className={`flex-1 ${uiStyle === 'pixel' ? (uiTheme === 'light' ? 'bg-primary/10 text-black' : 'bg-primary/5 text-white') : uiStyle === 'liquid-glass' ? (uiTheme === 'light' ? 'bg-white/20 text-black' : 'bg-white/5 text-white') : (uiTheme === 'light' ? 'bg-black/5 text-black placeholder:text-black/20' : 'bg-[#282828] text-white placeholder:text-[#535353]')} border-none rounded-2xl p-3 sm:p-4 text-sm sm:text-base focus:ring-2 focus:ring-primary outline-none font-bold`}
              />
              <button 
                onClick={handleGeminiSuggestion}
                disabled={isGenerating}
                className={`${uiStyle === 'pixel' ? 'bg-primary/20 hover:bg-primary/30' : uiStyle === 'liquid-glass' ? 'bg-white/10 hover:bg-white/20 text-primary' : (uiTheme === 'light' ? 'bg-black/5 hover:bg-black/10' : 'bg-[#282828] hover:bg-[#3e3e3e]')} p-3 sm:p-4 rounded-2xl text-primary disabled:opacity-50 transition-all border ${uiTheme === 'light' ? 'border-black/5' : 'border-white/5'}`}
                title={t.suggestTip}
              >
                {isGenerating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" fill="currentColor" />}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className={`text-[9px] sm:text-[10px] ${uiTheme === 'light' ? 'text-black/40' : 'text-[#B3B3B3]'} font-black uppercase tracking-[0.2em]`}>{t.notifLabel}</label>
            <input 
              type="text" 
              value={notificationMessage}
              onChange={(e) => setNotificationMessage(e.target.value)}
              placeholder={t.notifPlaceholder}
              className={`w-full ${uiStyle === 'pixel' ? (uiTheme === 'light' ? 'bg-primary/10 text-black' : 'bg-primary/5 text-white') : uiStyle === 'liquid-glass' ? (uiTheme === 'light' ? 'bg-white/20 text-black' : 'bg-white/5 text-white') : (uiTheme === 'light' ? 'bg-black/5 text-black placeholder:text-black/20' : 'bg-[#282828] text-white placeholder:text-[#535353]')} border-none rounded-2xl p-3 sm:p-4 text-sm sm:text-base focus:ring-2 focus:ring-primary outline-none font-bold`}
            />
          </div>

          {!points && (
            <div className="space-y-2 sm:space-y-3">
              <label className={`text-[9px] sm:text-[10px] ${uiTheme === 'light' ? 'text-black/40' : 'text-[#B3B3B3]'} font-black uppercase tracking-[0.2em] flex justify-between`}>
                <span>{t.rangeLabel}</span>
                <span className="text-primary">{radius}m</span>
              </label>
              <input 
                type="range" 
                min="5" 
                max="300" 
                step="5"
                value={radius} 
                onChange={(e) => setRadius(Number(e.target.value))}
                className={`w-full h-1 ${uiTheme === 'light' ? 'bg-black/10' : 'bg-[#282828]'} rounded-lg appearance-none cursor-pointer accent-primary`}
              />
            </div>
          )}

          <div className={`${uiStyle === 'pixel' ? (uiTheme === 'light' ? 'bg-primary/10' : 'bg-primary/5') : uiStyle === 'liquid-glass' ? (uiTheme === 'light' ? 'bg-white/20' : 'bg-white/5') : (uiTheme === 'light' ? 'bg-black/5' : 'bg-[#181818]')} p-4 sm:p-6 rounded-3xl border ${uiTheme === 'light' ? 'border-black/5' : 'border-white/5'} space-y-3 sm:space-y-4`}>
            <div className="flex items-center gap-3">
                <div className={`w-8 h-8 sm:w-10 sm:h-10 ${uiStyle === 'pixel' ? 'bg-primary/30' : 'bg-primary'} rounded-xl flex items-center justify-center shrink-0`}>
                    <Music className={`${uiStyle === 'pixel' ? 'text-primary' : 'text-black'} w-4 h-4 sm:w-5 sm:h-5`} />
                </div>
                <div>
                    <h4 className={`text-xs sm:text-sm font-black ${uiTheme === 'light' ? 'text-black' : 'text-white'} uppercase tracking-tight`}>{t.audioTitle}</h4>
                    <p className={`text-[9px] sm:text-[10px] ${uiTheme === 'light' ? 'text-black/40' : 'text-[#B3B3B3]'} font-bold`}>{t.audioDesc}</p>
                </div>
            </div>
            
            <div className="flex gap-2 sm:gap-3">
                {!searchMode ? (
                  <>
                  <div className="relative group flex-1">
                      <input 
                        type="file" 
                        accept="audio/*"
                        onChange={handleFileChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                      />
                      <div className={`h-full flex flex-col items-center gap-2 p-3 sm:p-4 ${uiStyle === 'pixel' ? 'bg-primary/10' : uiStyle === 'liquid-glass' ? 'bg-white/10' : (uiTheme === 'light' ? 'bg-black/5' : 'bg-[#282828]')} rounded-2xl border border-transparent group-hover:border-primary transition-all text-center justify-center min-h-[80px] sm:min-h-[100px]`}>
                        <Upload className={`w-4 h-4 sm:w-5 sm:h-5 ${uiTheme === 'light' ? 'text-black/20' : 'text-[#B3B3B3]'}`} />
                        <div className={`text-[9px] sm:text-[10px] font-bold ${uiTheme === 'light' ? 'text-black' : 'text-white'} line-clamp-2`}>
                          {musicFile ? musicFile.name : t.uploadAudio}
                        </div>
                      </div>
                  </div>
                  <button 
                    onClick={() => setSearchMode(true)}
                    className={`flex-1 h-full flex flex-col items-center gap-2 p-3 sm:p-4 ${uiStyle === 'pixel' ? 'bg-primary/10' : uiStyle === 'liquid-glass' ? 'bg-white/10' : (uiTheme === 'light' ? 'bg-black/5' : 'bg-[#282828]')} rounded-2xl border border-transparent hover:border-primary transition-all text-center justify-center min-h-[80px] sm:min-h-[100px]`}
                  >
                    <Search className={`w-4 h-4 sm:w-5 sm:h-5 ${uiTheme === 'light' ? 'text-black/20' : 'text-[#B3B3B3]'}`} />
                    <span className={`text-[9px] sm:text-[10px] font-bold ${uiTheme === 'light' ? 'text-black' : 'text-white'}`}>{t.searchMusic}</span>
                  </button>
                  </>
                ) : (
                  <div className="w-full space-y-3">
                    <div className="flex gap-2">
                      <input 
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                        placeholder={t.searchPlaceholder}
                        className={`flex-1 ${uiTheme === 'light' ? 'bg-black/5' : 'bg-[#282828]'} border-none rounded-xl p-3 text-xs outline-none font-bold`}
                      />
                      <button 
                        onClick={handleSearch}
                        disabled={isSearching}
                        className="bg-primary text-black p-3 rounded-xl disabled:opacity-50"
                      >
                        {isSearching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                      </button>
                      <button 
                        onClick={() => setSearchMode(false)}
                        className={`${uiTheme === 'light' ? 'bg-black/5' : 'bg-[#282828]'} p-3 rounded-xl`}
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div className="max-h-[220px] overflow-y-auto space-y-2 custom-scrollbar pr-1">
                      {isSearching && (
                        <div className="flex flex-col items-center justify-center py-8 gap-3">
                           <Loader2 size={24} className="animate-spin text-primary" />
                           <span className="text-[10px] font-black uppercase tracking-widest opacity-40">{t.searching}</span>
                        </div>
                      )}

                      {!isSearching && searchQuery.length > 0 && searchQuery.length < 2 && searchResults.length === 0 && (
                         <div className="text-center py-6 opacity-40 text-[10px] font-bold">
                           {t.minChars}
                         </div>
                      )}

                      {!isSearching && searchQuery.length >= 2 && searchResults.length === 0 && (
                         <div className="text-center py-8 opacity-40">
                            <Music size={24} className="mx-auto mb-2 opacity-20" />
                            <p className="text-[10px] font-bold">{t.noResults}</p>
                         </div>
                      )}

                      {isDownloading && (
                        <div className="flex items-center justify-center gap-2 py-4 bg-primary/5 rounded-xl animate-pulse">
                           <Loader2 size={16} className="animate-spin text-primary" />
                           <span className="text-[10px] font-black uppercase tracking-tight">{t.downloading}</span>
                        </div>
                      )}

                      {downloadError && (
                        <div className="py-3 px-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-[10px] font-bold text-center animate-in fade-in slide-in-from-top-1">
                          {downloadError}
                        </div>
                      )}

                      {searchResults.map(track => (
                        <div key={track.id} className={`flex items-center gap-3 p-2 rounded-xl ${uiTheme === 'light' ? 'bg-white hover:bg-black/5' : 'bg-black/20 hover:bg-[#282828]'} transition-colors group`}>
                          <img src={track.image} className="w-10 h-10 rounded-lg object-cover" alt={track.name} />
                          <div className="flex-1 min-w-0">
                            <h5 className="text-[10px] font-black truncate">{track.name}</h5>
                            <p className="text-[8px] opacity-60 truncate">{track.artist_name}</p>
                          </div>
                          <button 
                            onClick={() => handleSelectTrack(track)}
                            className="p-2 bg-primary text-black rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                            title={t.pickTrack}
                          >
                            <Download size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <div className="relative group col-span-2">
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={handleCoverChange}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div className={`h-full flex flex-col items-center gap-2 p-3 sm:p-4 ${uiStyle === 'pixel' ? 'bg-primary/10' : uiStyle === 'liquid-glass' ? 'bg-white/10' : (uiTheme === 'light' ? 'bg-black/5' : 'bg-[#282828]')} rounded-2xl border border-transparent group-hover:border-primary transition-all text-center justify-center relative overflow-hidden min-h-[80px] sm:min-h-[100px]`}>
                      {coverImage ? (
                        <img src={coverImage} className="absolute inset-0 w-full h-full object-cover opacity-40" alt="Cover preview" />
                      ) : (
                        <ImageIcon className={`w-4 h-4 sm:w-5 sm:h-5 ${uiTheme === 'light' ? 'text-black/20' : 'text-[#B3B3B3]'}`} />
                      )}
                      <div className={`text-[9px] sm:text-[10px] font-bold ${uiTheme === 'light' ? 'text-black' : 'text-white'} relative z-20`}>
                        {coverImage ? t.changeCover : (
                          <div className="flex flex-col">
                            <span>{t.uploadCover}</span>
                            <span className="opacity-60 text-[7px] sm:text-[8px]">{t.optional}</span>
                          </div>
                        )}
                      </div>
                    </div>
                </div>
            </div>
          </div>
        </div>

        <button 
          onClick={handleSave}
          disabled={!name || !musicFile}
          className={`w-full ${uiStyle === 'pixel' ? 'bg-primary text-black' : 'bg-primary text-black'} hover:brightness-110 font-black py-3.5 sm:py-4 rounded-full transition-all duration-200 disabled:opacity-30 disabled:grayscale active:scale-95 shadow-xl shadow-primary/20 uppercase tracking-widest text-xs sm:text-sm`}
        >
          {t.saveBtn}
        </button>
      </div>
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: ${uiTheme === 'light' ? 'rgba(0,0,0,0.1)' : '#282828'}; border-radius: 10px; }
      `}</style>
    </div>
  );
};

export default ZoneModal;
