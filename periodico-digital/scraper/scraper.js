const Parser = require('rss-parser');
const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');
const { fuentes, config } = require('./fuentes');

const RUTA_NOTICIAS = path.join(__dirname, '..', 'api', 'data', 'noticias.json');
const parser = new Parser({ timeout: config.timeout, headers: { 'User-Agent': 'Mozilla/5.0' } });

// ===== PALABRAS CLAVE PARA CLASIFICAR =====
const PALABRAS_CLAVE = {
    politica: ['gobierno', 'presidente', 'elecciones', 'parlamento', 'congreso', 'partido', 'ley', 'ministro', 'senador', 'diputado', 'democracia', 'oposición', 'mandato', 'política', 'político', 'estado', 'nación', 'voto', 'candidato', 'gobernador', 'alcaldía', 'diplomacia', 'tratado'],
    economia: ['mercado', 'bolsa', 'inflación', 'PIB', 'banco', 'empresa', 'comercio', 'dólar', 'euro', 'inversión', 'economía', 'económico', 'finanzas', 'empleo', 'desempleo', 'salario', 'impuestos', 'deuda', 'crecimiento', 'recesión', 'exportación', 'importación', 'moneda', 'bitcoin', 'cripto'],
    deportes: ['fútbol', 'partido', 'atleta', 'equipo', 'torneo', 'campeonato', 'gol', 'victoria', 'olímpico', 'deporte', 'deportivo', 'entrenador', 'jugador', 'liga', 'copa', 'mundial', 'tenis', 'basket', 'nba', 'fifa', 'maratón', 'ciclismo', 'boxeo', 'medalla'],
    tecnologia: ['inteligencia artificial', 'IA', 'software', 'app', 'startup', 'tecnología', 'tecnológico', 'digital', 'robot', 'ciberseguridad', 'computación', 'internet', 'redes sociales', 'móvil', 'smartphone', 'blockchain', 'datos', 'algoritmo', 'programación', '5G', 'chip'],
    cultura: ['cine', 'arte', 'museo', 'libro', 'música', 'teatro', 'festival', 'exposición', 'escritor', 'cultura', 'cultural', 'pintura', 'obra', 'película', 'director', 'actor', 'actriz', 'novela', 'poesía', 'patrimonio', 'histórico', 'arquitectura', 'danza', 'ópera'],
    salud: ['médico', 'hospital', 'enfermedad', 'vacuna', 'tratamiento', 'paciente', 'clínica', 'salud', 'sanitario', 'OMS', 'virus', 'epidemia', 'pandemia', 'medicina', 'cirugía', 'diagnóstico', 'farmacéutico', 'bienestar', 'nutrición'],
    ciencia: ['investigación', 'descubrimiento', 'estudio', 'científico', 'laboratorio', 'ciencia', 'universo', 'espacio', 'planeta', 'genética', 'biología', 'física', 'química', 'astronomía', 'experimento', 'tesis', 'académico', 'espacial', 'NASA'],
    internacional: ['internacional', 'extranjero', 'ONU', 'global', 'mundo', 'países', 'fronteras', 'migración', 'refugiados', 'guerra', 'paz', 'conflicto', 'diplomático', 'embajada', 'sanciones', 'cumbre']
};

function cargarNoticiasExistentes() {
    try {
        if (fs.existsSync(RUTA_NOTICIAS)) {
            return JSON.parse(fs.readFileSync(RUTA_NOTICIAS, 'utf8'));
        }
    } catch (e) {
        console.log('Sin datos previos:', e.message);
    }
    return { noticias: [] };
}

function guardarNoticias(datos) {
    const dir = path.dirname(RUTA_NOTICIAS);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(RUTA_NOTICIAS, JSON.stringify(datos, null, 2), 'utf8');
    console.log(`✅ Guardado: ${datos.noticias.length} noticias totales`);
}

function generarId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function limpiarHTML(html) {
    if (!html) return '';
    return html
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#\d+;/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

// ===== NUEVO: Extraer imagen OG de la URL original =====
async function extraerImagenOG(urlArticulo) {
    try {
        const res = await fetch(urlArticulo, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
            timeout: 8000
        });
        if (!res.ok) return null;

        const html = await res.text();
        
        // Buscar og:image (la imagen principal del artículo)
        const ogMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
                        html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
        
        if (ogMatch && ogMatch[1]) {
            let img = ogMatch[1].trim();
            if (img.startsWith('//')) img = 'https:' + img;
            if (img.startsWith('/')) {
                try { img = new URL(img, urlArticulo).href; } catch(e) {}
            }
            return img;
        }
        return null;
    } catch (e) {
        return null;
    }
}

