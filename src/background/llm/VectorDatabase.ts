export class VectorDatabase {
  private apiKey: string;
  private endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2:batchEmbedContents';
  
  // Cache to store embeddings for a specific context to avoid recalculating on every question
  // Key: a simple hash of the context text
  private cache: Map<string, { chunks: string[]; embeddings: number[][] }> = new Map();

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString() + '_' + str.length;
  }

  private chunkText(text: string, chunkSize = 1500): string[] {
    const paragraphs = text.split('\n');
    const chunks: string[] = [];
    let currentChunk = '';

    for (const p of paragraphs) {
      if ((currentChunk.length + p.length) > chunkSize && currentChunk.length > 0) {
        chunks.push(currentChunk.trim());
        currentChunk = '';
      }
      currentChunk += p + '\n';
    }
    if (currentChunk.trim().length > 0) {
      chunks.push(currentChunk.trim());
    }
    return chunks;
  }

  private async getEmbeddings(texts: string[]): Promise<number[][]> {
    // text-embedding-004 supports batchEmbedContents up to 100 per request.
    const BATCH_SIZE = 90;
    const allEmbeddings: number[][] = [];

    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batchTexts = texts.slice(i, i + BATCH_SIZE);
      const requests = batchTexts.map(t => ({
        model: 'models/gemini-embedding-2',
        content: { parts: [{ text: t }] }
      }));

      const response = await fetch(`${this.endpoint}?key=${this.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests })
      });

      if (!response.ok) {
        console.error('Embedding API Error:', await response.text());
        throw new Error('Error al generar embeddings en Gemini API');
      }

      const data = await response.json();
      const embeddings = data.embeddings.map((e: any) => e.values);
      allEmbeddings.push(...embeddings);
    }

    return allEmbeddings;
  }

  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Toma el contexto gigante, la pregunta, y devuelve solo los pedazos relevantes.
   */
  async getRelevantContext(context: string, question: string, topK: number = 4): Promise<string> {
    if (!context || context.trim().length < 3000) {
      // Si el texto es muy pequeño, no vale la pena hacer RAG, se lo enviamos completo.
      return context;
    }

    const contextHash = this.hashString(context);
    let chunks: string[];
    let embeddings: number[][];

    if (this.cache.has(contextHash)) {
      const cached = this.cache.get(contextHash)!;
      chunks = cached.chunks;
      embeddings = cached.embeddings;
      console.log('Usando embeddings desde caché en memoria.');
    } else {
      console.log('Generando embeddings para nuevo contexto...');
      // Limitar a los primeros 60k caracteres para no quemar tokens ni crashear
      const safeContext = context.substring(0, 60000);
      chunks = this.chunkText(safeContext);
      
      try {
        embeddings = await this.getEmbeddings(chunks);
        this.cache.set(contextHash, { chunks, embeddings });
      } catch (err) {
        console.error('Fallo en RAG, usando contexto truncado crudo:', err);
        return safeContext.substring(0, 15000); // Fallback
      }
    }

    // Embed question
    const singleEndpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2:embedContent';
    const qResponse = await fetch(`${singleEndpoint}?key=${this.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'models/gemini-embedding-2',
        content: { parts: [{ text: question }] }
      })
    });

    if (!qResponse.ok) {
      console.warn('No se pudo embedear la pregunta. Devolviendo primeros chunks.');
      return chunks.slice(0, topK).join('\n\n[...]\n\n');
    }

    const qData = await qResponse.json();
    const qEmbedding = qData.embedding.values;

    // Calcular similitud y rankear
    const similarities = chunks.map((chunk, i) => ({
      chunk,
      score: this.cosineSimilarity(qEmbedding, embeddings[i])
    }));

    similarities.sort((a, b) => b.score - a.score);

    // Seleccionar los topK mejores
    const topChunks = similarities.slice(0, topK).map(s => s.chunk);
    
    return topChunks.join('\n\n[...]\n\n');
  }
}
