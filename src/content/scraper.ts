// Este script será inyectado programáticamente por el Service Worker
// para extraer el contenido principal de la página web activa.

export function scrapePageContent() {
  console.log('Iniciando extracción de contenido de página...');
  const title = document.title;
  
  // Clonamos el body para poder remover elementos sin alterar la página del usuario
  const bodyClone = document.body.cloneNode(true) as HTMLElement;
  
  // Eliminamos elementos irrelevantes para reducir el volumen de tokens
  const tagsToRemove = ['script', 'style', 'noscript', 'svg', 'iframe', 'header', 'footer', 'nav'];
  tagsToRemove.forEach(tag => {
    const elements = bodyClone.querySelectorAll(tag);
    elements.forEach(el => el.remove());
  });
  
  // Extraemos el texto, limpiamos espacios y limitamos a un máximo razonable
  let text = bodyClone.innerText || bodyClone.textContent || '';
  text = text
    .replace(/\s+/g, ' ')           // Reemplaza múltiples espacios/saltos por un solo espacio
    .replace(/^\s+|\s+$/g, '');     // Eliminar espacios al inicio y final

  return {
    title,
    url: window.location.href,
    content: text
  };
}
