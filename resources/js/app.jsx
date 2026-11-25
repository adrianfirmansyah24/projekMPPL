import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import { api } from './api';

// Lucide icons as per Design System §8
import { 
  LayoutDashboard, 
  Camera, 
  BookOpen, 
  MapPin, 
  Clock, 
  Cpu, 
  ChevronLeft, 
  Baby, 
  Scale, 
  Activity, 
  Phone, 
  Info,
  CheckCircle2,
  Utensils,
  Settings,
  Sparkles,
  Brain,
  Menu,
  Plus,
  MessageSquare,
  Trash2,
  X
} from 'lucide-react';

// Page component imports (Desktop views)
import HomePage from './components/HomePage';
import ScreeningPage, { trackerRequest } from './components/ScreeningPage';
import EdukasiPage from './components/EdukasiPage';
import FaskesPage from './components/FaskesPage';
import SpreadsheetPage from './components/SpreadsheetPage';
import RiwayatPage from './components/RiwayatPage';
import FoodAiPage from './components/FoodAiPage';


// ============================================
// PLATFORM DETECTION HOOK (Design System §13)
// ============================================
function useIsDesktop() {
  const [is, setIs] = useState(() => window.innerWidth >= 1024);
  useEffect(() => {
    const h = () => setIs(window.innerWidth >= 1024);
    window.addEventListener("resize", h);
    return () => window.removeEventListener("resize", h);
  }, []);
  return is;
}

