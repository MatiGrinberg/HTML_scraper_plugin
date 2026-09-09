import type { ExtMessage, ExtResponse } from '../shared/types';
import { LLMFactory } from './llm/LLMFactory';
import { scrapePageContent } from '../content/scraper';

const DEFAULT_PROVIDER = import.meta.env.VITE_LLM_PROVIDER || 'gemini';
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.VITE_LLM_API_KEY;
const OPENAI_API_KEY = import.meta.env.VITE_OPENAI_API_KEY;

chrome.runtime.onMessage.addListener((
  message: ExtMessage, 
  _sender: chrome.runtime.MessageSender, 
  sendResponse: (response: ExtResponse) => void
) => {
  if (message.action === 'SCRAPE_PAGE') {
    handleScrape().then(response => {
      sendResponse(response);
    }).catch(err => {
      sendResponse({ status: 'ERROR', error: err.message });
    });
    return true; // Asíncrono
  }

  if (message.action === 'ASK_QUESTION') {
    handleAsk(message.payload).catch(err => {
      // Si hay un error, lo guardamos en el storage para la tab correspondiente
      if (message.payload.tabId) {
        chrome.storage.local.get(`chat_${message.payload.tabId}`, (result) => {
          const storageKey = `chat_${message.payload.tabId}`;
          const current = result[storageKey];
          if (current) {
            chrome.storage.local.set({
              [storageKey]: { ...current, loading: false, error: err.message }
            });
          }
        });
      }
    });
    sendResponse({ status: 'SUCCESS' }); // Responder inmediatamente al popup
    return false; // Ya no es necesario retener el canal de mensaje abierto
  }
});

async function handleScrape(): Promise<ExtResponse> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) {
    throw new Error('No se pudo encontrar ninguna pestaña activa para extraer el contenido.');
  }

  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: scrapePageContent
  });

  if (!results || results.length === 0) {
    throw new Error('No se obtuvo respuesta del script de extracción.');
  }

  return { status: 'SUCCESS', data: results[0].result };
}

async function handleAsk(payload: { context: string; question: string; history: any[]; tabId?: number; images?: string[]; includeContext?: boolean }): Promise<void> {
  const { context, question, history, tabId, images, includeContext = true } = payload;
  
  let activeProvider = DEFAULT_PROVIDER;
  let apiKey = activeProvider === 'openai' ? OPENAI_API_KEY : GEMINI_API_KEY;

  // Regla de Fallback: Si el texto del sitio web supera los 50,000 caracteres (~10k-12k tokens)
  // y la API Key de Gemini está disponible, cambiamos automáticamente a Gemini para evitar límites de OpenAI
  const CHAR_THRESHOLD = 50000;
  if (activeProvider === 'openai' && context.length > CHAR_THRESHOLD && GEMINI_API_KEY) {
    console.log(`Contexto extenso (${context.length} caracteres). Cambiando automáticamente a Gemini.`);
    activeProvider = 'gemini';
    apiKey = GEMINI_API_KEY;
  }

  if (!apiKey) {
    throw new Error(`API Key para el proveedor '${activeProvider}' no configurada en las variables de entorno.`);
  }

  const llm = LLMFactory.create(activeProvider, apiKey);
  const finalContext = includeContext ? context : '';
  const answer = await llm.answerQuestion(finalContext, question, history, images);

  // Inyectar la respuesta directamente en chrome.storage.local
  if (tabId) {
    const storageKey = `chat_${tabId}`;
    const result = await chrome.storage.local.get(storageKey);
    const current = result[storageKey];
    
    if (current) {
      const newMessages = [...(current.messages || []), { role: 'model', content: answer }];
      await chrome.storage.local.set({
        [storageKey]: { ...current, messages: newMessages, loading: false, error: null }
      });
    }
  }
}
