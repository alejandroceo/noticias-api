const Parser = require('rss-parser');
const fs = require('fs');
const path = require('path');
const { fuentes, config } = require('./fuentes');

const RUTA_NOTICIAS = path.join(__dirname, '..', 'api', 'data', 'noticias.json');
const parser = new Parser({ timeout: config.timeout });

function cargarNoticiasExistentes() {
    try {
        if (fs.existsSync(RUTA_NOTICIAS)) {
            return JSON.parse(fs.readFileSync(RUTA_NOTICIAS, 'utf8'));
        }
    } catch (e) {
        console.error('Error cargando existentes:', e.message);
    }
    return { noticias: [], ultimaActualizacion: null };
}

function guardarNoticias(datos) {
    const dir = path.dirname(RUTA_NOTICIAS);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(RUTA_NOTICIAS, JSON.stringify(datos, null, 2), 'utf8');
    console.log(`✅ Total guardado: ${datos.noticias.length} noticias`);
}

function generarId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function limpiarHTML(html) {
    if (!html) return '';
    return html
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ')
        .trim();
}

function obtenerImagen(item) {
    // Intenta varios campos donde puede venir la imagen
    if (item.enclosure && item.enclosure.url) return item.enclosure.url;
    if (item.mediaContent && item.mediaContent.url) return item.mediaContent.url;
    if (item.mediaThumbnail && item.mediaThumbnail.url) return item.mediaThumbnail.url;
    
    // Buscar en el contenido
    const contenido = item.content || item['content:encoded'] || item.description || '';
    const match = contenido.match(/<img[^>]+src="([^"]+)"/);
    if (match) return match[1];
    
    return 'https://via.placeholder.com/800x400?text=Noticia';
}

async function scrapearFuente(fuente) {
    console.log(`\n📰 Procesando: ${fuente.nombre}`);
    
    try {
        const feed = await parser.parseURL(fuente.rss);
        console.log(`   ✓ Feed obtenido: ${feed.items.length} items`);
        
        const noticias = [];
        const items = feed.items.slice(0, config.maxNoticiasPorFuente);
        
        for (const item of items) {
            const titulo = limpiarHTML(item.title);
            if (!titulo || titulo.length < 10) continue;
            
            const resumen = limpiarHTML(item.contentSnippet || item.description || '').substring(0, 300);
            const contenido = limpiarHTML(item.content || item['content:encoded'] || item.description || '');
            const imagen = obtenerImagen(item);
            const url = item.link || fuente.rss;
            const fecha = item.pubDate || item.isoDate || new Date().toISOString();
            
            noticias.push({
                id: generarId(),
                titulo: titulo,
                resumen: resumen,
                contenido: contenido,
                categoria: fuente.categoria,
                imagen: imagen,
                fuente: fuente.nombre,
                url: url,
                fecha: new Date(fecha).toISOString(),
                destacada: false,
                scrapeada: true
            });
        }
        
        console.log(`   ✓ ${noticias.length} noticias válidas`);
        return noticias;
        
    } catch (error) {
        console.error(`   ✗ Error con ${fuente.nombre}: ${error.message}`);
        return [];
    }
}

async function ejecutarScraping() {
    console.log('🚀 Iniciando scraping RSS...');
    console.log(`📅 ${new Date().toLocaleString('es-ES')}`);
    
    const datosExistentes = cargarNoticiasExistentes();
    const existentes = datosExistentes.noticias;
    console.log(`📦 Noticias existentes: ${existentes.length}`);
    
    const fuentesActivas = fuentes.filter(f => f.activo);
    let todasLasNuevas = [];
    
    for (const fuente of fuentesActivas) {
        const noticias = await scrapearFuente(fuente);
        todasLasNuevas = todasLasNuevas.concat(noticias);
    }
    
    console.log(`\n📊 Total nuevas crudas: ${todasLasNuevas.length}`);
    
    // Filtrar duplicados por título
    const titulosExistentes = new Set(existentes.map(n => n.titulo.toLowerCase()));
    const unicas = todasLasNuevas.filter(n => !titulosExistentes.has(n.titulo.toLowerCase()));
    
    console.log(`✨ Noticias únicas a añadir: ${unicas.length}`);
    
    // Combinar (NUNCA borramos existentes)
    const todas = existentes.concat(unicas);
    
    // Marcar la más reciente como destacada
    todas.forEach(n => n.destacada = false);
    if (unicas.length > 0) {
        todas[todas.length - 1].destacada = true;
    }
    
    const resultado = {
        noticias: todas,
        ultimaActualizacion: new Date().toISOString(),
        totalNoticias: todas.length,
        nuevasEstaEjecucion: unicas.length
    };
    
    guardarNoticias(resultado);
    
    if (unicas.length === 0 && existentes.length === 0) {
        console.error('❌ No se obtuvieron noticias de ninguna fuente');
        process.exit(1);
    }
    
    console.log('\n✅ Scraping completado');
}

if (require.main === module) {
    ejecutarScraping()
        .then(() => process.exit(0))
        .catch(err => {
            console.error('❌ Error fatal:', err.message);
            process.exit(1);
        });
}
