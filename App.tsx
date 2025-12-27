
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import LandForm from './components/LandForm';
import CropSelector from './components/CropSelector';
import SoilAnalysis from './components/SoilAnalysis';
import Results from './components/Results';
import ParentalLock from './components/ParentalLock';
import HistoryView from './components/HistoryView';
import AuthModal from './components/AuthModal';
import ProfileMenu from './components/ProfileMenu';
import { LandInfo, LandUnit, SoilData, AnalysisResult, AppSettings, HistoryItem, User, AppLanguage, ThemeMode, AppTheme } from './types';
import { getCropRequirements, analyzeSoilFertility, getAdaptiveTheme } from './services/geminiService';
import { translations } from './i18n';

enum AppStep {
  LAND_ENTRY,
  CROP_SELECT,
  SOIL_REPORT,
  RESULTS
}

const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>(AppStep.LAND_ENTRY);
  const [landInfo, setLandInfo] = useState<LandInfo>({ area: 0, unit: LandUnit.ACRE });
  const [selectedCrop, setSelectedCrop] = useState<string>('');
  const [idealSoil, setIdealSoil] = useState<SoilData>({ nitrogen: 0, phosphorus: 0, potassium: 0, moisture: 0 });
  const [currentSoil, setCurrentSoil] = useState<SoilData>({ nitrogen: 0, phosphorus: 0, potassium: 0, moisture: 0 });
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('agroflow_settings');
    return saved ? JSON.parse(saved) : { 
      isLocked: false, 
      pin: null, 
      language: AppLanguage.ENGLISH, 
      themeMode: ThemeMode.LIGHT 
    };
  });

  const t = useMemo(() => translations[settings.language], [settings.language]);

  useEffect(() => {
    const applyTheme = (theme: Partial<AppTheme>) => {
      const root = document.documentElement;
      if (theme.primary) root.style.setProperty('--primary-color', theme.primary);
      if (theme.secondary) root.style.setProperty('--secondary-color', theme.secondary);
      if (theme.bg) root.style.setProperty('--bg-color', theme.bg);
      if (theme.text) root.style.setProperty('--text-color', theme.text);
    };

    if (settings.themeMode === ThemeMode.DARK) {
      applyTheme({ primary: '#10b981', secondary: '#059669', bg: '#0f172a', text: '#f8fafc' });
      document.body.classList.add('dark');
    } else if (settings.themeMode === ThemeMode.LIGHT) {
      applyTheme({ primary: '#059669', secondary: '#10b981', bg: '#f8fafc', text: '#0f172a' });
      document.body.classList.remove('dark');
    }
  }, [settings.themeMode]);

  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('agroflow_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [showAuth, setShowAuth] = useState(false);
  const [isLockingInProgress, setIsLockingInProgress] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    const saved = localStorage.getItem('agroflow_history');
    return saved ? JSON.parse(saved) : [];
  });
  const [showHistory, setShowHistory] = useState(false);

  const syncToCloud = useCallback(async (data: { history: HistoryItem[], user: User | null }) => {
    if (!user) return;
    setIsSyncing(true);
    await new Promise(resolve => setTimeout(resolve, 1500));
    setIsSyncing(false);
  }, [user]);

  useEffect(() => {
    localStorage.setItem('agroflow_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem('agroflow_history', JSON.stringify(history));
    if (user) syncToCloud({ history, user });
  }, [history, user, syncToCloud]);

  useEffect(() => {
    if (user) {
      localStorage.setItem('agroflow_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('agroflow_user');
    }
  }, [user]);

  const handleCropSelect = async (crop: string) => {
    setSelectedCrop(crop);
    setIsBusy(true);
    try {
      // LAG FIX: Run both requests in parallel to optimize response time
      const [requirements, adaptiveTheme] = await Promise.all([
        getCropRequirements(crop),
        settings.themeMode === ThemeMode.ADAPTIVE ? getAdaptiveTheme(crop) : Promise.resolve(null)
      ]);

      setIdealSoil(requirements);
      
      if (adaptiveTheme) {
        const root = document.documentElement;
        root.style.setProperty('--primary-color', adaptiveTheme.primary);
        root.style.setProperty('--secondary-color', adaptiveTheme.secondary);
        root.style.setProperty('--bg-color', adaptiveTheme.bg);
        root.style.setProperty('--text-color', adaptiveTheme.text);
      }
      
      setStep(AppStep.SOIL_REPORT);
    } catch (err) {
      console.error("Selection Error:", err);
      alert("Error processing crop details. Please check your connection.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleRunAnalysis = async () => {
    setIsBusy(true);
    try {
      const result = await analyzeSoilFertility(landInfo, selectedCrop, currentSoil, idealSoil, settings.language);
      setAnalysisResult(result);
      
      const newRecord: HistoryItem = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        land: { ...landInfo },
        crop: selectedCrop,
        currentSoil: { ...currentSoil },
        idealSoil: { ...idealSoil },
        result: result
      };
      setHistory(prev => [newRecord, ...prev].slice(0, 50));
      setStep(AppStep.RESULTS);
    } catch (err) {
      alert("Analysis failed.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleLoadHistory = (item: HistoryItem) => {
    setLandInfo(item.land);
    setSelectedCrop(item.crop);
    setCurrentSoil(item.currentSoil);
    setIdealSoil(item.idealSoil);
    setAnalysisResult(item.result);
    setStep(AppStep.RESULTS);
  };

  const resetApp = () => {
    setStep(AppStep.LAND_ENTRY);
    setLandInfo({ area: 0, unit: LandUnit.ACRE });
    setSelectedCrop('');
    setAnalysisResult(null);
  };

  return (
    <div 
      className="min-h-screen transition-all duration-500 py-8 px-4 sm:px-6 lg:px-8"
      style={{ backgroundColor: 'var(--bg-color)', color: 'var(--text-color)' }}
    >
      {isSyncing && (
        <div className="fixed top-0 left-0 right-0 z-[100] bg-emerald-600 text-white text-[10px] font-bold py-1 text-center animate-in slide-in-from-top duration-300">
          {t.syncing}
        </div>
      )}

      {isBusy && step === AppStep.CROP_SELECT && (
        <div className="fixed inset-0 z-[100] bg-white/40 backdrop-blur-[2px] flex items-center justify-center">
          <div className="bg-white p-6 rounded-2xl shadow-xl flex flex-col items-center gap-4 border-2 border-black">
            <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="font-bold text-slate-800">Processing {selectedCrop} with AI...</p>
          </div>
        </div>
      )}

      <div className="max-w-3xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
          <div className="flex items-center gap-2">
            <div 
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg cursor-pointer transition-colors"
              style={{ backgroundColor: 'var(--primary-color)' }}
              onClick={resetApp}
            >
              A
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              {t.appTitle.split(' ')[0]} <span style={{ color: 'var(--primary-color)' }}>{t.appTitle.split(' ')[1]}</span>
            </h1>
          </div>
          
          <div className="flex items-center gap-2 relative">
            {user ? (
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="flex items-center gap-2 p-1 pl-3 bg-white border border-black rounded-full shadow-sm hover:border-emerald-500 transition-all pr-1"
                >
                  <div className="flex flex-col items-end pr-1">
                    <span className="text-[10px] font-bold text-slate-400 leading-none">CLD ACTIVE</span>
                    <span className="text-xs font-bold text-slate-700 truncate max-w-[80px]">{user.name.split(' ')[0]}</span>
                  </div>
                  <div className="w-8 h-8 rounded-full overflow-hidden border border-slate-100">
                    <img src={user.avatar} alt="Profile" className="w-full h-full object-cover" />
                  </div>
                </button>
                {showProfileMenu && (
                  <ProfileMenu 
                    user={user} 
                    isSyncing={isSyncing} 
                    onSignOut={() => {setUser(null); setShowProfileMenu(false); resetApp();}} 
                    onClose={() => setShowProfileMenu(false)} 
                  />
                )}
              </div>
            ) : (
              <button 
                onClick={() => setShowAuth(true)}
                className="px-5 py-2.5 bg-slate-900 text-white text-xs font-bold rounded-full hover:bg-slate-800 transition-all shadow-md flex items-center gap-2"
              >
                {t.signIn}
              </button>
            )}

            <button 
              onClick={() => setShowHistory(true)}
              className="p-2.5 rounded-xl bg-white border border-black text-slate-500 hover:text-emerald-600 hover:border-emerald-500 transition-all shadow-sm"
              title={t.history}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </button>
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2.5 rounded-xl transition-all shadow-sm ${showSettings ? 'bg-slate-200 border-2 border-black' : 'bg-white border border-black'}`}
              title={t.settings}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </button>
          </div>
        </div>

        {showAuth && <AuthModal onSuccess={(u) => {setUser(u); setShowAuth(false);}} onClose={() => setShowAuth(false)} />}
        {showHistory && <HistoryView items={history} onClose={() => setShowHistory(false)} onLoad={(item) => { handleLoadHistory(item); setShowHistory(false); }} onDelete={(id) => setHistory(h => h.filter(x => x.id !== id))} />}

        {showSettings ? (
          <div className="bg-white rounded-3xl p-8 border-2 border-black shadow-2xl animate-in slide-in-from-top-4 duration-300">
            <h2 className="text-2xl font-bold mb-6 text-slate-800">{t.settings}</h2>
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.language}</label>
                <select 
                  value={settings.language}
                  onChange={(e) => setSettings({...settings, language: e.target.value as AppLanguage})}
                  className="w-full bg-white border-2 border-black rounded-xl px-4 py-3 outline-none focus:ring-4 focus:ring-emerald-500/20"
                >
                  <option value={AppLanguage.ENGLISH}>English</option>
                  <option value={AppLanguage.HINDI}>हिन्दी (Hindi)</option>
                  <option value={AppLanguage.MALAYALAM}>മലയാളം (Malayalam)</option>
                  <option value={AppLanguage.TAMIL}>தமிழ் (Tamil)</option>
                  <option value={AppLanguage.TELUGU}>తెలుగు (Telugu)</option>
                  <option value={AppLanguage.BENGALI}>বাংলা (Bengali)</option>
                  <option value={AppLanguage.MARATHI}>मराठी (Marathi)</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.theme}</label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: ThemeMode.LIGHT, label: t.light },
                    { id: ThemeMode.DARK, label: t.dark },
                    { id: ThemeMode.ADAPTIVE, label: t.adaptive }
                  ].map(mode => (
                    <button
                      key={mode.id}
                      onClick={() => setSettings({...settings, themeMode: mode.id})}
                      className={`py-3 px-2 rounded-xl border-2 font-bold text-xs transition-all ${settings.themeMode === mode.id ? 'bg-slate-900 text-white border-black' : 'bg-white border-slate-200 hover:border-black'}`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <button 
                onClick={() => setShowSettings(false)}
                className="w-full py-4 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-lg"
              >
                {t.continue}
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-2xl p-6 md:p-10 border-2 border-black transition-all">
            {step === AppStep.LAND_ENTRY && <LandForm data={landInfo} onChange={setLandInfo} onNext={() => setStep(AppStep.CROP_SELECT)} />}
            {step === AppStep.CROP_SELECT && <CropSelector onSelect={handleCropSelect} onBack={() => setStep(AppStep.LAND_ENTRY)} language={settings.language} />}
            {step === AppStep.SOIL_REPORT && <SoilAnalysis crop={selectedCrop} ideal={idealSoil} current={currentSoil} onChange={setCurrentSoil} onAnalyze={handleRunAnalysis} onBack={() => setStep(AppStep.CROP_SELECT)} isLoading={isBusy} />}
            {step === AppStep.RESULTS && analysisResult && <Results result={analysisResult} crop={selectedCrop} onRestart={() => setStep(AppStep.LAND_ENTRY)} onUpdate={() => setStep(AppStep.LAND_ENTRY)} />}
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
