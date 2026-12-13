const Parser = require('rss-parser');
const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');
const { fuentes, config } = require('./fuentes');

const RUTA_NOTICIAS = path.join(__dirname, '..', 'api', 'data', 'noticias.json');
const RUTA_SITEMAP = path.join(__dirname, '..', 'sitemap.xml');
const SITE_URL = 'https://mundonoticias.online';
const parser = new Parser({ timeout: config.timeout, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } });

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

// ✅ NUEVO: Validar si una URL es realmente una imagen
function esImagenValida(url) {
    if (!url || typeof url !== 'string') return false;
    if (!url.startsWith('http')) return false;
    
    // Rechazar tracking pixels, analytics, etc.
    const patronesSospechosos = [
        'imrworldwide.com',
        'doubleclick.net',
        'google-analytics.com',
        'googletagmanager.com',
        'facebook.com/tr',
        'pixel.',
        'tracking.',
        'beacon.',
        'cgi-bin/m?',
        'pixelcounter',
        'taboola.com',
        'outbrain.com'
    ];
    
    for (const patron of patronesSospechosos) {
        if (url.includes(patron)) return false;
    }
    
    // Debe tener al menos 30 caracteres (URLs reales de imágenes son largas)
    if (url.length < 30) return false;
    
    return true;
}

// ✅ NUEVO: Extraer imagen OG mejorada (7 patrones + Schema.org)
async function extraerImagenOG(urlArticulo) {
    try {
        const res = await fetch(urlArticulo, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
            timeout: 10000
        });
        if (!res.ok) return null;

        const html = await res.text();

        // Patrones de búsqueda (en orden de prioridad)
        const patrones = [
            /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
            /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
            /<meta[^>]+property=["']og:image:secure_url["'][^>]+content=["']([^"']+)["']/i,
            /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image:secure_url["']/i,
            /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
            /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
            /<meta[^>]+property=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
            /<meta[^>]+name=["']cXenseParse:une-image-social["'][^>]+content=["']([^"']+)["']/i
        ];

        for (const patron of patrones) {
            const match = html.match(patron);
            if (match && match[1]) {
                let img = match[1].trim();
                if (img.startsWith('//')) img = 'https:' + img;
                if (img.startsWith('/')) {
                    try { img = new URL(img, urlArticulo).href; } catch(e) { continue; }
                }
                if (esImagenValida(img)) {
                    console.log(`   ✓ OG encontrada: ${img.substring(0, 80)}...`);
                    return img;
                }
            }
        }

        // Fallback: buscar en Schema.org JSON-LD
        const schemaMatch = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
        if (schemaMatch) {
            try {
                const schema = JSON.parse(schemaMatch[1]);
                if (schema.image) {
                    let img = typeof schema.image === 'string' ? schema.image : schema.image.url;
                    if (img && esImagenValida(img)) {
                        console.log(`   ✓ Schema.org encontrada: ${img.substring(0, 80)}...`);
                        return img;
                    }
                }
            } catch(e) {}
        }

        // Fallback final: buscar primera imagen grande en el HTML
        const imgMatch = html.match(/<img[^>]+src=["'](https?:\/\/[^"']+\.(?:jpg|jpeg|png|webp|gif|avif)[^"']*)["']/i);
        if (imgMatch && imgMatch[1] && esImagenValida(imgMatch[1])) {
            return imgMatch[1];
        }

        return null;
    } catch (e) {
        return null;
    }
}

function cargarNoticiasExistentes() {
    try {
        if (fs.existsSync(RUTA_NOTICIAS)) {
            return JSON.parse(fs.readFileSync(RUTA_NOTICIAS, 'utf8'));
        }
    } catch (e) {
        console.log('Sin datos previos:', e.message);
    }
    return { noticias: [], tarjetasFijas: [] };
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

// ✅ MEJORADO: Obtener imagen del RSS con validación
function obtenerImagenFallback(item) {
    // 1. Enclosure (pero validar que sea imagen real)
    if (item.enclosure && item.enclosure.url && esImagenValida(item.enclosure.url)) {
        return item.enclosure.url;
    }
    
    // 2. Media content
    if (item.mediaContent && item.mediaContent.url && esImagenValida(item.mediaContent.url)) {
        return item.mediaContent.url;
    }
    
    // 3. Media thumbnail
    if (item.mediaThumbnail && item.mediaThumbnail.url && esImagenValida(item.mediaThumbnail.url)) {
        return item.mediaThumbnail.url;
    }
    
    // 4. Buscar en el contenido HTML
    const contenido = item.content || item['content:encoded'] || item.description || '';
    const match = contenido.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/);
    if (match && match[1] && esImagenValida(match[1])) {
        return match[1];
    }
    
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

            // 1. Primero intentar imagen del RSS (con validación)
            let imagen = obtenerImagenFallback(item);
            
            // Si la imagen del RSS no es válida, limpiarla
            if (imagen && !esImagenValida(imagen)) {
                console.log(`   ⚠ Imagen RSS inválida, buscando OG...`);
                imagen = '';
            }

            // 2. Si no hay imagen válida del RSS, extraer OG de la URL original
            if (!imagen && urlArticulo && urlArticulo !== fuente.rss) {
                console.log(`   🔍 OG: ${urlArticulo.substring(0, 60)}...`);
                const ogImage = await extraerImagenOG(urlArticulo);
                if (ogImage) {
                    imagen = ogImage;
                }
                await new Promise(r => setTimeout(r, 200));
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

function generarSitemap(noticias) {
    const urls = [
        { loc: SITE_URL + '/', changefreq: 'daily', priority: '1.0' },
        { loc: SITE_URL + '/noticia.html', changefreq: 'daily', priority: '0.9' }
    ];

    noticias.slice(0, 100).forEach(n => {
        if (n.id) {
            urls.push({
                loc: `${SITE_URL}/noticia.html?id=${n.id}`,
                lastmod: new Date(n.fecha).toISOString().split('T')[0],
                changefreq: 'monthly',
                priority: '0.7'
            });
        }
    });

    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
`;
    urls.forEach(u => {
        xml += `  <url>
    <loc>${u.loc}</loc>
    ${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>
`;
    });
    xml += `</urlset>`;

    fs.writeFileSync(RUTA_SITEMAP, xml, 'utf8');
    console.log(`🗺️ Sitemap generado: ${urls.length} URLs`);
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

    const resultado = {
        noticias: todas,
        tarjetasFijas: datosExistentes.tarjetasFijas || [],
        ultimaActualizacion: new Date().toISOString(),
        totalNoticias: todas.length,
        nuevasEstaEjecucion: unicas.length
    };

    guardarNoticias(resultado);
    generarSitemap(todas);

    console.log('✅ Completado');
}

ejecutarScraping()
    .then(() => process.exit(0))
    .catch(err => {
        console.error('❌ Fatal:', err.message);
        process.exit(1);
    });
