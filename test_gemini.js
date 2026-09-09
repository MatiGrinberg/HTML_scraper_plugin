import fs from 'fs';

const envFile = fs.readFileSync('.env', 'utf-8');
const match = envFile.match(/VITE_GEMINI_API_KEY=(.*)/);
const API_KEY = match ? match[1].trim() : null;

const MODEL = 'gemini-3.5-flash';
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`;

async function testGemini() {
  console.log(`Probando generateContent con el modelo: ${MODEL}...`);
  
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Hola, di EXITO' }] }]
      })
    });

    if (!response.ok) {
      console.error(`❌ Error HTTP: ${response.status} ${response.statusText}`);
      const errorData = await response.text();
      console.error('Detalles del error:', errorData);
      return;
    }

    const data = await response.json();
    console.log('✅ ÉXITO! Respuesta de Gemini:');
    console.log(data.candidates[0].content.parts[0].text);
  } catch (error) {
    console.error('❌ Error de ejecución:', error);
  }
}

testGemini();
