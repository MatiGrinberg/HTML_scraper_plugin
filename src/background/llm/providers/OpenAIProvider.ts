import type { LLMProvider, Message } from '../../../shared/types';

export class OpenAIProvider implements LLMProvider {
  name = 'OpenAI';
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async answerQuestion(context: string, question: string, history: Message[]): Promise<string> {
    const systemPrompt = `Eres un asistente de Inteligencia Artificial integrado en una extensión de navegador. Tu tarea es responder la pregunta del usuario utilizando únicamente el contenido de la página web activa que te proporcionamos.

=== CONTENIDO DE LA PÁGINA WEB ===
${context}
=== FIN DEL CONTENIDO ===

Reglas:
1. Responde de forma clara, concisa y basada directamente en el contenido provisto.
2. Si el contenido no contiene la información para responder la pregunta, dilo de forma amable (ej. "Esta información no se encuentra en la página web actual").`;

    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.map(msg => ({
        role: msg.role === 'model' ? 'assistant' : 'user',
        content: msg.content
      })),
      { role: 'user', content: question }
    ];

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages
      })
    });

    if (!response.ok) {
      throw new Error(`[${response.status}] Error en la API de OpenAI: ${response.statusText}`);
    }

    const data = await response.json();
    try {
      return data.choices[0].message.content;
    } catch (e) {
      throw new Error('No se pudo extraer la respuesta de la API de OpenAI.');
    }
  }
}
