# Web Page Q&A AI Extension (RAG & Multimodal)

Una poderosa extensión de Chrome construida con **React, TypeScript y Vite** que convierte cualquier página web en un asistente de Inteligencia Artificial. Captura el contenido (texto e imágenes) y utiliza un motor RAG local para evitar límites de tokens, comunicándose directamente con la API de Google Gemini.

## ✨ Características Principales

*   **Búsqueda Vectorial Local (RAG):** Las páginas gigantescas no se envían enteras a la nube. La extensión utiliza `gemini-embedding-2` para crear vectores matemáticos de los párrafos en la memoria RAM del navegador y extraer solo el contexto más relevante usando Similitud del Coseno. ¡Adiós al Error 429 de límite de tokens!
*   **Visión Artificial Multimodal:** Captura partes de tu pantalla y envíalas a Gemini. La IA usará sus capacidades multimodales para leer gráficos, diagramas de flujo y esquemas directamente desde la imagen.
*   **Ahorro Extremo de Tokens:** Un interruptor inteligente "Ignorar texto web" aparece automáticamente cuando adjuntas una imagen. Esto desconecta la Base de Datos Vectorial para que solo consultes sobre la imagen sin consumir miles de tokens leyendo la web de fondo.
*   **Pila Tecnológica Moderna:** 
    *   React 18 + TypeScript para una UI robusta.
    *   TailwindCSS para un diseño moderno (Glassmorphism, Dark Mode).
    *   Vite para empaquetamiento ultrarrápido HMR.

## 🏗 Arquitectura del Proyecto

```text
HTML_scraper/
├── src/
│   ├── popup/          # UI de React (App.tsx, Chat components)
│   ├── background/     # Service Worker (Motor RAG, Gemini API, Caché vectorial)
│   ├── content/        # Scraper inyectado para leer el DOM
│   └── shared/         # Tipos y utilidades compartidas
├── public/             # Iconos de la extensión y manifest.json
├── package.json        # Dependencias (React, Vite, Tailwind)
└── vite.config.ts      # Configuración de Vite para compilar Extensiones de Chrome
```

## 🚀 Instalación Local y Desarrollo

1. **Clonar el repositorio:**
   ```bash
   git clone https://github.com/MatiGrinberg/HTML_scraper_plugin.git
   cd HTML_scraper_plugin
   ```

2. **Instalar dependencias:**
   ```bash
   npm install
   ```

3. **Configurar API Keys:**
   Crea un archivo `.env` en la raíz del proyecto y agrega tu API Key de Google Gemini AI Studio:
   ```env
   VITE_LLM_PROVIDER=gemini
   VITE_GEMINI_API_KEY=tu_clave_api_aqui
   ```

4. **Compilar en Modo Desarrollo:**
   Ejecuta el servidor de desarrollo de Vite (Vite compilará los archivos en la carpeta `dist/` automáticamente cada vez que guardes):
   ```bash
   npm run dev
   ```

5. **Cargar la extensión en Chrome:**
   * Abre Chrome y ve a `chrome://extensions/`
   * Activa el **Modo Desarrollador** (esquina superior derecha).
   * Haz clic en **Cargar descomprimida** (Load unpacked).
   * Selecciona la carpeta `dist/` que se generó dentro de tu proyecto.

## 📦 Construcción para Producción (Chrome Web Store)

Para empaquetar la versión final, ultra optimizada y minificada para subir a la tienda de Chrome:

```bash
npm run build
```
Esto generará la carpeta final `dist/`. Solo tienes que comprimir esa carpeta `dist` en un `.zip` y subirla a la *Chrome Web Store Developer Dashboard*.

## 🔐 Nota de Seguridad
Dado que esta extensión hace las llamadas directamente a la API de Gemini desde el Service Worker para ahorrar costos de servidores externos, si planeas distribuirla masivamente al público en la Chrome Web Store, es recomendable integrar un servidor Proxy intermedio para ocultar tu API Key o pedirle al usuario final que coloque su propia API Key en una pantalla de configuración.
