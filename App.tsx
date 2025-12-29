
import React, { useState, useEffect, useMemo } from 'react';
import { Company, Role, Difficulty, Scenario, Feedback, MetricState, AssessmentHistory, FinalProfile, UserProfile, UserSession } from './types';
import { generateScenarioBatch, evaluateChoice, generateFinalProfile } from './geminiService';
import { 
  Building2, UserCircle2, Brain, ChevronRight, CheckCircle2, 
  AlertCircle, TrendingUp, BarChart3, Award, 
  Target, Layers, Zap, Timer, Sparkles, Star, Trophy, ArrowRight, History, LogOut, User, Heart, Search, Microscope, Activity, ArrowLeft, Home
} from 'lucide-react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer, Radar as RadarComponent } from 'recharts';

type ViewType = 'ENTRY' | 'CONFIG' | 'ASSESSMENT' | 'FEEDBACK' | 'LEVEL_SUMMARY' | 'FINAL';

const QUESTIONS_PER_LEVEL = 5;

const INITIAL_METRICS: MetricState = {
  analyticalDepth: 50,
  longTermPlanning: 50,
  riskManagement: 50,
  userCentricity: 50,
  scalability: 50,
  ownership: 50
};

const INITIAL_PROFILE: UserProfile = {
  xp: 0,
  level: 3,
  rankName: 'L3 Associate',
  badges: [],
  totalQuestions: 0,
  companyLoyalty: {
    [Company.GOOGLE]: 0,
    [Company.AMAZON]: 0,
    [Company.META]: 0,
    [Company.APPLE]: 0,
    [Company.NETFLIX]: 0
  }
};

const getRankFromXP = (xp: number) => {
  if (xp >= 10000) return { level: 9, name: 'L9 Fellow' };
  if (xp >= 7500) return { level: 8, name: 'L8 Distinguished' };
  if (xp >= 5000) return { level: 7, name: 'L7 Principal' };
  if (xp >= 3000) return { level: 6, name: 'L6 Staff' };
  if (xp >= 1500) return { level: 5, name: 'L5 Senior' };
  if (xp >= 500) return { level: 4, name: 'L4 Engineer' };
  return { level: 3, name: 'L3 Associate' };
};

const getCompanyTheme = (company: Company | null) => {
  switch (company) {
    case Company.GOOGLE: return { primary: 'text-[#4285F4]', bg: 'bg-[#4285F4]', border: 'border-[#4285F4]/30', shadow: 'shadow-[#4285F4]/20', gradient: 'from-[#4285F4] to-[#34A853]' };
    case Company.AMAZON: return { primary: 'text-[#FF9900]', bg: 'bg-[#FF9900]', border: 'border-[#FF9900]/30', shadow: 'shadow-[#FF9900]/20', gradient: 'from-[#FF9900] to-[#232F3E]' };
    case Company.META: return { primary: 'text-[#0668E1]', bg: 'bg-[#0668E1]', border: 'border-[#0668E1]/30', shadow: 'shadow-[#0668E1]/20', gradient: 'from-[#0668E1] to-[#00F2FE]' };
    case Company.APPLE: return { primary: 'text-[#A2AAAD]', bg: 'bg-[#A2AAAD]', border: 'border-[#A2AAAD]/30', shadow: 'shadow-[#A2AAAD]/20', gradient: 'from-[#A2AAAD] to-[#FFFFFF]' };
    case Company.NETFLIX: return { primary: 'text-[#E50914]', bg: 'bg-[#E50914]', border: 'border-[#E50914]/30', shadow: 'shadow-[#E50914]/20', gradient: 'from-[#E50914] to-[#000000]' };
    default: return { primary: 'text-blue-500', bg: 'bg-blue-500', border: 'border-white/10', shadow: 'shadow-blue-500/20', gradient: 'from-blue-500 to-emerald-500' };
  }
};

