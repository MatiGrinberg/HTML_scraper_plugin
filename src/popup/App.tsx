import React, { useState, useRef, useEffect } from 'react';
import { useChatManager } from './hooks/useChatManager';

function App() {
  const {
    messages,
    pageData,
    scraping,
    loading,
    error,
    askQuestion,
    clearChat,
    retryScrape,
    pendingImages,
    includeContext,
    setIncludeContext,
    captureScreenshot,
    removePendingImage
  } = useChatManager();

  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll al final del chat al recibir mensajes
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && (!pendingImages || pendingImages.length === 0)) || loading) return;

    askQuestion(input.trim());
    setInput('');
  };

  return (
    <div className="flex flex-col w-[380px] h-[520px] bg-slate-900 text-slate-100 font-sans shadow-2xl overflow-hidden">
      {/* Header premium */}
      <header className="flex items-center justify-between px-4 py-3 bg-slate-950 border-b border-slate-800">
        <div>
          <h1 className="text-base font-bold bg-gradient-to-r from-cyan-400 to-indigo-400 bg-clip-text text-transparent">
            Web Page Q&A AI
          </h1>
          <p className="text-[10px] text-slate-400">RAG en tiempo real</p>
        </div>
        {pageData && (
          <button 
            onClick={clearChat}
            className="text-xs text-slate-400 hover:text-slate-200 transition-colors px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 font-medium"
          >
            Limpiar Chat
          </button>
        )}
      </header>

      {/* Barra de estado de lectura */}
      <div className="px-4 py-1.5 bg-slate-950/40 text-[10px] flex items-center gap-1.5 border-b border-slate-800/60">
        {scraping ? (
          <>
            <span className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse"></span>
            <span className="text-yellow-400 font-medium">Leyendo DOM de la pestaña activa...</span>
          </>
        ) : pageData ? (
          <>
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span className="text-emerald-400 font-medium truncate max-w-[320px]" title={pageData.title}>
              Activo: {pageData.title}
            </span>
          </>
        ) : (
          <>
            <span className="w-2 h-2 rounded-full bg-red-500"></span>
            <span className="text-red-400 font-medium">No se detectó contenido de página</span>
          </>
        )}
      </div>

      {/* Contenido principal */}
      <main className="flex-1 overflow-y-auto px-4 py-3 space-y-3 flex flex-col justify-between">
        {scraping ? (
          <div className="flex-1 flex flex-col items-center justify-center space-y-2">
            <div className="animate-spin rounded-full h-7 w-7 border-2 border-cyan-500 border-t-transparent"></div>
            <p className="text-xs text-slate-400 font-medium">Extrayendo texto visible del sitio...</p>
          </div>
        ) : error && messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-4 text-center space-y-3">
            <p className="text-xs text-red-400 bg-red-950/50 border border-red-800/60 p-3 rounded-lg">
              {error}
            </p>
            <button 
              onClick={retryScrape}
              className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 py-1.5 px-3 rounded-md transition-colors"
            >
              Reintentar Extracción
            </button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-between h-full">
            {/* Lista de Mensajes */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 max-h-[360px] custom-scrollbar">
              {messages.length === 0 ? (
                <div className="text-center py-10 px-4 space-y-2">
                  <div className="text-3xl">📄</div>
                  <p className="text-xs text-slate-300 font-semibold">¡Contenido cargado con éxito!</p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Toda la información visible de esta web está lista. Pregúntame resúmenes, datos específicos o dudas sobre este sitio.
                  </p>
                </div>
              ) : (
                messages.map((msg, index) => (
                  <div 
                    key={index} 
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div 
                      className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                        msg.role === 'user' 
                          ? 'bg-gradient-to-br from-cyan-600 to-indigo-600 text-white rounded-tr-none shadow-md' 
                          : 'bg-slate-800 text-slate-200 rounded-tl-none border border-slate-700/50'
                      } break-words whitespace-pre-wrap`}
                    >
                      {msg.content}
                      {msg.images && msg.images.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {msg.images.map((img, imgIndex) => (
                            <img key={imgIndex} src={img} alt="Adjunto" className="max-h-24 w-auto rounded border border-slate-400/30 shadow-sm" />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-slate-800 text-slate-300 rounded-xl rounded-tl-none px-3 py-2 text-xs border border-slate-700/50 flex items-center space-x-1.5">
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                </div>
              )}

              {error && messages.length > 0 && (
                <div className="p-2 text-[11px] text-red-400 bg-red-950/40 border border-red-900/40 rounded-lg text-center">
                  Error: {error}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Formulario y Adjuntos */}
            <form onSubmit={handleSubmit} className="mt-3 pt-2 border-t border-slate-850 flex flex-col gap-2">
              {pendingImages && pendingImages.length > 0 && (
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar">
                    {pendingImages.map((img, i) => (
                      <div key={i} className="relative shrink-0 group">
                        <img src={img} alt="Screenshot" className="h-12 w-auto rounded border border-slate-700" />
                        <button 
                          type="button" 
                          onClick={() => removePendingImage(i)} 
                          className="absolute -top-1.5 -right-1.5 bg-red-500 hover:bg-red-600 rounded-full w-4 h-4 text-[10px] flex items-center justify-center text-white shadow opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Eliminar captura"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  
                  <div className="flex items-center px-1">
                    <label className="relative inline-flex items-center cursor-pointer" title="Ignorar el texto de la web y consultar solo sobre las imágenes adjuntas (Ahorra tokens)">
                      <input 
                        type="checkbox" 
                        className="sr-only peer" 
                        checked={!includeContext}
                        onChange={(e) => setIncludeContext(!e.target.checked)}
                      />
                      <div className="w-7 h-4 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-[12px] peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-300 after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-cyan-600"></div>
                      <span className="ml-2 text-[10px] font-medium text-slate-400 select-none">Ignorar texto web (Analizar solo imagen)</span>
                    </label>
                  </div>
                </div>
              )}
              
              <div className="flex gap-2 items-center">
                <button 
                  type="button"
                  onClick={captureScreenshot}
                  disabled={loading || scraping || !pageData}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 p-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                  title="Capturar sección visible de la página"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </button>

                <input 
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={loading || scraping || !pageData}
                  placeholder="Pregunta algo sobre esta web..."
                  className="flex-1 min-w-0 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                />
                <button 
                  type="submit"
                  disabled={loading || scraping || !pageData || (!input.trim() && (!pendingImages || pendingImages.length === 0))}
                  className="bg-cyan-600 hover:bg-cyan-500 text-slate-900 font-bold px-3.5 py-2 rounded-lg text-xs transition-colors disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed shadow-md shrink-0"
                >
                  Enviar
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
