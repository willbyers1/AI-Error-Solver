import { useState, useEffect, FormEvent } from "react";
import { 
  Key, 
  Eye, 
  EyeOff, 
  Trash2, 
  Terminal, 
  AlertCircle, 
  CheckCircle2, 
  Sparkles, 
  Code, 
  Copy, 
  Check, 
  History, 
  Layers, 
  Languages, 
  ArrowRight,
  Lightbulb,
  X,
  RefreshCw,
  Info
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { AnalysisResponse, HistoryItem, SolutionStep } from "./types";

export default function App() {
  // --- STATE ---
  const [apiKey, setApiKey] = useState<string>("");
  const [showKey, setShowKey] = useState<boolean>(false);
  const [keyError, setKeyError] = useState<string>("");
  const [isKeySaved, setIsKeySaved] = useState<boolean>(false);

  const [errorMessage, setErrorMessage] = useState<string>("");
  const [techStack, setTechStack] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<number>(0);
  const [error, setError] = useState<string>("");
  const [result, setResult] = useState<AnalysisResponse | null>(null);

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  
  // Status check for copied text states
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedRawResult, setCopiedRawResult] = useState<boolean>(false);

  // Quick preset tech stacks
  const presets = [
    { name: "React / TypeScript", val: "React, TypeScript, Vite" },
    { name: "Python / Django", val: "Python, Django, PostgreSQL" },
    { name: "Docker", val: "Docker, docker-compose, Linux" },
    { name: "Node.js / Express", val: "Node.js, Express, Javascript" },
    { name: "PostgreSQL", val: "PostgreSQL, SQL Database" },
    { name: "Next.js", val: "Next.js, React, Tailwind CSS" },
    { name: "Python / FastAPI", val: "Python, FastAPI, Uvicorn" },
    { name: "Flutter / Dart", val: "Flutter, Dart, Mobile" }
  ];

  // Animated loader steps for user delight
  const loaderSteps = [
    "Verifying API Key...",
    "Parsing error message...",
    "Analyzing software context and tech stack...",
    "Detecting root cause with Gemini 3.5 Flash...",
    "Formulating simplified explanation...",
    "Designing solution steps and code snippets...",
    "Compiling final checks and tips..."
  ];

  // --- LIFE CYCLE (Load from LocalStorage) ---
  useEffect(() => {
    // Load API Key
    const savedKey = localStorage.getItem("byok_gemini_api_key") || "";
    if (savedKey) {
      setApiKey(savedKey);
      setIsKeySaved(true);
      validateKeyFormat(savedKey);
    }

    // Load History
    const savedHistory = localStorage.getItem("error_solver_history");
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Error loading history:", e);
      }
    }
  }, []);

  // Cycle loading steps when analyzing
  useEffect(() => {
    let interval: any;
    if (loading) {
      setLoadingStep(0);
      interval = setInterval(() => {
        setLoadingStep((prev) => (prev < loaderSteps.length - 1 ? prev + 1 : prev));
      }, 1500);
    } else {
      setLoadingStep(0);
    }
    return () => clearInterval(interval);
  }, [loading]);

  // --- HELPERS ---
  const validateKeyFormat = (key: string): boolean => {
    if (!key) {
      setKeyError("API key cannot be empty.");
      return false;
    }
    // Gemini key pattern is typically 39 chars, alphanumeric, starting with AIzaSy
    if (!key.startsWith("AIzaSy")) {
      setKeyError("Gemini API keys typically start with 'AIzaSy'.");
      return false;
    }
    if (key.length < 20) {
      setKeyError("API key seems too short.");
      return false;
    }
    setKeyError("");
    return true;
  };

  const handleSaveKey = () => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setKeyError("Please enter an API key.");
      return;
    }
    validateKeyFormat(trimmed);
    localStorage.setItem("byok_gemini_api_key", trimmed);
    setIsKeySaved(true);
  };

  const handleClearKey = () => {
    localStorage.removeItem("byok_gemini_api_key");
    setApiKey("");
    setIsKeySaved(false);
    setKeyError("");
  };

  const handleCopyCode = (code: string, index: number) => {
    navigator.clipboard.writeText(code);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleCopyFullResult = () => {
    if (!result) return;
    const formattedText = `
=== ERROR ANALYSIS ===
Summary: ${result.error_summary}
Explanation: ${result.simple_explanation}
Root Cause: ${result.root_cause}

=== SOLUTION STEPS ===
${result.solutions?.map(s => `${s.step}. ${s.title}\n${s.description}\n${s.code_snippet ? `Code:\n${s.code_snippet}\n` : ""}`).join("\n")}

Tip: ${result.pro_tips}
    `.trim();

    navigator.clipboard.writeText(formattedText);
    setCopiedRawResult(true);
    setTimeout(() => setCopiedRawResult(false), 2000);
  };

  const handleSelectPreset = (val: string) => {
    setTechStack(val);
  };

  // --- API CALL (TRANSLATE & SOLVE) ---
  const handleSolve = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setResult(null);

    // 1. Check API Key
    const savedKey = localStorage.getItem("byok_gemini_api_key") || apiKey.trim();
    if (!savedKey) {
      setError("Please enter and save a valid Gemini API Key in the header above before starting.");
      return;
    }

    if (!errorMessage.trim()) {
      setError("Please paste the error message or logs you wish to analyze.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/solve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": savedKey
        },
        body: JSON.stringify({
          errorMessage: errorMessage,
          techStack: techStack
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "A server error occurred while analyzing the error.");
      }

      if (data.is_valid_error === false) {
        // If it's analyzed as invalid error input
        setError(data.validation_error_message || "The entered text does not appear to be a valid software error or log. Please enter a valid error output.");
        setLoading(false);
        return;
      }

      setResult(data);

      // Save to history
      const newHistoryItem: HistoryItem = {
        id: Date.now().toString(),
        timestamp: new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
        errorMessage: errorMessage,
        techStack: techStack,
        analysis: data
      };

      const updatedHistory = [newHistoryItem, ...history.slice(0, 14)]; // Limit to 15 items
      setHistory(updatedHistory);
      localStorage.setItem("error_solver_history", JSON.stringify(updatedHistory));

    } catch (err: any) {
      console.error(err);
      setError(err.message || "A connection error occurred. Please check your API key and internet connection.");
    } finally {
      setLoading(false);
    }
  };

  const loadFromHistory = (item: HistoryItem) => {
    setErrorMessage(item.errorMessage);
    setTechStack(item.techStack);
    setResult(item.analysis);
    setError("");
    window.scrollTo({ top: 300, behavior: "smooth" });
  };

  const clearHistory = () => {
    if (window.confirm("Are you sure you want to clear all history records?")) {
      setHistory([]);
      localStorage.removeItem("error_solver_history");
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] text-slate-200 flex flex-col antialiased font-sans">
      {/* Header & API Management */}
      <header className="flex flex-col md:flex-row items-center justify-between px-6 py-4 bg-slate-900 border-b border-slate-800 sticky top-0 z-40 gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="w-10 h-10 bg-emerald-600 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-900/20 text-white shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight">AI Error Solver</h1>
            <p className="text-xs text-slate-400 uppercase tracking-widest">Gemini 3.5 Flash Engine</p>
          </div>
        </div>

        {/* API Key management & History controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto shrink-0">
          {/* Key Pill */}
          <div className="flex items-center gap-2 bg-slate-800/50 p-1.5 pl-4 rounded-full border border-slate-700 w-full sm:w-80 md:w-96 relative">
            <div className="flex items-center gap-2 flex-grow min-w-0">
              <Key size={14} className="text-slate-500 shrink-0" />
              <input
                type={showKey ? "text" : "password"}
                value={isKeySaved ? "****************************" : apiKey}
                onChange={(e) => {
                  if (!isKeySaved) {
                    setApiKey(e.target.value);
                    validateKeyFormat(e.target.value);
                  }
                }}
                disabled={isKeySaved}
                placeholder="Gemini API Key (AIzaSy...)"
                className="bg-transparent border-none text-xs md:text-sm text-slate-300 focus:outline-none w-full font-mono placeholder-slate-500 focus:ring-0 outline-none p-0"
              />
              {!isKeySaved && apiKey && (
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="text-slate-500 hover:text-slate-300 px-1 shrink-0"
                >
                  {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              )}
            </div>
            {isKeySaved ? (
              <button
                onClick={handleClearKey}
                className="px-3 py-1.5 text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 rounded-full transition-colors shrink-0"
              >
                Clear
              </button>
            ) : (
              <button
                onClick={handleSaveKey}
                className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-full transition-colors shrink-0"
              >
                Save
              </button>
            )}
          </div>

          {/* History Button */}
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={`flex items-center justify-center gap-2 px-4 py-2 rounded-full text-xs font-semibold border transition-all shrink-0 ${
              showHistory 
                ? "bg-slate-800 border-slate-600 text-slate-200" 
                : "bg-slate-900/50 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
            }`}
          >
            <History size={14} />
            <span>History ({history.length})</span>
          </button>
        </div>
      </header>

      {/* Sub-Header warning if key is invalid/missing */}
      {keyError && !isKeySaved && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 py-2 px-6 text-center text-xs text-amber-400 flex items-center justify-center gap-2">
          <AlertCircle size={14} />
          <span>{keyError}</span>
        </div>
      )}

      {/* Main Layout Grid */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col lg:flex-row gap-6 overflow-hidden">
        
        {/* Sidebar: Left / Collapsible History */}
        <AnimatePresence>
          {showHistory && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: "320px", opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="hidden lg:flex flex-col bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shrink-0 max-h-[calc(100vh-140px)]"
            >
              <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/40">
                <span className="font-semibold text-slate-200 flex items-center gap-2 text-sm">
                  <History size={14} className="text-rose-400" />
                  Error History
                </span>
                {history.length > 0 && (
                  <button 
                    onClick={clearHistory}
                    className="text-xs text-slate-500 hover:text-rose-400 transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="p-2 overflow-y-auto divide-y divide-slate-800/60 flex-1">
                {history.length === 0 ? (
                  <div className="py-8 px-4 text-center text-slate-500 text-xs">
                    No analyzed error records found yet.
                  </div>
                ) : (
                  history.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => loadFromHistory(item)}
                      className="w-full text-left p-3 hover:bg-slate-800/40 rounded-lg transition-all flex flex-col gap-2 group"
                    >
                      <div className="flex justify-between items-center text-[10px] text-slate-500">
                        <span className="bg-slate-950 px-2 py-0.5 rounded text-slate-400 uppercase font-mono max-w-[120px] truncate">
                          {item.techStack || "Not specified"}
                        </span>
                        <span>{item.timestamp}</span>
                      </div>
                      <p className="text-xs font-mono text-slate-300 line-clamp-2 bg-slate-950/60 p-2 rounded border border-slate-800/50 group-hover:border-slate-700/60">
                        {item.errorMessage}
                      </p>
                      <span className="text-[11px] text-rose-400 font-medium flex items-center gap-1 group-hover:text-rose-300">
                        View Solution <ArrowRight size={10} className="group-hover:translate-x-1 transition-transform" />
                      </span>
                    </button>
                  ))
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Dynamic Panel for Mobile History */}
        {showHistory && (
          <div className="lg:hidden fixed inset-0 bg-slate-950/80 z-50 backdrop-blur-sm flex justify-end">
            <motion.div 
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              className="w-full max-w-sm bg-slate-900 h-full p-4 flex flex-col border-l border-slate-800"
            >
              <div className="flex justify-between items-center pb-4 border-b border-slate-800">
                <h3 className="font-semibold text-white flex items-center gap-2 text-sm">
                  <History size={16} className="text-rose-400" />
                  Error History
                </h3>
                <button onClick={() => setShowHistory(false)} className="text-slate-400 hover:text-white">
                  <X size={20} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-4 space-y-3">
                {history.length === 0 ? (
                  <p className="text-slate-500 text-xs text-center py-10">No saved analyses found.</p>
                ) : (
                  history.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        loadFromHistory(item);
                        setShowHistory(false);
                      }}
                      className="p-3 bg-slate-950 rounded-xl border border-slate-800 hover:border-slate-700 cursor-pointer"
                    >
                      <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                        <span className="font-mono bg-slate-900 px-1.5 py-0.5 rounded truncate max-w-[150px]">{item.techStack || "General"}</span>
                        <span>{item.timestamp}</span>
                      </div>
                      <p className="text-xs font-mono text-slate-300 line-clamp-2 bg-slate-900/60 p-2 rounded">{item.errorMessage}</p>
                    </div>
                  ))
                )}
              </div>
              {history.length > 0 && (
                <button 
                  onClick={() => {
                    clearHistory();
                    setShowHistory(false);
                  }}
                  className="w-full bg-rose-500/10 text-rose-400 py-2.5 rounded-xl border border-rose-500/20 hover:bg-rose-500/20 text-xs font-medium transition-all"
                >
                  Clear History
                </button>
              )}
            </motion.div>
          </div>
        )}

        {/* Left Side: Input Section (1/3 width) */}
        <section className="w-full lg:w-1/3 flex flex-col gap-4">
          <form onSubmit={handleSolve} className="flex flex-col gap-4 h-full">
            
            {/* Raw Error text input block */}
            <div className="flex-1 flex flex-col gap-2 min-h-[250px]">
              <label className="text-sm font-semibold text-slate-400">Error Output & Stack Trace</label>
              <div className="relative flex-1 flex flex-col">
                <textarea
                  value={errorMessage}
                  onChange={(e) => setErrorMessage(e.target.value)}
                  placeholder="Paste compiler errors, terminal output, or database connection logs here..."
                  required
                  className="w-full flex-grow bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs font-mono text-rose-400 resize-none focus:ring-1 focus:ring-emerald-500 focus:outline-none focus:border-emerald-500 transition-all leading-relaxed"
                />
                {errorMessage && (
                  <button
                    type="button"
                    onClick={() => setErrorMessage("")}
                    className="absolute right-3 top-3 text-slate-500 hover:text-slate-300 bg-slate-950/80 rounded p-1"
                    title="Clear"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>

            {/* Tech Stack Input block */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-slate-400">Technology & Context (Optional)</label>
              <input
                type="text"
                value={techStack}
                onChange={(e) => setTechStack(e.target.value)}
                placeholder="e.g., Next.js, Docker, PostgreSQL"
                className="bg-slate-900 border border-slate-800 rounded-lg px-4 py-2.5 text-sm text-slate-300 focus:ring-1 focus:ring-emerald-500 focus:outline-none transition-all w-full"
              />

              {/* Presets Grid */}
              <div className="mt-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block mb-1.5">Quick Presets:</span>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => handleSelectPreset(preset.val)}
                      className={`text-[10px] px-2.5 py-1 rounded border transition-all ${
                        techStack === preset.val
                          ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300 font-medium"
                          : "bg-slate-900/50 border-slate-800/80 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Error alerts inside form */}
            {error && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs flex items-start gap-2.5 animate-shake">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Error</p>
                  <p className="mt-0.5 text-slate-300 leading-normal">{error}</p>
                </div>
              </div>
            )}

            {/* Submit Action Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold rounded-xl shadow-lg shadow-emerald-950/20 flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer disabled:cursor-not-allowed text-sm"
            >
              {loading ? (
                <>
                  <RefreshCw size={16} className="animate-spin text-emerald-300" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-white" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M11.3 1.047a1 1 0 01.897.95L12.5 7h5a1 1 0 01.745 1.666l-9.5 10.5a1 1 0 01-1.595-1.302L8.5 12H3.5a1 1 0 01-.745-1.666l9.5-10.5a1 1 0 01.045-.087z" clipRule="evenodd" />
                  </svg>
                  Analyze & Solve
                </>
              )}
            </button>
          </form>
        </section>

        {/* Right Side: Analysis Display (2/3 width) */}
        <section className="w-full lg:w-2/3 flex flex-col gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col h-full shadow-2xl">
            
            {/* Output Header Navigation */}
            <div className="px-6 py-3 bg-slate-800/50 border-b border-slate-800 flex justify-between items-center shrink-0">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <Sparkles size={12} className="text-emerald-500" />
                Analysis Result
              </span>
              <div className="flex gap-2 items-center">
                {result && (
                  <button
                    onClick={handleCopyFullResult}
                    className="flex items-center gap-1.5 text-[10px] bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white px-2.5 py-1 rounded border border-slate-800 hover:border-slate-700 transition-all font-mono font-medium"
                  >
                    {copiedRawResult ? (
                      <>
                        <Check size={11} className="text-emerald-400" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={11} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
                <div className="flex gap-1.5 pl-2">
                  <div className={`w-2 h-2 rounded-full transition-colors ${loading ? "bg-amber-500 animate-pulse" : result ? "bg-emerald-500" : "bg-slate-700"}`}></div>
                  <div className={`w-2 h-2 rounded-full transition-colors ${loading ? "bg-amber-500/60 animate-pulse" : result ? "bg-emerald-500/40" : "bg-slate-700"}`}></div>
                  <div className={`w-2 h-2 rounded-full transition-colors ${loading ? "bg-amber-500/30 animate-pulse" : result ? "bg-emerald-500/20" : "bg-slate-700"}`}></div>
                </div>
              </div>
            </div>

            {/* Analysis Content / Scrollable Area */}
            <div className="p-6 space-y-5 overflow-y-auto flex-1 max-h-[calc(100vh-230px)]">
              
              {/* Spinner Skeleton loader */}
              {loading && (
                <div className="py-12 flex flex-col items-center justify-center space-y-4">
                  <div className="relative p-4 bg-slate-950 border border-slate-800 rounded-full text-emerald-500">
                    <Sparkles size={28} className="animate-spin text-emerald-400" />
                  </div>
                  <div className="space-y-1 text-center">
                    <p className="text-sm font-semibold text-white">AI is Analyzing Your Error...</p>
                    <p className="text-xs text-slate-400 font-mono">{loaderSteps[loadingStep]}</p>
                  </div>
                  <div className="w-full max-w-xs bg-slate-950 h-1 rounded-full overflow-hidden mt-1 border border-slate-800">
                    <motion.div 
                      className="bg-emerald-500 h-full"
                      initial={{ width: "0%" }}
                      animate={{ width: `${((loadingStep + 1) / loaderSteps.length) * 100}%` }}
                      transition={{ duration: 0.8 }}
                    />
                  </div>
                </div>
              )}

              {/* No Result State */}
              {!result && !loading && (
                <div className="py-24 text-center text-slate-500 flex flex-col items-center justify-center space-y-3">
                  <div className="p-3 bg-slate-950 rounded-full border border-slate-800 text-slate-400">
                    <Terminal size={32} />
                  </div>
                  <div className="space-y-1 max-w-xs">
                    <p className="text-sm font-medium text-slate-300">No Analysis Started Yet</p>
                    <p className="text-xs text-slate-500">Paste the error output on the left, then click "Analyze & Solve".</p>
                  </div>
                </div>
              )}

              {/* Result State */}
              {result && !loading && (
                <div className="space-y-5">
                  
                  {/* Summary & translation bento cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    
                    {/* Summary */}
                    <div className="bg-slate-950/50 p-4 rounded-lg border-l-4 border-emerald-500">
                      <h3 className="text-xs font-bold text-emerald-500 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                        <AlertCircle size={12} />
                        Error Summary
                      </h3>
                      <p className="text-xs md:text-sm text-slate-200 leading-relaxed font-medium">
                        {result.error_summary}
                      </p>
                    </div>

                    {/* Translation */}
                    <div className="bg-slate-950/50 p-4 rounded-lg border-l-4 border-blue-500">
                      <h3 className="text-xs font-bold text-blue-500 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                        <Languages size={12} />
                        Simple Explanation
                      </h3>
                      <p className="text-xs md:text-sm text-slate-200 leading-relaxed">
                        {result.simple_explanation}
                      </p>
                    </div>

                  </div>

                  {/* Root Cause Card */}
                  <div className="bg-slate-950/30 p-4 rounded-lg border border-slate-800">
                    <h3 className="text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider flex items-center gap-1.5">
                      <Layers size={12} className="text-slate-400" />
                      Root Cause
                    </h3>
                    <p className="text-xs md:text-sm text-slate-300 leading-relaxed italic">
                      {result.root_cause}
                    </p>
                  </div>

                  {/* Solution steps */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Solution Steps</h3>
                    <div className="space-y-3">
                      {result.solutions && result.solutions.map((sol: SolutionStep, idx: number) => (
                        <div key={idx} className="flex gap-3 bg-slate-950/50 p-3 rounded-lg border border-slate-800 transition-all">
                          <span className="flex-shrink-0 w-6 h-6 rounded bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-bold text-xs">
                            {sol.step}
                          </span>
                          <div className="space-y-2 flex-grow min-w-0">
                            <p className="text-xs md:text-sm font-semibold text-slate-100">{sol.title}</p>
                            <p className="text-[11px] md:text-xs text-slate-400 leading-relaxed">{sol.description}</p>
                            
                            {/* Code snippet inside step */}
                            {sol.code_snippet && sol.code_snippet.trim() !== "" && (
                              <div className="bg-slate-950 p-3 rounded border border-slate-800 font-mono text-xs flex justify-between items-center gap-4 mt-2">
                                <code className="text-emerald-400 whitespace-pre-wrap select-all font-mono break-all leading-normal">
                                  {sol.code_snippet}
                                </code>
                                <button
                                  onClick={() => handleCopyCode(sol.code_snippet, idx)}
                                  className="text-[10px] font-semibold text-slate-500 hover:text-slate-300 shrink-0 border border-slate-800 px-2 py-0.5 rounded hover:bg-slate-900 transition-all font-mono"
                                >
                                  {copiedIndex === idx ? "Copied" : "Copy"}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Pro Tip Alert banner */}
                  {result.pro_tips && (
                    <div className="bg-amber-900/20 border border-amber-900/30 p-4 rounded-xl flex gap-3 items-center">
                      <div className="bg-amber-500/20 p-2 rounded-lg text-amber-500 shrink-0">
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-amber-500 uppercase tracking-wider">Developer Tip</h4>
                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{result.pro_tips}</p>
                      </div>
                    </div>
                  )}

                </div>
              )}

            </div>
          </div>
        </section>

      </main>

      {/* Footer Bar */}
      <footer className="px-6 py-2.5 bg-slate-950 border-t border-slate-900 flex justify-between items-center shrink-0">
        <div className="flex gap-4">
          <span className="text-[10px] text-slate-600">Status: <span className="text-emerald-500 font-semibold">Active</span></span>
          <span className="text-[10px] text-slate-600">Model: <span className="text-slate-400 font-mono">Gemini 3.5 Flash</span></span>
        </div>
        <p className="text-[10px] text-slate-700 tracking-wider uppercase italic font-mono">Debug with Intelligence</p>
      </footer>
    </div>
  );
}
