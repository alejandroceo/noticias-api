const fetch = require('node-fetch');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');
const { fuentes, config } = require('./fuentes');

// Ruta del archivo JSON de noticias
const RUTA_NOTICIAS = path.join(__dirname, '..', 'api', 'data', 'noticias.json');

/**
 * Carga las noticias existentes del JSON
 */
function cargarNoticiasExistentes() {
    try {
        if (fs.existsSync(RUTA_NOTICIAS)) {
            const data = fs.readFileSync(RUTA_NOTICIAS, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('Error cargando noticias existentes:', error.message);
    }
    return { noticias: [], ultimaActualizacion: null };
}

/**
 * Guarda las noticias en el JSON
 */
function guardarNoticias(datos) {
    const dir = path.dirname(RUTA_NOTICIAS);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(RUTA_NOTICIAS, JSON.stringify(datos, null, 2), 'utf8');
    console.log(`✅ Noticias guardadas: ${datos.noticias.length} total`);
}

/**
 * Genera un ID único para la noticia
 */
function generarId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

/**
 * Limpia y normaliza texto
 */
function limpiarTexto(texto) {
    if (!texto) return '';
    return texto
        .replace(/\s+/g, ' ')
        .replace(/[<>]/g, '')
        .trim();
}

/**
 * Obtiene URL absoluta de imagen
 */
function obtenerUrlImagen(src, baseUrl) {
    if (!src) return 'https://via.placeholder.com/800x400?text=Sin+Imagen';
    if (src.startsWith('http')) return src;
    if (src.startsWith('//')) return 'https:' + src;
    return new URL(src, baseUrl).href;
}

/**
 * Scraping de una fuente específica
 */
async function scrapearFuente(fuente) {
    console.log(`\n📰 Scrapeando: ${fuente.nombre} (${fuente.url})`);

    try {
        const response = await fetch(fuente.url, {
            headers: {
                'User-Agent': config.userAgent
            },
            timeout: config.timeout
        });

        if (!response.ok) {
            console.warn(`⚠️  Error HTTP ${response.status} para ${fuente.nombre}`);
            return [];
        }

        const html = await response.text();
        const $ = cheerio.load(html);
        const noticias = [];

        $(fuente.selector).each((index, element) => {
            if (index >= config.maxNoticiasPorFuente) return false;

            const $el = $(element);

            const titulo = limpiarTexto($el.find(fuente.campos.titulo).text());
            const resumen = limpiarTexto($el.find(fuente.campos.resumen).text());
            const imagenSrc = $el.find(fuente.campos.imagen).attr('src');
            const urlRelativa = $el.find(fuente.campos.url).attr('href');

            // Validar que tenga al menos título
            if (!titulo || titulo.length < 10) return;

            const url = urlRelativa
                ? (urlRelativa.startsWith('http') ? urlRelativa : new URL(urlRelativa, fuente.url).href)
                : fuente.url;

            noticias.push({
                id: generarId(),
                titulo: titulo,
                resumen: resumen || titulo.substring(0, 150) + '...',
                contenido: '', // Se puede expandir después
                categoria: fuente.categoria,
                imagen: obtenerUrlImagen(imagenSrc, fuente.url),
                fuente: fuente.nombre,
                url: url,
                fecha: new Date().toISOString(),
                destacada: false,
                scrapeada: true
            });
        });

        console.log(`   ✓ ${noticias.length} noticias encontradas`);
        return noticias;

    } catch (error) {
        console.error(`   ✗ Error scrapeando ${fuente.nombre}:`, error.message);
        return [];
    }
}

/**
 * Función principal de scraping
 */
async function ejecutarScraping() {
    console.log('🚀 Iniciando scraping de noticias...');
    console.log(`📅 Fecha: ${new Date().toLocaleString('es-ES')}`);

    // Cargar noticias existentes
    const datosExistentes = cargarNoticiasExistentes();
    const noticiasExistentes = datosExistentes.noticias;

    console.log(`📦 Noticias existentes: ${noticiasExistentes.length}`);

    // Scraping de todas las fuentes activas
    const fuentesActivas = fuentes.filter(f => f.activo);
    let nuevasNoticias = [];

    for (const fuente of fuentesActivas) {
        const noticias = await scrapearFuente(fuente);
        nuevasNoticias = nuevasNoticias.concat(noticias);

        // Delay entre fuentes para no saturar
        if (fuentesActivas.indexOf(fuente) < fuentesActivas.length - 1) {
            await new Promise(resolve => setTimeout(resolve, config.delayEntreFuentes));
        }
    }

    console.log(`\n📊 Total nuevas noticias: ${nuevasNoticias.length}`);

    // Filtrar noticias duplicadas (por título similar)
    const noticiasUnicas = nuevasNoticias.filter(nueva => {
        return !noticiasExistentes.some(existente =>
            existente.titulo.toLowerCase() === nueva.titulo.toLowerCase()
        );
    });

    console.log(`✨ Noticias únicas a añadir: ${noticiasUnicas.length}`);

    // Añadir nuevas noticias (NUNCA borramos las existentes)
    const todasLasNoticias = noticiasExistentes.concat(noticiasUnicas);

    // Marcar la más reciente como destacada (opcional)
    if (noticiasUnicas.length > 0) {
        todasLasNoticias.forEach(n => n.destacada = false);
        todasLasNoticias[todasLasNoticias.length - 1].destacada = true;
    }

    // Guardar
    const datosActualizados = {
        noticias: todasLasNoticias,
        ultimaActualizacion: new Date().toISOString(),
        totalNoticias: todasLasNoticias.length,
        nuevasEstaEjecucion: noticiasUnicas.length
    };

    guardarNoticias(datosActualizados);

    console.log('\n✅ Scraping completado exitosamente');
    return datosActualizados;
}

// Ejecutar si se llama directamente
if (require.main === module) {
    ejecutarScraping()
        .then(() => process.exit(0))
        .catch(error => {
            console.error('❌ Error fatal:', error);
            process.exit(1);
        });
}

module.exports = { ejecutarScraping };