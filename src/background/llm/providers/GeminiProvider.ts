import type { LLMProvider, Message } from '../../../shared/types';
import { VectorDatabase } from '../VectorDatabase';

export class GeminiProvider implements LLMProvider {
  name = 'Gemini';
  private apiKey: string;
  // Usamos gemini-3.5-flash como modelo de alto rendimiento y bajo costo por defecto
  private endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent';
  private vectorDb: VectorDatabase;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.vectorDb = new VectorDatabase(apiKey);
  }

  async answerQuestion(context: string, question: string, history: Message[], images?: string[]): Promise<string> {
    // Si hay contexto, aplicamos RAG Vectorial para extraer solo lo relevante
    const relevantContext = await this.vectorDb.getRelevantContext(context, question);

    const systemInstruction = `Eres un asistente de Inteligencia Artificial integrado en una extensión de navegador. Tu tarea es responder la pregunta del usuario utilizando únicamente el contenido de la página web activa que te proporcionamos.

=== CONTENIDO RELEVANTE DE LA PÁGINA WEB ===
${relevantContext}
=== FIN DEL CONTENIDO ===

Reglas IMPORTANTES:
1. Responde DIRECTO AL GRANO de forma muy breve e informativa.
2. Usa viñetas si es útil para resumir.
3. NUNCA uses saludos, introducciones, preludios ni conclusiones ("Hola", "Aquí tienes", "Espero que esto ayude", etc.).
4. Si el contenido no contiene la información para responder, dilo de forma amable y directa.`;

    // Mapeamos el historial al formato de Gemini
    const contents = history.map(msg => {
      const parts: any[] = [{ text: msg.content }];
      if (msg.images && msg.images.length > 0) {
        msg.images.forEach(img => {
          const match = img.match(/^data:(image\/[a-zA-Z]*);base64,(.*)$/);
          if (match) {
            parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
          }
        });
      }
      return {
        role: msg.role === 'model' ? 'model' : 'user',
        parts
      };
    });

    // Añadimos el turno actual
    const currentParts: any[] = [{ text: question }];
    if (images && images.length > 0) {
      images.forEach(img => {
        const match = img.match(/^data:(image\/[a-zA-Z]*);base64,(.*)$/);
        if (match) {
          currentParts.push({ inlineData: { mimeType: match[1], data: match[2] } });
        }
      });
    }

    contents.push({
      role: 'user',
      parts: currentParts
    });

    const response = await fetch(`${this.endpoint}?key=${this.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        }
      })
    });

    if (!response.ok) {
      throw new Error(`[${response.status}] Error en la API de Gemini: ${response.statusText}`);
    }

    const data = await response.json();
    try {
      return data.candidates[0].content.parts[0].text;
    } catch (e) {
      throw new Error('No se pudo extraer la respuesta de la API de Gemini.');
    }
  }
}