const App: React.FC = () => {
  const [view, setView] = useState<ViewType>('ENTRY');
  // Navigation stack to track history for the 'Previous' button
  const [navHistory, setNavHistory] = useState<ViewType[]>([]);
  
  const [session, setSession] = useState<UserSession | null>(null);
  const [userNameInput, setUserNameInput] = useState('');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [currentScenario, setCurrentScenario] = useState<Scenario | null>(null);
  const [lastFeedback, setLastFeedback] = useState<Feedback | null>(null);
  const [metrics, setMetrics] = useState<MetricState>(INITIAL_METRICS);
  const [levelHistory, setLevelHistory] = useState<AssessmentHistory[]>([]);
  const [sessionHistory, setSessionHistory] = useState<AssessmentHistory[]>([]);
  const [profile, setProfile] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('faang_profile_v2');
    return saved ? JSON.parse(saved) : INITIAL_PROFILE;
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finalProfile, setFinalProfile] = useState<FinalProfile | null>(null);

  useEffect(() => {
    const activeSession = sessionStorage.getItem('activeSession');
    if (activeSession) {
      setSession(JSON.parse(activeSession));
      // Start with CONFIG if session exists
      changeView('CONFIG', true);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('faang_profile_v2', JSON.stringify(profile));
  }, [profile]);

  // Wrapper for setView that tracks history
  const changeView = (newView: ViewType, resetHistory: boolean = false) => {
    if (resetHistory) {
      setNavHistory([]);
    } else {
      setNavHistory(prev => [...prev, view]);
    }
    setView(newView);
  };

  const handleBack = () => {
    if (navHistory.length > 0) {
      const prevView = navHistory[navHistory.length - 1];
      setNavHistory(prev => prev.slice(0, -1));
      setView(prevView);
      // Clean up question-specific states if moving back from assessment/feedback
      if (prevView === 'CONFIG') {
        setCurrentScenario(null);
        setLastFeedback(null);
      }
    }
  };

  const handleHome = () => {
    if (view === 'ENTRY') return;
    if (confirm("Return to home screen? All current simulation progress will be lost.")) {
      setSession(null);
      sessionStorage.removeItem('activeSession');
      setSessionHistory([]);
      setLevelHistory([]);
      setQuestionIndex(0);
      setCurrentScenario(null);
      setLastFeedback(null);
      setMetrics(INITIAL_METRICS);
      changeView('ENTRY', true);
    }
  };

  const activeTheme = useMemo(() => getCompanyTheme(selectedCompany), [selectedCompany]);

  const radarData = useMemo(() => [
    { subject: 'Depth', A: metrics.analyticalDepth, fullMark: 100 },
    { subject: 'Strategy', A: metrics.longTermPlanning, fullMark: 100 },
    { subject: 'Risk', A: metrics.riskManagement, fullMark: 100 },
    { subject: 'Users', A: metrics.userCentricity, fullMark: 100 },
    { subject: 'Scale', A: metrics.scalability, fullMark: 100 },
    { subject: 'Ownership', A: metrics.ownership, fullMark: 100 },
  ], [metrics]);

  const handleEnterName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userNameInput.trim()) { setError("Identification required."); return; }
    const newSession = { name: userNameInput.trim() };
    setSession(newSession);
    sessionStorage.setItem('activeSession', JSON.stringify(newSession));
    changeView('CONFIG');
    setError(null);
  };

  const loadNextQuestion = async () => {
    if (!selectedCompany || !selectedRole || !selectedDifficulty) return;
    setLoading(true);
    try {
      const scenario = await generateScenarioBatch(selectedCompany, selectedRole, selectedDifficulty);
      setCurrentScenario(scenario);
      changeView('ASSESSMENT');
    } catch (e) { setError("Simulation timeout."); } finally { setLoading(false); }
  };

  const handleChoice = async (optionId: string) => {
    if (!currentScenario || !selectedCompany || !selectedRole) return;
    setLoading(true);
    const selectedOption = currentScenario.options.find(o => o.id === optionId)!;
    try {
      const feedback = await evaluateChoice(selectedCompany, selectedRole, currentScenario, selectedOption.text);
      setMetrics(prev => {
        const next = { ...prev };
        Object.entries(feedback.metricsChange).forEach(([key, val]) => {
          const k = key as keyof MetricState;
          if (k in next) next[k] = Math.min(100, Math.max(0, prev[k] + (val || 0)));
        });
        return next;
      });

      const newXP = profile.xp + feedback.pointsAwarded;
      const rank = getRankFromXP(newXP);
      
      setProfile(prev => ({
        ...prev,
        xp: newXP,
        level: rank.level,
        rankName: rank.name,
        totalQuestions: prev.totalQuestions + 1,
        companyLoyalty: {
          ...prev.companyLoyalty,
          [selectedCompany]: (prev.companyLoyalty[selectedCompany] || 0) + feedback.pointsAwarded
        }
      }));

      setLevelHistory(prev => [...prev, { scenario: currentScenario, selectedOption, feedback, timestamp: Date.now() }]);
      setSessionHistory(prev => [...prev, { scenario: currentScenario, selectedOption, feedback, timestamp: Date.now() }]);
      setLastFeedback(feedback);
      changeView('FEEDBACK');
    } catch (e) { setError("Choice evaluation failed."); } finally { setLoading(false); }
  };

  const proceedFromFeedback = () => {
    if (questionIndex + 1 < QUESTIONS_PER_LEVEL) {
      setQuestionIndex(prev => prev + 1);
      loadNextQuestion();
    } else {
      changeView('LEVEL_SUMMARY');
    }
  };

  const finalizeAssessment = async () => {
    if (!selectedCompany || !selectedRole) return;
    setLoading(true);
    try {
      const result = await generateFinalProfile(selectedCompany, selectedRole, sessionHistory, metrics);
      setFinalProfile(result);
      changeView('FINAL');
    } catch (e) { setError("Synthesis failed."); } finally { setLoading(false); }
  };

  const LoyaltyProgress: React.FC<{ company: string, xp: number }> = ({ company, xp }) => {
    const theme = getCompanyTheme(company as Company);
    const maxLoyaltyXP = 5000;
    const progress = Math.min(100, (xp / maxLoyaltyXP) * 100);
    return (
      <div className="space-y-2 p-4 bg-white/[0.02] border border-white/5 rounded-2xl">
        <div className="flex justify-between items-end">
          <div className="flex flex-col">
            <span className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">{company}</span>
            <span className={`text-xs font-bold ${theme.primary}`}>{xp >= 4000 ? 'Evangelist' : xp >= 2500 ? 'Advocate' : 'Analyst'}</span>
          </div>
          <span className="text-[10px] font-bold text-zinc-400">{xp} / {maxLoyaltyXP} XP</span>
        </div>
        <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
          <div className={`h-full ${theme.bg} transition-all duration-1000`} style={{ width: `${progress}%` }} />
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 selection:bg-blue-500/30 font-sans pb-20">
      
      {/* Global Navigation Header - Persistent Across All Pages */}
      <div className="sticky top-0 z-50 bg-[#050505]/80 backdrop-blur-md border-b border-white/5 h-16">
        <div className="max-w-6xl mx-auto px-4 h-full flex items-center justify-between">
          <div className="flex items-center space-x-2 md:space-x-4">
            {/* Global Home Button */}
            <button 
              onClick={handleHome}
              className={`p-2 rounded-lg transition-all flex items-center space-x-2 group ${view === 'ENTRY' ? 'opacity-30 cursor-not-allowed' : 'hover:bg-white/10 text-zinc-400 hover:text-white'}`}
              title="Return to Home"
            >
              <Home size={20} />
              <span className="hidden lg:inline text-[9px] font-black uppercase tracking-widest">Home</span>
            </button>
            
            {/* Global Previous/Back Button */}
            <button 
              onClick={handleBack}
              disabled={navHistory.length === 0}
              className={`p-2 rounded-lg transition-all flex items-center space-x-2 group ${navHistory.length === 0 ? 'opacity-0 pointer-events-none' : 'hover:bg-white/10 text-zinc-400 hover:text-white'}`}
              title="Previous Page"
            >
              <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
              <span className="hidden sm:inline text-[9px] font-black uppercase tracking-widest">Previous</span>
            </button>

            <div className="w-[1px] h-6 bg-white/10 hidden sm:block mx-2" />
            
            <div className="flex items-center space-x-3 cursor-pointer group" onClick={() => { if(view !== 'ENTRY') changeView('CONFIG'); }}>
              <div className={`w-8 h-8 ${activeTheme.bg} rounded flex items-center justify-center transition-all duration-500 group-hover:scale-110 shadow-lg`}>
                <span className="text-black font-black text-lg">S</span>
              </div>
              <h1 className="text-sm font-bold tracking-widest uppercase hidden md:block">MindOps</h1>
            </div>
          </div>
          
          {session && (
            <div className="flex items-center space-x-4 md:space-x-8">
              <div className="flex items-center space-x-3">
                <div className="text-right flex flex-col items-end">
                  <span className="text-[8px] text-zinc-500 font-black uppercase tracking-widest leading-tight">{profile.rankName}</span>
                  <span className={`text-[10px] font-bold ${activeTheme.primary} uppercase transition-colors leading-tight`}>{profile.xp} Total XP</span>
                </div>
                <div className={`w-10 h-10 rounded-full bg-gradient-to-tr ${activeTheme.gradient} flex items-center justify-center p-[2px] transition-all duration-500 shadow-lg`}>
                  <div className="w-full h-full rounded-full bg-zinc-900 flex items-center justify-center">
                    <span className="text-xs font-black italic">{profile.level}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8">
        <main>
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 space-y-6">
              <div className="relative">
                <div className="w-20 h-20 border-2 border-white/5 rounded-full" />
                <div className={`absolute top-0 w-20 h-20 border-t-2 ${activeTheme.bg.replace('bg-', 'border-')} rounded-full animate-spin transition-colors`} />
              </div>
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-600 animate-pulse">Running Neural Simulation...</p>
            </div>
          ) : (
            <>
              {view === 'ENTRY' && (
                <div className="min-h-[70vh] flex items-center justify-center animate-in fade-in slide-in-from-bottom-8">
                  <div className="glass rounded-[2.5rem] p-10 w-full max-w-md space-y-8 shadow-2xl">
                    <header className="text-center space-y-4">
                      <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center shadow-xl mx-auto rotate-3 hover:rotate-0 transition-all">
                        <Brain className="text-black" size={32} />
                      </div>
                      <h1 className="text-3xl font-black uppercase tracking-tight italic">MindOps</h1>
                    </header>
                    <form onSubmit={handleEnterName} className="space-y-6">
                      <input 
                        type="text" value={userNameInput} onChange={(e) => setUserNameInput(e.target.value)}
                        className="w-full bg-zinc-900/50 border border-zinc-800 rounded-2xl py-4 px-6 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all font-medium"
                        placeholder="Candidate Name"
                      />
                      <button type="submit" className="w-full py-5 bg-white text-black font-black uppercase tracking-[0.3em] text-xs rounded-2xl shadow-xl hover:bg-zinc-200 transition-all flex items-center justify-center space-x-3">
                        <span>Initiate Protocol</span>
                        <ArrowRight size={18} />
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {view === 'CONFIG' && (
                <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4">
                  <header className="space-y-2">
                    <h2 className="text-4xl font-black uppercase italic tracking-tighter">Welcome {session?.name}</h2>
                    <p className="text-sm text-zinc-500 font-medium">test your decision making</p>
                  </header>
                  <section className="space-y-10">
                    <div className="space-y-4">
                      <h3 className="text-[10px] font-black uppercase tracking-widest text-zinc-600 flex items-center space-x-2"><Building2 size={12}/><span>Environment</span></h3>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        {Object.values(Company).map(c => (
                          <button 
                            key={c} onClick={() => setSelectedCompany(c)}
                            className={`py-4 border text-[10px] font-black uppercase transition-all rounded-xl ${selectedCompany === c ? `${getCompanyTheme(c).bg} text-black border-transparent shadow-lg` : 'bg-white/[0.02] border-white/10 hover:border-white/30 text-zinc-500'}`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>
                    {selectedCompany && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-left-4">
                        <h3 className="text-[10px] font-black uppercase tracking-widest text-zinc-600 flex items-center space-x-2"><UserCircle2 size={12}/><span>Operational Track</span></h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {Object.values(Role).map(r => (
                            <button key={r} onClick={() => setSelectedRole(r)} className={`p-6 border text-xs font-black uppercase text-left flex justify-between items-center transition-all rounded-2xl ${selectedRole === r ? 'bg-white text-black' : 'bg-white/[0.02] border-white/10 text-zinc-500'}`}>
                              <span>{r}</span>
                              {selectedRole === r ? <CheckCircle2 size={18} /> : <ChevronRight size={16} className="opacity-20" />}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {selectedRole && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-left-4">
                        <h3 className="text-[10px] font-black uppercase tracking-widest text-zinc-600 flex items-center space-x-2"><Layers size={12}/><span>Difficulty</span></h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          {Object.values(Difficulty).map(d => (
                            <button key={d} onClick={() => setSelectedDifficulty(d)} className={`p-6 border text-left flex flex-col space-y-2 rounded-2xl ${selectedDifficulty === d ? 'bg-white text-black' : 'bg-white/[0.02] border-white/10 text-zinc-500'}`}>
                              <span className="text-[10px] font-black uppercase">{d}</span>
                              <p className="text-[10px] opacity-70">Strategic ambiguity: {d === 'HARD' ? 'HIGH' : d === 'MEDIUM' ? 'MODERATE' : 'LOW'}</p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>
                  {selectedDifficulty && (
                    <button onClick={() => { setQuestionIndex(0); loadNextQuestion(); }} className={`w-full py-8 ${activeTheme.bg} text-black font-black uppercase tracking-[0.4em] text-xs rounded-2xl shadow-xl active:scale-[0.98] transition-all`}>
                      DEPLOY SIMULATION
                    </button>
                  )}
                </div>
              )}

              {view === 'ASSESSMENT' && currentScenario && (
                <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4">
                  <header className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-600">Active Scenario {questionIndex + 1} // 5</span>
                    <div className="flex items-center space-x-2">
                       <Timer size={12} className={activeTheme.primary} />
                       <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-400">Time-Critical Decision</span>
                    </div>
                  </header>
                  <div className="space-y-6">
                    <h2 className="text-4xl font-black italic tracking-tighter leading-none">{currentScenario.title}</h2>
                    <div className="p-10 bg-white/[0.02] border border-white/5 rounded-[2.5rem] text-xl font-light leading-relaxed text-zinc-300 relative italic">
                       {currentScenario.context}
                    </div>
                  </div>
                  <div className="grid gap-3">
                    {currentScenario.options.map((opt) => (
                      <button 
                        key={opt.id} onClick={() => handleChoice(opt.id)}
                        className={`p-6 text-left border border-white/5 bg-white/[0.01] hover:bg-white hover:text-black hover:scale-[1.01] transition-all rounded-2xl`}
                      >
                        <span className="text-lg font-bold">{opt.text}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {view === 'FEEDBACK' && lastFeedback && (
                <div className="space-y-10 animate-in fade-in duration-500">
                  <header className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className={`w-3 h-3 rounded-full ${lastFeedback.evaluation === 'STRONG' ? 'bg-emerald-500 shadow-[0_0_10px_#10b981]' : 'bg-rose-500 shadow-[0_0_10px_#f43f5e]'}`} />
                      <h2 className="text-3xl font-black italic tracking-tighter uppercase">Protocol Critique</h2>
                    </div>
                    <div className={`px-4 py-2 ${activeTheme.bg} text-black text-[10px] font-black rounded-full shadow-lg`}>
                      +{lastFeedback.pointsAwarded} XP AWARDED
                    </div>
                  </header>

                  <div className="grid md:grid-cols-[1fr_350px] gap-8">
                    <div className="space-y-8">
                       <div className="p-10 bg-white/[0.02] border border-white/5 rounded-[2.5rem] relative group">
                          <p className="text-2xl font-light leading-snug text-zinc-200 italic">"{lastFeedback.explanation}"</p>
                          <div className="absolute -top-3 -left-3 p-3 bg-zinc-900 border border-white/10 rounded-xl">
                            <Brain size={20} className={activeTheme.primary} />
                          </div>
                       </div>

                       <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                         <div className="p-8 bg-zinc-900/50 border border-white/5 rounded-[2rem] space-y-4">
                            <h4 className="text-[10px] font-black uppercase tracking-widest text-zinc-500 flex items-center space-x-2">
                              <Search size={12} /><span>Neural Reasoning Evaluation</span>
                            </h4>
                            <p className="text-sm text-zinc-300 font-medium leading-relaxed">{lastFeedback.thoughtProcessEvaluation}</p>
                         </div>
                         <div className="p-8 bg-zinc-900/50 border border-white/5 rounded-[2rem] space-y-4">
                            <h4 className="text-[10px] font-black uppercase tracking-widest text-zinc-500 flex items-center space-x-2">
                              <Microscope size={12} /><span>Feasibility Synthesis</span>
                            </h4>
                            <p className="text-sm text-zinc-300 font-medium leading-relaxed">{lastFeedback.feasibilityAnalysis}</p>
                         </div>
                       </div>
                    </div>

                    <div className="space-y-6">
                       <div className="p-8 bg-white/[0.01] border border-white/10 rounded-[2rem] space-y-6">
                          <div className="space-y-2">
                            <h4 className={`text-[10px] font-black uppercase tracking-widest ${activeTheme.primary}`}>The Optimality Gap</h4>
                            <p className="text-xs text-zinc-400 italic leading-relaxed">{lastFeedback.optimalityGap}</p>
                          </div>
                          <div className="space-y-2 border-t border-white/5 pt-4">
                            <h4 className={`text-[10px] font-black uppercase tracking-widest text-emerald-500`}>FAANG Pattern Alignment</h4>
                            <p className="text-xs text-zinc-400 italic leading-relaxed">{lastFeedback.idealApproach}</p>
                          </div>
                       </div>
                       
                       <div className="p-6 bg-white/[0.02] border border-white/5 rounded-2xl space-y-4">
                          <h4 className="text-[10px] font-black uppercase tracking-widest text-zinc-600 flex items-center space-x-2">
                            <Activity size={12} /><span>Impact Ripples</span>
                          </h4>
                          <div className="space-y-2">
                            {Object.entries(lastFeedback.metricsChange).map(([metric, value]) => (
                              <div key={metric} className="flex justify-between items-center">
                                <span className="text-[9px] font-bold uppercase text-zinc-500">{metric.replace(/([A-Z])/g, ' $1')}</span>
                                <span className={`text-[9px] font-black ${Number(value) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                                  {Number(value) >= 0 ? '+' : ''}{value}
                                </span>
                              </div>
                            ))}
                          </div>
                       </div>
                    </div>
                  </div>

                  <button onClick={proceedFromFeedback} className="w-full py-8 bg-white text-black font-black uppercase tracking-[0.4em] text-xs rounded-3xl shadow-2xl hover:bg-zinc-200 transition-all flex items-center justify-center space-x-3">
                    <span>Continue Sequence</span>
                    <ArrowRight size={18} />
                  </button>
                </div>
              )}

              {view === 'LEVEL_SUMMARY' && (
                <div className="space-y-12 animate-in zoom-in-95 duration-700 text-center max-w-4xl mx-auto">
                  <header className="space-y-4">
                     <div className={`inline-block p-6 ${activeTheme.bg} text-black rounded-full shadow-2xl ${activeTheme.shadow}`}>
                        <Award size={64} />
                     </div>
                     <h2 className="text-5xl font-black tracking-tighter italic uppercase">{selectedCompany} CYCLE COMPLETE</h2>
                  </header>
                  <div className="grid md:grid-cols-2 gap-8">
                     <div className="p-10 bg-white/[0.02] border border-white/5 rounded-[3rem]">
                        <h4 className="text-[10px] font-black uppercase text-zinc-600 tracking-widest mb-10">Neural Competency Graph</h4>
                        <div className="h-64">
                           <ResponsiveContainer width="100%" height="100%">
                              <RadarChart data={radarData}>
                                 <PolarGrid stroke="#333" />
                                 <PolarAngleAxis dataKey="subject" tick={{ fill: '#666', fontSize: 10, fontWeight: '900' }} />
                                 <RadarComponent dataKey="A" stroke={activeTheme.bg.replace('bg-', '')} fill={activeTheme.bg.replace('bg-', '')} fillOpacity={0.2} />
                              </RadarChart>
                           </ResponsiveContainer>
                        </div>
                     </div>
                     <div className="space-y-6">
                        <div className="p-10 bg-white/[0.02] border border-white/5 rounded-[3rem] space-y-8 flex flex-col justify-center">
                           <div className="space-y-2">
                              <p className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">Brand Affinity Growth</p>
                              <p className={`text-5xl font-black italic ${activeTheme.primary}`}>+{levelHistory.reduce((s, h) => s + h.feedback.pointsAwarded, 0)} XP</p>
                           </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                           <button onClick={() => changeView('CONFIG')} className="py-6 bg-white text-black font-black uppercase tracking-[0.2em] text-[10px] rounded-2xl">New Environment</button>
                           <button onClick={finalizeAssessment} className={`py-6 ${activeTheme.bg} text-black font-black uppercase tracking-[0.2em] text-[10px] rounded-2xl shadow-xl ${activeTheme.shadow}`}>Synthesize Profile</button>
                        </div>
                     </div>
                  </div>
                </div>
              )}

              {view === 'FINAL' && finalProfile && (
                <div className="space-y-12 animate-in fade-in duration-1000">
                  <header className="text-center space-y-2">
                     <h2 className="text-6xl md:text-8xl font-black tracking-tighter uppercase italic leading-[0.8]">{finalProfile.title}</h2>
                     <p className="text-zinc-600 font-black tracking-[0.5em] uppercase text-xs">Final Career Synthesis</p>
                  </header>
                  <div className="grid md:grid-cols-3 gap-10">
                     <div className="md:col-span-2 space-y-8">
                        <div className="p-12 bg-white/[0.02] border border-white/5 rounded-[3rem]">
                           <h4 className="text-[10px] font-black uppercase tracking-[0.5em] text-zinc-600 mb-8">Executive Diagnosis</h4>
                           <p className="text-3xl font-light italic text-zinc-200 mb-12 leading-snug">"{finalProfile.summary}"</p>
                        </div>
                        <div className="p-10 bg-white/[0.02] border border-white/5 rounded-[3rem] space-y-8">
                           <h4 className="text-[10px] font-black uppercase tracking-[0.5em] text-zinc-600 flex items-center space-x-2"><Heart size={14} className="text-rose-500" /><span>Loyalty Ecosystem</span></h4>
                           <div className="grid gap-4">
                              {Object.entries(profile.companyLoyalty).map(([name, xp]) => (
                                <LoyaltyProgress key={name} company={name} xp={xp as number} />
                              ))}
                           </div>
                        </div>
                     </div>
                     <div className="space-y-8">
                        <div className="p-8 bg-zinc-900 border border-white/5 rounded-[3rem] space-y-4">
                           <h4 className="text-[10px] font-black uppercase tracking-widest text-blue-500">Archetype Correlation</h4>
                           <p className="text-xl font-black italic">{finalProfile.archetypeMatch}</p>
                        </div>
                        <div className="p-8 bg-white/[0.02] border border-white/5 rounded-[3rem] space-y-6">
                           <h4 className="text-[10px] font-black uppercase tracking-widest text-zinc-600 border-b border-white/5 pb-2">Competency Fingerprint</h4>
                           <div className="h-48">
                              <ResponsiveContainer width="100%" height="100%">
                                 <RadarChart data={radarData}>
                                    <PolarGrid stroke="#333" />
                                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#444', fontSize: 8, fontWeight: '900' }} />
                                    <RadarComponent dataKey="A" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.4} />
                                 </RadarChart>
                              </ResponsiveContainer>
                           </div>
                        </div>
                     </div>
                  </div>
                  <div className="text-center pt-12 border-t border-white/5">
                     <button onClick={handleHome} className="px-16 py-6 bg-white text-black font-black uppercase tracking-[0.4em] text-xs rounded-2xl shadow-2xl hover:bg-zinc-200 transition-all">Restart Career Thread</button>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};

export default App;
