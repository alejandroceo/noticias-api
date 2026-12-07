/**
 * Configuración de fuentes de noticias para scraping
 * Cada fuente define:
 * - url: URL de la página a scrapear
 * - selector: Selector CSS para cada noticia
 * - campos: Mapeo de campos (título, resumen, imagen, etc.)
 * - categoria: Categoría asignada
 */

module.exports = {
    fuentes: [
        {
            nombre: 'BBC Mundo',
            url: 'https://www.bbc.com/mundo',
            selector: '.media__content',
            campos: {
                titulo: '.media__title a',
                resumen: '.media__summary',
                imagen: '.media__image img',
                url: '.media__title a'
            },
            categoria: 'general',
            activo: true
        },
        {
            nombre: 'El País',
            url: 'https://elpais.com',
            selector: 'article.c-item',
            campos: {
                titulo: '.c-item__title a',
                resumen: '.c-item__description',
                imagen: '.c-item__image img',
                url: '.c-item__title a'
            },
            categoria: 'general',
            activo: true
        },
        {
            nombre: 'Reuters',
            url: 'https://www.reuters.com',
            selector: '.media-story-card',
            campos: {
                titulo: '.media-story-card__heading__eqhp9',
                resumen: '.media-story-card__body__3tRWy',
                imagen: '.media-story-card__image__3D-2j img',
                url: '.media-story-card__heading__eqhp9 a'
            },
            categoria: 'general',
            activo: true
        }
    ],

    // Configuración de scraping
    config: {
        timeout: 10000,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        maxNoticiasPorFuente: 20,
        delayEntreFuentes: 2000 // ms para no saturar
    }
};