function obtenerImagenFallback(item) {
    if (item.enclosure && item.enclosure.url) return item.enclosure.url;
    if (item.mediaContent && item.mediaContent.url) return item.mediaContent.url;
    if (item.mediaThumbnail && item.mediaThumbnail.url) return item.mediaThumbnail.url;
    const contenido = item.content || item['content:encoded'] || item.description || '';
    const match = contenido.match(/<img[^>]+src="([^"]+)"/);
    if (match) return match[1];
    return '';
}

function clasificarNoticia(titulo, resumen, contenido) {
    const texto = `${titulo} ${resumen} ${contenido}`.toLowerCase();
    const puntajes = {};
    for (const [categoria, palabras] of Object.entries(PALABRAS_CLAVE)) {
        puntajes[categoria] = 0;
        for (const palabra of palabras) {
            const regex = new RegExp(`\\b${palabra}\\b`, 'gi');
            const matches = texto.match(regex);
            if (matches) puntajes[categoria] += matches.length;
        }
    }
    let mejorCategoria = 'general';
    let mayorPuntaje = 0;
    for (const [categoria, puntaje] of Object.entries(puntajes)) {
        if (puntaje > mayorPuntaje) {
            mayorPuntaje = puntaje;
            mejorCategoria = categoria;
        }
    }
    return mayorPuntaje < 2 ? 'general' : mejorCategoria;
}

async function scrapearFuente(fuente) {
    console.log(`\n📰 ${fuente.nombre}`);
    try {
        const feed = await parser.parseURL(fuente.rss);
        const items = (feed.items || []).slice(0, config.maxNoticiasPorFuente);
        const noticias = [];

        for (const item of items) {
            const titulo = limpiarHTML(item.title);
            if (!titulo || titulo.length < 10) continue;

            const resumen = limpiarHTML(item.contentSnippet || item.description || '').substring(0, 300);
            const contenido = limpiarHTML(item.content || item['content:encoded'] || item.description || '');
            const categoria = clasificarNoticia(titulo, resumen, contenido);
            const urlArticulo = item.link || fuente.rss;
            
            // Primero intentar imagen del RSS
            let imagen = obtenerImagenFallback(item);
            
            // Si no hay imagen del RSS, extraer OG de la URL original
            if (!imagen && urlArticulo && urlArticulo !== fuente.rss) {
                console.log(`   🔍 Extrayendo imagen OG de: ${urlArticulo.substring(0, 60)}...`);
                const ogImage = await extraerImagenOG(urlArticulo);
                if (ogImage) {
                    imagen = ogImage;
                    console.log(`   ✓ Imagen OG obtenida`);
                }
            }

            noticias.push({
                id: generarId(),
                titulo,
                resumen,
                contenido,
                categoria,
                imagen,
                fuente: fuente.nombre,
                url: urlArticulo,
                fecha: new Date(item.pubDate || item.isoDate || Date.now()).toISOString(),
                destacada: false,
                scrapeada: true
            });
        }
        console.log(`   ✓ ${noticias.length} noticias`);
        return noticias;
    } catch (error) {
        console.error(`   ✗ ${error.message}`);
        return [];
    }
}

async function ejecutarScraping() {
    console.log('🚀 Scraping RSS iniciado');
    const datosExistentes = cargarNoticiasExistentes();
    const existentes = datosExistentes.noticias || [];
    console.log(`📦 Previas: ${existentes.length}`);

    const fuentesActivas = fuentes.filter(f => f.activo);
    let todasNuevas = [];

    for (const fuente of fuentesActivas) {
        const noticias = await scrapearFuente(fuente);
        todasNuevas = todasNuevas.concat(noticias);
    }

    console.log(`\n📊 Nuevas crudas: ${todasNuevas.length}`);

    if (todasNuevas.length === 0 && existentes.length === 0) {
        console.error('❌ ERROR: Ninguna fuente RSS devolvió datos.');
        process.exit(1);
    }

    const titulosExistentes = new Set(existentes.map(n => (n.titulo || '').toLowerCase()));
    const unicas = todasNuevas.filter(n => !titulosExistentes.has(n.titulo.toLowerCase()));
    console.log(`✨ Únicas a añadir: ${unicas.length}`);

    const stats = {};
    unicas.forEach(n => { stats[n.categoria] = (stats[n.categoria] || 0) + 1; });
    console.log(`📂 Categorías:`, stats);

    const todas = existentes.concat(unicas);
    todas.forEach(n => n.destacada = false);
    if (todas.length > 0) todas[todas.length - 1].destacada = true;

    guardarNoticias({
        noticias: todas,
        ultimaActualizacion: new Date().toISOString(),
        totalNoticias: todas.length,
        nuevasEstaEjecucion: unicas.length
    });

    console.log('✅ Completado');
}

ejecutarScraping()
    .then(() => process.exit(0))
    .catch(err => {
        console.error('❌ Fatal:', err.message);
        process.exit(1);
    });
