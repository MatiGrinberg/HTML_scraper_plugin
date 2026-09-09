import { useState, useEffect } from 'react';
import type { Message, ScrapedPageData, ExtMessage, ExtResponse } from '../../shared/types';

export function useChatManager() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [pageData, setPageData] = useState<ScrapedPageData | null>(null);
  const [scraping, setScraping] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tabId, setTabId] = useState<number | null>(null);
  const [pendingImages, setPendingImages] = useState<string[]>([]);
  const [includeContext, setIncludeContext] = useState(true);

  // Escuchar cambios desde el Service Worker (background)
  useEffect(() => {
    if (tabId === null) return;

    const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }, namespace: string) => {
      if (namespace === 'local' && changes[`chat_${tabId}`]) {
        const newValue = changes[`chat_${tabId}`].newValue;
        if (newValue) {
          if (newValue.messages) setMessages(newValue.messages);
          if (newValue.loading !== undefined) setLoading(newValue.loading);
          if (newValue.error !== undefined) setError(newValue.error);
        }
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, [tabId]);

  // Extraer el texto de la página al abrir el popup
  const scrapePage = async () => {
    setScraping(true);
    setError(null);
    try {
      const message: ExtMessage = { action: 'SCRAPE_PAGE' };
      const response = await chrome.runtime.sendMessage(message) as ExtResponse;

      if (response.status === 'SUCCESS') {
        const scrapedData = response.data;
        setPageData(scrapedData);
        
        // Obtener ID de pestaña para la persistencia
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && tab.id) {
          setTabId(tab.id);
          
          // Intentar restaurar conversación
          const storageKey = `chat_${tab.id}`;
          const result = await chrome.storage.local.get(storageKey);
          const savedSession = result[storageKey];
          
          // Solo restauramos si es exactamente la misma URL
          if (savedSession && savedSession.url === scrapedData.url) {
            setMessages(savedSession.messages || []);
            setLoading(savedSession.loading || false);
            setError(savedSession.error || null);
          } else {
            // URL distinta o sesión nueva: limpiar
            setMessages([]);
            setLoading(false);
            setError(null);
            await chrome.storage.local.set({
              [storageKey]: { url: scrapedData.url, messages: [], loading: false, error: null }
            });
          }
        }
      } else {
        setError(response.error);
      }
    } catch (err: any) {
      setError('Error al conectar con la página. ¿Está la extensión recargada?');
    } finally {
      setScraping(false);
    }
  };

  // Enviar una pregunta al Service Worker usando el contexto extraído
  const askQuestion = async (question: string) => {
    if (!pageData || (!question.trim() && pendingImages.length === 0) || tabId === null) return;

    const userMessage: Message = { role: 'user', content: question, images: pendingImages };
    const newMessages = [...messages, userMessage];
    
    // Actualización optimista local
    setMessages(newMessages);
    setLoading(true);
    setError(null);
    const imagesToSend = [...pendingImages];
    setPendingImages([]);

    // Escribimos en Storage como fuente de verdad antes de llamar al background
    const storageKey = `chat_${tabId}`;
    await chrome.storage.local.set({
      [storageKey]: { url: pageData.url, messages: newMessages, loading: true, error: null }
    });

    try {
      const message: ExtMessage = {
        action: 'ASK_QUESTION',
        payload: {
          context: pageData.content,
          question,
          history: messages,
          images: imagesToSend,
          tabId,
          includeContext
        }
      };

      // Ya no esperamos la respuesta directamente, el Service Worker
      // escribirá el resultado en chrome.storage.local y se actualizará reactivamente
      chrome.runtime.sendMessage(message);

    } catch (err: any) {
      setError(err.message || 'Error al comunicarse con el motor de IA.');
      setLoading(false);
    }
  };

  const clearChat = async () => {
    setMessages([]);
    setError(null);
    setLoading(false);
    setPendingImages([]);
    if (tabId && pageData) {
      await chrome.storage.local.set({
        [`chat_${tabId}`]: { url: pageData.url, messages: [], loading: false, error: null }
      });
    }
  };

  // Autoejecutar la extracción al montar el componente
  useEffect(() => {
    scrapePage();
  }, []);

  const captureScreenshot = async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.windowId) {
        const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 60 });
        setPendingImages(prev => [...prev, dataUrl]);
        // Automáticamente ignorar el texto de la web al adjuntar una imagen para ahorrar tokens
        setIncludeContext(false);
      }
    } catch (err) {
      console.error('Error capturando pantalla:', err);
      setError('Error capturando pantalla. Verifica permisos.');
    }
  };

  const removePendingImage = (index: number) => {
    setPendingImages(prev => {
      const newImages = prev.filter((_, i) => i !== index);
      // Si eliminamos todas las imágenes, volvemos a incluir el texto por defecto
      if (newImages.length === 0) {
        setIncludeContext(true);
      }
      return newImages;
    });
  };

  return {
    messages,
    pageData,
    scraping,
    loading,
    error,
    pendingImages,
    includeContext,
    setIncludeContext,
    askQuestion,
    clearChat,
    retryScrape: scrapePage,
    captureScreenshot,
    removePendingImage
  };
}
