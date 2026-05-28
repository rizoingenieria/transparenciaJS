import { Injectable, Logger, InternalServerErrorException, OnModuleInit } from '@nestjs/common';

@Injectable()
export class AiService implements OnModuleInit {
  private readonly logger = new Logger(AiService.name);
  private readonly ollamaUrl: string;
  private readonly model = 'qwen2.5:3b';

  private readonly periodToMonths: Record<string, string> = {
    'T1': 'enero, febrero y marzo',
    'T2': 'abril, mayo y junio',
    'T3': 'julio, agosto y septiembre',
    'T4': 'octubre, noviembre y diciembre',
    'ANUAL': 'todo el año fiscal',
  };

  constructor() {
    this.ollamaUrl = process.env.OLLAMA_HOST || 'http://ollama:11434';
  }

  async onModuleInit() {
    // Warmup: precalentar el modelo al arrancar
    try {
      this.logger.log('🔥 Precalentando modelo de IA...');
      await fetch(`${this.ollamaUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          prompt: 'Hola',
          stream: false,
          options: { num_predict: 1 },
        }),
      });
      this.logger.log('✅ Modelo de IA listo');
    } catch (error) {
      this.logger.warn('⚠️ IA no disponible al arrancar, se intentará bajo demanda');
    }
  }

  async generateDocumentEmbedding(
    content: string,
    year: number,
    period: string,
    fractionId: string
  ): Promise<number[]> {
    // 1. Traducir el periodo a meses usando nuestro diccionario
    const meses = this.periodToMonths[period] || period;

    // 2. ENRIQUECER EL CONTEXTO (La magia ocurre aquí)
    const textoEnriquecido = `
METADATOS DEL DOCUMENTO:
- Año: ${year}
- Periodo: ${period} (Meses correspondientes: ${meses})
- Fracción de Transparencia: ${fractionId}

CONTENIDO DEL DOCUMENTO:
${content}
    `.trim();

    try {
      this.logger.log(`Generando embedding para ${fractionId} (${period} ${year})...`);
      
      const response = await fetch(`${this.ollamaUrl}/api/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'nomic-embed-text', // ¡Usamos el especialista aquí!
          prompt: textoEnriquecido,
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama respondió con ${response.status}`);
      }

      const data = await response.json();
      return data.embedding; // Esto devuelve el arreglo de números (vector)

    } catch (error) {
      this.logger.error(`Error generando embedding: ${error.message}`);
      throw new InternalServerErrorException('Fallo al procesar el documento con IA');
    }
  }

  // Añade esto en AiService
  async generateQueryEmbedding(query: string): Promise<number[]> {
    try {
      this.logger.log(`Vectorizando pregunta: "${query}"...`);
      const response = await fetch(`${this.ollamaUrl}/api/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'nomic-embed-text', // Mismo modelo que los documentos
          prompt: `search_query: ${query}`, // Prefijo recomendado para consultas
        }),
      });

      if (!response.ok) throw new Error(`Ollama respondió con ${response.status}`);
      
      const data = await response.json();
      return data.embedding;
    } catch (error) {
      this.logger.error(`Error generando vector de consulta: ${error.message}`);
      throw new InternalServerErrorException('Fallo al procesar la pregunta');
    }
  }

  async suggestTags(text: string): Promise<string[]> {
    const prompt = this.buildTagPrompt(text);

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000); // 60 segundos
      const response = await fetch(`${this.ollamaUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          prompt,
          stream: false,
          options: {
            temperature: 0.3,
            num_predict: 150,
          },
        }),
      });
      
      clearTimeout(timeout);

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(`IA respondió con ${response.status}: ${errorText}`);
        throw new InternalServerErrorException('Error al comunicarse con el servicio de IA');
      }

      const raw = await response.text();

      // Validar que sea JSON antes de parsear
      if (raw.startsWith('<') || raw.startsWith('<!')) {
        this.logger.warn('IA devolvió HTML en lugar de JSON');
        return [];
      }

      try {
        const data = JSON.parse(raw);
        return this.parseTags(data.response);
      } catch (parseError) {
        this.logger.warn(`Respuesta de IA no es JSON válido: ${raw.substring(0, 100)}`);
        return [];
      }
    } catch (error) {
      if (error instanceof InternalServerErrorException) throw error;
      this.logger.error(`Error conectando con Ollama: ${error.message}`);
      throw new InternalServerErrorException('Servicio de IA no disponible');
    }
  }

  async healthCheck(): Promise<{ status: string; model: string }> {
    try {
      const response = await fetch(`${this.ollamaUrl}/api/tags`);
      if (!response.ok) throw new Error(`Status ${response.status}`);

      const data = await response.json();
      const models = data.models?.map((m: any) => m.name) || [];
      const hasModel = models.some((m: string) => m.startsWith('qwen2.5'));

      return {
        status: hasModel ? 'ready' : 'model_not_found',
        model: this.model,
      };
    } catch {
      return { status: 'unavailable', model: this.model };
    }
  }

  private buildTagPrompt(text: string): string {
    return `Eres un clasificador de solicitudes de información pública para un municipio mexicano.

Dado el siguiente texto de una solicitud ciudadana, genera entre 3 y 6 etiquetas (tags) relevantes en español.

Las etiquetas deben ser categorías temáticas cortas (1-3 palabras) relacionadas con transparencia gubernamental municipal. Ejemplos de categorías válidas: Presupuesto, Obra pública, Nómina, Recursos humanos, Seguridad pública, Servicios municipales, Medio ambiente, Desarrollo urbano, Educación, Salud, Contratos, Licitaciones, Adquisiciones, Patrimonio, Deuda pública, Cuenta pública.

REGLAS:
- Responde ÚNICAMENTE con las etiquetas separadas por comas.
- No incluyas explicaciones, numeración ni texto adicional.
- Usa mayúscula inicial en cada etiqueta.

SOLICITUD:
"${text}"

ETIQUETAS:`;
  }

  private parseTags(raw: string): string[] {
    if (!raw || typeof raw !== 'string') return [];

    // Limpiar la respuesta: quitar saltos de línea, numeración, viñetas
    const cleaned = raw
      .replace(/^\d+[\.\)\-]\s*/gm, '') // "1. ", "1) ", "1- "
      .replace(/^[-•*]\s*/gm, '')        // viñetas
      .replace(/\n/g, ',')               // saltos como separadores
      .replace(/["']/g, '')              // comillas
      .trim();

    const tags = cleaned
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag.length >= 2 && tag.length <= 50)
      .slice(0, 6);

    // Capitalizar primera letra
    return tags.map((tag) => tag.charAt(0).toUpperCase() + tag.slice(1).toLowerCase());
  }

  private aiEnabled = true;

  setEnabled(enabled: boolean) {
    this.aiEnabled = enabled;
  }

  isEnabled(): boolean {
    return this.aiEnabled;
  }
  
}