// ============================================
// NURA AI CHATBOT WIDGET WITH HISTORY & NEW CHAT
// ============================================
function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const DEFAULT_WELCOME = [
    { sender: 'bot', text: 'Halo! Saya NURA Assistant AI. Ada yang bisa saya bantu terkait fitur aplikasi NURA, stunting, gizi, atau tumbuh kembang anak?' }
  ];

  // Sessions stored in localStorage
  const [sessions, setSessions] = useState(() => {
    try {
      const saved = localStorage.getItem('nura_chat_sessions');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [currentSessionId, setCurrentSessionId] = useState(() => 'sess_' + Date.now());
  const [messages, setMessages] = useState(DEFAULT_WELCOME);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef(null);

  // Sync current messages to sessions state and localStorage
  useEffect(() => {
    if (messages.length <= 1) return;
    const userMsgs = messages.filter(m => m.sender === 'user');
    if (userMsgs.length === 0) return;

    const firstMsg = userMsgs[0].text;
    const title = firstMsg.length > 25 ? firstMsg.substring(0, 25) + '...' : firstMsg;
    const now = new Date();
    const dateStr = `${now.getDate()} ${now.toLocaleString('id-ID', { month: 'short' })} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    setSessions(prev => {
      const existingIdx = prev.findIndex(s => s.id === currentSessionId);
      let updated;
      if (existingIdx >= 0) {
        updated = [...prev];
        updated[existingIdx] = { ...updated[existingIdx], title, dateStr, messages };
      } else {
        updated = [{ id: currentSessionId, title, dateStr, messages }, ...prev];
      }
      try {
        localStorage.setItem('nura_chat_sessions', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, [messages, currentSessionId]);

  useEffect(() => {
    if (chatEndRef.current && !showHistory) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, showHistory]);

  const handleNewChat = () => {
    const newId = 'sess_' + Date.now();
    setCurrentSessionId(newId);
    setMessages(DEFAULT_WELCOME);
    setShowHistory(false);
  };

  const handleSelectSession = (session) => {
    setCurrentSessionId(session.id);
    setMessages(session.messages);
    setShowHistory(false);
  };

  const handleDeleteSession = (sessionId, e) => {
    e.stopPropagation();
    setSessions(prev => {
      const filtered = prev.filter(s => s.id !== sessionId);
      try {
        localStorage.setItem('nura_chat_sessions', JSON.stringify(filtered));
      } catch (err) {}
      return filtered;
    });
    if (currentSessionId === sessionId) {
      handleNewChat();
    }
  };

  const handleSend = () => {
    if (!input.trim() || loading) return;
    const userMsg = { sender: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const body = {
      conversation: [...messages, userMsg].map(m => ({
        role: m.sender === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }]
      }))
    };

    api('/chat', { method: 'POST', body: JSON.stringify(body) })
      .then(res => {
        setMessages(prev => [...prev, { sender: 'bot', text: res.output }]);
        setLoading(false);
      })
      .catch(() => {
        setMessages(prev => [...prev, { sender: 'bot', text: 'Maaf, terjadi kesalahan koneksi. Silakan coba lagi.' }]);
        setLoading(false);
      });
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {isOpen ? (
        <div className="w-80 md:w-96 h-[520px] bg-white border border-nura-foreground/15 rounded-2xl shadow-2xl flex flex-col justify-between overflow-hidden animate-scaleIn text-nura-foreground font-sans relative">
          
          {/* Header */}
          <div className="p-3 bg-gradient-to-r from-nura-blue to-nura-blue/90 border-b border-nura-blue/20 flex items-center justify-between text-white select-none">
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setShowHistory(prev => !prev)}
                title="Riwayat Chat"
                className="p-1.5 hover:bg-white/10 rounded-lg transition-colors flex items-center justify-center text-white"
              >
                <Menu className="w-4 h-4" />
              </button>
              <span className="w-2.5 h-2.5 rounded-full bg-nura-teal animate-pulse"></span>
              <h4 className="text-xs font-bold uppercase tracking-wider">NURA Assistant AI</h4>
            </div>
            <div className="flex items-center gap-1">
              <button 
                onClick={handleNewChat}
                title="Chat Baru"
                className="px-2 py-1 bg-white/15 hover:bg-white/25 rounded-md text-[10px] font-bold flex items-center gap-1 text-white transition-colors"
              >
                <Plus className="w-3 h-3" /> Chat Baru
              </button>
              <button 
                onClick={() => { setIsOpen(false); setShowHistory(false); }} 
                className="p-1.5 hover:bg-white/10 rounded-lg text-blue-150 hover:text-white text-xs transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Chat History Panel (Overlay) */}
          {showHistory ? (
            <div className="flex-1 p-3 overflow-y-auto bg-slate-50 flex flex-col gap-2">
              <div className="flex items-center justify-between px-1 py-1">
                <span className="text-[11px] font-bold text-nura-foreground/70 uppercase tracking-wider">Riwayat Percakapan</span>
                <button 
                  onClick={handleNewChat} 
                  className="text-xs text-nura-blue font-bold hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Baru
                </button>
              </div>

              {sessions.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-nura-foreground/50 gap-2">
                  <MessageSquare className="w-8 h-8 opacity-40" />
                  <p className="text-xs font-medium">Belum ada riwayat chat.</p>
                  <p className="text-[10px]">Mulai percakapan baru untuk menyimpan riwayat.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {sessions.map(s => {
                    const isActive = s.id === currentSessionId;
                    return (
                      <div 
                        key={s.id}
                        onClick={() => handleSelectSession(s)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                          isActive 
                            ? 'bg-nura-blue/10 border-nura-blue text-nura-blue font-bold shadow-sm' 
                            : 'bg-white border-nura-foreground/10 hover:border-nura-blue/40 hover:bg-slate-100 text-nura-foreground/80'
                        }`}
                      >
                        <div className="flex items-center gap-2 overflow-hidden">
                          <MessageSquare className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-nura-blue' : 'text-nura-foreground/40'}`} />
                          <div className="truncate">
                            <p className="text-xs truncate">{s.title || 'Chat Baru'}</p>
                            <p className="text-[9px] text-nura-foreground/50">{s.dateStr}</p>
                          </div>
                        </div>
                        <button
                          onClick={(e) => handleDeleteSession(s.id, e)}
                          title="Hapus Chat"
                          className="p-1 hover:bg-red-50 text-nura-foreground/40 hover:text-red-500 rounded-md transition-colors flex-shrink-0"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Chat Messages */
            <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-nura-muted scrollbar-thin">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`p-3 rounded-xl text-xs max-w-[80%] leading-relaxed ${
                    m.sender === 'user' 
                      ? 'bg-nura-blue text-white font-semibold rounded-tr-none' 
                      : 'bg-white border border-nura-foreground/10 text-nura-foreground/90 shadow-sm rounded-tl-none'
                  }`}>
                    {m.text}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="p-3 rounded-xl bg-white border border-nura-foreground/10 flex gap-1 items-center rounded-tl-none">
                    <span className="w-1.5 h-1.5 bg-nura-blue rounded-full animate-bounce"></span>
                    <span className="w-1.5 h-1.5 bg-nura-blue rounded-full animate-bounce [animation-delay:0.2s]"></span>
                    <span className="w-1.5 h-1.5 bg-nura-blue rounded-full animate-bounce [animation-delay:0.4s]"></span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          )}

          {/* Footer (Always visible or when not in history) */}
          {!showHistory && (
            <div className="p-3 border-t border-nura-muted bg-white flex gap-2">
              <input 
                type="text" 
                value={input} 
                onChange={(e) => setInput(e.target.value)} 
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Tanyakan seputar fitur NURA atau stunting..." 
                className="flex-1 h-[40px] px-3 text-xs bg-nura-muted border border-nura-foreground/10 focus:border-nura-blue focus:bg-white focus:outline-none rounded-lg text-nura-foreground font-semibold" 
              />
              <button 
                onClick={handleSend} 
                disabled={loading || !input.trim()}
                className="px-4 bg-nura-blue hover:opacity-90 disabled:opacity-50 text-white font-bold rounded-lg text-xs transition-all"
              >
                Kirim
              </button>
            </div>
          )}
        </div>
      ) : (
        <button 
          onClick={() => setIsOpen(true)} 
          className="w-14 h-14 bg-gradient-to-tr from-nura-blue to-nura-blue/90 rounded-full flex items-center justify-center text-2xl shadow-2xl hover:scale-105 transition-all duration-200"
        >
          💬
        </button>
      )}
    </div>
  );
}

// ============================================
// MOBILE APP REPRESENTATION (Design System §14)
// ============================================
function MobileApp({ user, onLogout, history, historyError, addHistory, onHistoryChange }) {
  const [screen, setScreen] = useState(() => window.INITIAL_TAB === 'screening' ? 'profile' : window.INITIAL_TAB || 'home');
  
  const handleMobileScreenChange = (nextScreen) => {
    const publicScreens = ['onboarding', 'home', 'education', 'faskes'];
    if (!publicScreens.includes(nextScreen) && !user) {
      window.location.assign('/login');
    } else {
      setScreen(nextScreen);
    }
  };

  const navItems = [
    { id: 'home', label: 'Beranda', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'profile', label: 'Skrining', icon: <Camera className="w-5 h-5" /> },
    { id: 'education', label: 'Edukasi', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'faskes', label: 'Faskes', icon: <MapPin className="w-5 h-5" /> },
    { id: 'history', label: 'Riwayat', icon: <Clock className="w-5 h-5" /> }
  ];

  if (user?.role_id === 1) {
    navItems.push({ id: 'admin_import', label: 'Spreadsheet', icon: <Settings className="w-5 h-5" /> });
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col w-full relative pb-16 font-sans text-nura-foreground select-none">
      
      {/* Mobile Top Navbar Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-nura-foreground/10 px-5 py-3.5 flex items-center justify-between shadow-sm shrink-0">
        <span className="text-base font-black text-nura-foreground tracking-tight">NURA</span>
        
        <div className="flex items-center gap-3">

          {user ? (
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-nura-muted-foreground max-w-[80px] truncate">{user.name}</span>
              <button 
                onClick={onLogout}
                className="px-2.5 py-1 bg-rose-50 text-rose-600 border border-rose-100 hover:bg-rose-100 text-[10px] font-bold rounded-lg transition-all"
              >
                Keluar
              </button>
            </div>
          ) : (
            <button 
              onClick={() => handleMobileScreenChange('auth')}
              className="px-3 py-1 bg-nura-blue text-white text-[10px] font-bold rounded-lg hover:opacity-90 transition-all shadow-md shadow-nura-blue/15"
            >
              Masuk
            </button>
          )}
        </div>
      </header>

      {/* Screen Content (Scrollable, flex-grow) */}
      <div className="flex-grow p-5 bg-[#f8fafc]">
        
        {/* AUTH SCREEN */}
        {screen === 'onboarding' && (
          <div className="flex flex-col justify-between h-full animate-fadeIn max-w-md mx-auto">
            <div className="space-y-6 text-center pt-6">
              <div className="flex flex-col items-center space-y-4">
                <div className="w-[84px] h-[84px] bg-gradient-to-tr from-nura-blue to-nura-coral rounded-[24px] flex items-center justify-center text-4xl text-white font-extrabold shadow-lg shadow-nura-blue/15">N</div>
                <h1 className="text-[30px] font-extrabold tracking-tight text-nura-foreground leading-none">NURA</h1>
                <p className="text-[11px] font-bold uppercase tracking-widest text-nura-muted-foreground">Nutrisi & Urgensi Remaja-Anak</p>
              </div>
              
              <p className="text-xs text-nura-muted-foreground leading-relaxed font-semibold">
                Catat pertumbuhan dan riwayat pemeriksaan anak.
              </p>

              <div className="space-y-3.5 text-left border border-nura-foreground/5 p-4 rounded-2xl bg-white shadow-sm">
                <div className="flex gap-3 text-xs leading-relaxed font-semibold">
                  <span className="text-base shrink-0">📸</span>
                  <div>
                    <h4 className="font-bold text-nura-foreground">Skrining balita</h4>
                    <p className="text-[10px] text-nura-muted-foreground font-medium">Catat pengukuran dan isi kuesioner sesuai usia.</p>
                  </div>
                </div>
                <div className="flex gap-3 text-xs leading-relaxed font-semibold">
                  <span className="text-base shrink-0">🏥</span>
                  <div>
                    <h4 className="font-bold text-nura-foreground">Jejaring Rujukan Medis</h4>
                    <p className="text-[10px] text-nura-muted-foreground font-medium">Cari Posyandu dan Puskesmas melalui Google Maps.</p>
                  </div>
                </div>
                <div className="flex gap-3 text-xs leading-relaxed font-semibold">
                  <span className="text-base shrink-0">📖</span>
                  <div>
                    <h4 className="font-bold text-nura-foreground">Rencana Gizi Bidan</h4>
                    <p className="text-[10px] text-nura-muted-foreground font-medium">Panduan MPASI harian dan vitamin dari instansi kesehatan tepercaya.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-6">
              <button 
                onClick={() => setScreen('home')}
                className="w-full h-[56px] bg-nura-blue hover:opacity-90 active:scale-[0.98] text-white font-bold rounded-3xl text-sm transition-all shadow-lg"
              >
                Mulai Sekarang
              </button>
            </div>
          </div>
        )}

        {/* HOME SCREEN */}
        {screen === 'home' && (
          <div className="animate-fadeIn">
            <HomePage 
              history={history ?? []}
              onTabChange={handleMobileScreenChange}
              provinces={window.GIZIKU_PROVINCES}
              isAuthenticated={!!user}
              onAuthClick={(m) => {
                window.location.assign('/login');
              }}
            />
          </div>
        )}

        {user && (screen === 'profile' || screen === 'screening') && <ScreeningPage onSaveHistory={addHistory} />}

        {/* SCREEN: EDUCATION */}
        {screen === 'education' && (
          <div className="animate-fadeIn">
            <EdukasiPage user={user} />
          </div>
        )}

        {user?.role_id === 1 && screen === 'admin_import' && <SpreadsheetPage />}

        {/* SCREEN: FASKES */}
        {screen === 'faskes' && (
          <div className="animate-fadeIn">
            <FaskesPage />
          </div>
        )}

        {/* SCREEN: HISTORY */}
        {screen === 'history' && (
          <div className="animate-fadeIn">
            <RiwayatPage history={history} historyError={historyError} onHistoryChange={onHistoryChange} />
          </div>
        )}

        {/* SCREEN: FOOD AI */}
        {screen === 'food_ai' && (
          <div className="animate-fadeIn">
            <FoodAiPage history={history ?? []} />
          </div>
        )}

        {/* SCREEN: MENTAL SCAN */}
        {user && screen === 'mental_scan' && (
          <div className="animate-fadeIn">
            <ScreeningPage key="kuesioner" mode="kuesioner" onSaveHistory={addHistory} />
          </div>
        )}

      </div>

      {/* Sticky Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-nura-foreground/10 flex justify-around py-2.5 shadow-lg select-none shrink-0">
        {navItems.map(item => {
          const isActive = screen === item.id || (item.id === 'profile' && screen === 'screening');
          
          return (
            <button
              key={item.id}
              onClick={() => handleMobileScreenChange(item.id)}
              className={`flex flex-col items-center gap-1.5 text-[9px] font-black transition-all ${
                isActive ? 'text-nura-blue scale-105' : 'text-nura-muted-foreground hover:text-nura-foreground'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

    </div>
  );
}

// ============================================
// WEB DESKTOP REPRESENTATION (Design System §15)
// ============================================
function DesktopApp({ user, onLogout, history, historyError, addHistory, onHistoryChange }) {
  const [activeTab, setActiveTab] = useState(() => window.INITIAL_TAB === 'faskes' ? 'facilities' : window.INITIAL_TAB || 'home');

  const MENU_ITEMS = [
    { id: 'home', label: 'Beranda', icon: <LayoutDashboard className="w-5 h-5 shrink-0" /> },
    { id: 'screening', label: 'Skrining Balita', icon: <Camera className="w-5 h-5 shrink-0" /> },
    { id: 'mental_scan', label: 'Kuesioner Perilaku Anak', icon: <Brain className="w-5 h-5 shrink-0" /> },
    { id: 'food_ai', label: 'Rekomendasi Makanan AI', icon: <Utensils className="w-5 h-5 shrink-0" /> },
    { id: 'education', label: 'Edukasi & Literasi', icon: <BookOpen className="w-5 h-5 shrink-0" /> },
    { id: 'facilities', label: 'Faskes Terdekat', icon: <MapPin className="w-5 h-5 shrink-0" /> },
    { id: 'history', label: 'Riwayat Pemeriksaan', icon: <Clock className="w-5 h-5 shrink-0" /> }
  ];

  if (user && user.role_id === 1) {
    MENU_ITEMS.push({ id: 'admin_import', label: 'Spreadsheet Data Anak', icon: <Settings className="w-5 h-5 shrink-0" /> });
  }

  const handleTabChange = (tabId) => {
    const publicTabs = ['home', 'education', 'facilities'];
    if (!publicTabs.includes(tabId) && !user) {
      window.location.assign('/login');
    } else {
      setActiveTab(tabId);
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'admin_import':
        return user?.role_id === 1 ? <SpreadsheetPage /> : null;
      case 'home': 
        return <HomePage 
          history={history ?? []}
          onTabChange={handleTabChange} 
          provinces={window.GIZIKU_PROVINCES || {}}
          isAuthenticated={!!user}
          onAuthClick={() => window.location.assign('/login')}
        />;
      case 'screening': 
        return <ScreeningPage onSaveHistory={addHistory} />;
      case 'mental_scan':
        return <ScreeningPage key="kuesioner" mode="kuesioner" onSaveHistory={addHistory} />;
      case 'food_ai':
        return <FoodAiPage history={history ?? []} />;
      case 'education': 
        return <EdukasiPage user={user} />;
      case 'facilities': 
        return <FaskesPage />;
      case 'history': 
        return <RiwayatPage history={history} historyError={historyError} onHistoryChange={onHistoryChange} />;
      default: 
        return <HomePage 
          history={history ?? []}
          onTabChange={handleTabChange} 
          provinces={window.GIZIKU_PROVINCES || {}}
          isAuthenticated={!!user}
          onAuthClick={() => window.location.assign('/login')}
        />;
    }
  };

  return (
    <div className="flex h-screen bg-[#f0f4f8] text-nura-foreground overflow-hidden font-sans">
      {/* Sidebar fixed 260px left (Design System §15.2) */}
      <aside className="w-[260px] bg-white border-r-[1.5px] border-nura-foreground/8 flex flex-col justify-between shrink-0">
        <div className="flex-1 flex flex-col min-h-0">
          {/* Brand Logo */}
          <div className="h-16 flex items-center px-6 border-b border-nura-foreground/5 bg-white">
            <span className="text-lg font-extrabold tracking-wider text-nura-foreground">
              NURA <span className="text-[10px] uppercase tracking-widest font-bold text-nura-blue ml-1.5">Kesehatan Anak</span>
            </span>
          </div>

          {/* Navigation Links (Design System §15.3) */}
          <nav className="flex-1 px-4 py-6 overflow-y-auto space-y-1.5 scrollbar-thin">
            {MENU_ITEMS.map(item => {
              const isActive = activeTab === item.id;
              return (
                <button 
                  key={item.id} 
                  className={`w-full flex items-center gap-3 px-4 py-3.5 text-xs font-bold rounded-xl transition-all ${
                    isActive 
                      ? 'bg-nura-accent text-nura-blue shadow-inner' 
                      : 'text-nura-muted-foreground hover:text-nura-foreground hover:bg-nura-muted'
                  }`}
                  onClick={() => handleTabChange(item.id)}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#f0f4f8]">
        {/* Top Page Header */}
        <header className="h-16 border-b border-nura-foreground/8 flex items-center justify-between px-6 bg-white shrink-0">
          <div className="flex items-center gap-4">
            <span className="text-[10px] font-bold uppercase tracking-widest text-nura-muted-foreground font-semibold">Program Penyelamatan & Pencegahan Stunting Nasional</span>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3 pl-3 border-l border-slate-100">
                <div className="flex flex-col text-right">
                  <span className="text-xs font-black text-nura-foreground leading-none">{user.name}</span>
                  <span className="text-[9px] font-bold text-nura-muted-foreground uppercase tracking-wider mt-0.5">{user.role_name || 'Pengguna'}</span>
                </div>
                <button 
                  onClick={onLogout}
                  className="px-3.5 py-2 text-xs font-bold text-red-500 hover:text-red-600 bg-red-50 hover:bg-red-100/60 rounded-xl transition-all"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <button 
                onClick={() => window.location.assign('/login')}
                className="px-4.5 py-2 text-xs font-bold text-white bg-nura-blue hover:opacity-90 rounded-xl transition-all shadow-md shadow-nura-blue/15"
              >
                Masuk
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Content Container (Design System §7.2) */}
        <main className="flex-1 overflow-y-auto p-8 space-y-6 max-w-6xl mx-auto w-full">
          {renderContent()}
        </main>
      </div>

      {/* App Chatbot Assistant */}
      <ChatbotWidget />
    </div>
  );
}

function App() {
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState(() => window.USER || null);
  const [history, setHistory] = useState(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const refreshHistory = () => setHistoryVersion(value => value + 1);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    let active = true;
    setHistory(null);
    setHistoryError('');
    if (user) {
      trackerRequest().then(records => {
        if (active) setHistory(records);
      }).catch(cause => {
        if (active) setHistoryError(cause.message);
      });
    }
    return () => { active = false; };
  }, [user, historyVersion]);

  const handleSaveHistory = record => {
    setHistory(current => [record, ...(current ?? []).filter(item => item.id !== record.id)]);
    setHistoryError('');
  };

  const handleLogout = () => {
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: {
        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content')
      }
    })
      .then(res => res.json())
      .then(() => {
        setUser(null);
        window.location.reload();
      })
      .catch(() => {
        setUser(null);
        window.location.reload();
      });
  };

  return (
    <>
      {isDesktop
        ? <DesktopApp user={user} onLogout={handleLogout} history={history} historyError={historyError} addHistory={handleSaveHistory} onHistoryChange={refreshHistory} />
        : <MobileApp  user={user} onLogout={handleLogout} history={history} historyError={historyError} addHistory={handleSaveHistory} onHistoryChange={refreshHistory} />}
    </>
  );
}

// Render React mounting root
const rootElement = document.getElementById('root');
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
