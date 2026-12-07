const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Ruta del archivo JSON (puede ser local o de GitHub)
const RUTA_LOCAL = path.join(__dirname, 'data', 'noticias.json');
const URL_GITHUB_RAW = process.env.GITHUB_RAW_URL || 'https://raw.githubusercontent.com/tu-usuario/periodico-digital/main/api/data/noticias.json';

// Configuración de paginación
const NOTICIAS_POR_PAGINA = parseInt(process.env.NOTICIAS_POR_PAGINA) || 6;

/**
 * Carga las noticias desde GitHub o local
 */
async function cargarNoticias() {
    try {
        // Intentar cargar desde GitHub primero
        const response = await fetch(URL_GITHUB_RAW);
        if (response.ok) {
            const data = await response.json();
            // Actualizar copia local
            guardarNoticiasLocal(data);
            return data;
        }
    } catch (error) {
        console.log('⚠️  No se pudo cargar desde GitHub, usando local');
    }

    // Fallback a archivo local
    return cargarNoticiasLocal();
}

/**
 * Carga noticias desde archivo local
 */
function cargarNoticiasLocal() {
    try {
        if (fs.existsSync(RUTA_LOCAL)) {
            const data = fs.readFileSync(RUTA_LOCAL, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('Error cargando noticias locales:', error.message);
    }
    return { noticias: [], ultimaActualizacion: null };
}

/**
 * Guarda noticias en archivo local
 */
function guardarNoticiasLocal(data) {
    const dir = path.dirname(RUTA_LOCAL);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(RUTA_LOCAL, JSON.stringify(data, null, 2), 'utf8');
}

/**
 * GET /api/noticias
 * Obtiene noticias con paginación y filtros
 * Query params:
 * - pagina: número de página (default: 1)
 * - categoria: filtrar por categoría (opcional)
 * - destacada: obtener solo destacadas (true/false)
 */
app.get('/api/noticias', async (req, res) => {
    try {
        const datos = await cargarNoticias();
        const { noticias } = datos;

        // Filtros
        let noticiasFiltradas = [...noticias];

        if (req.query.categoria && req.query.categoria !== 'todas') {
            noticiasFiltradas = noticiasFiltradas.filter(
                n => n.categoria === req.query.categoria
            );
        }

        if (req.query.destacada === 'true') {
            noticiasFiltradas = noticiasFiltradas.filter(n => n.destacada);
        }

        if (req.query.busqueda) {
            const busqueda = req.query.busqueda.toLowerCase();
            noticiasFiltradas = noticiasFiltradas.filter(n =>
                n.titulo.toLowerCase().includes(busqueda) ||
                n.resumen.toLowerCase().includes(busqueda)
            );
        }

        // Ordenar por fecha (más recientes primero)
        noticiasFiltradas.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

        // Paginación
        const pagina = parseInt(req.query.pagina) || 1;
        const totalNoticias = noticiasFiltradas.length;
        const totalPaginas = Math.ceil(totalNoticias / NOTICIAS_POR_PAGINA);
        const inicio = (pagina - 1) * NOTICIAS_POR_PAGINA;
        const fin = inicio + NOTICIAS_POR_PAGINA;
        const noticiasPagina = noticiasFiltradas.slice(inicio, fin);

        res.json({
            exito: true,
            datos: {
                noticias: noticiasPagina,
                paginacion: {
                    paginaActual: pagina,
                    totalPaginas: totalPaginas,
                    totalNoticias: totalNoticias,
                    porPagina: NOTICIAS_POR_PAGINA,
                    haySiguiente: pagina < totalPaginas,
                    hayAnterior: pagina > 1
                }
            },
            meta: {
                ultimaActualizacion: datos.ultimaActualizacion
            }
        });

    } catch (error) {
        console.error('Error en /api/noticias:', error);
        res.status(500).json({
            exito: false,
            error: 'Error al obtener noticias'
        });
    }
});

/**
 * GET /api/noticias/:id
 * Obtiene una noticia específica por ID
 */
app.get('/api/noticias/:id', async (req, res) => {
    try {
        const datos = await cargarNoticias();
        const noticia = datos.noticias.find(n => n.id === req.params.id);

        if (!noticia) {
            return res.status(404).json({
                exito: false,
                error: 'Noticia no encontrada'
            });
        }

        res.json({
            exito: true,
            datos: { noticia }
        });

    } catch (error) {
        console.error('Error en /api/noticias/:id:', error);
        res.status(500).json({
            exito: false,
            error: 'Error al obtener noticia'
        });
    }
});

/**
 * GET /api/categorias
 * Obtiene lista de categorías disponibles
 */
app.get('/api/categorias', async (req, res) => {
    try {
        const datos = await cargarNoticias();
        const categorias = [...new Set(datos.noticias.map(n => n.categoria))];

        res.json({
            exito: true,
            datos: { categorias }
        });

    } catch (error) {
        console.error('Error en /api/categorias:', error);
        res.status(500).json({
            exito: false,
            error: 'Error al obtener categorías'
        });
    }
});

/**
 * GET /api/stats
 * Estadísticas del sistema
 */
app.get('/api/stats', async (req, res) => {
    try {
        const datos = await cargarNoticias();
        const noticias = datos.noticias;

        const stats = {
            totalNoticias: noticias.length,
            ultimaActualizacion: datos.ultimaActualizacion,
            noticiasPorCategoria: {},
            noticiasPorFuente: {}
        };

        noticias.forEach(n => {
            stats.noticiasPorCategoria[n.categoria] = 
                (stats.noticiasPorCategoria[n.categoria] || 0) + 1;
            stats.noticiasPorFuente[n.fuente] = 
                (stats.noticiasPorFuente[n.fuente] || 0) + 1;
        });

        res.json({
            exito: true,
            datos: stats
        });

    } catch (error) {
        console.error('Error en /api/stats:', error);
        res.status(500).json({
            exito: false,
            error: 'Error al obtener estadísticas'
        });
    }
});

/**
 * POST /api/noticias
 * Agrega una noticia manualmente (desde panel admin)
 * NOTA: Las noticias nunca se borran, solo se añaden
 */
app.post('/api/noticias', async (req, res) => {
    try {
        const { titulo, resumen, contenido, categoria, imagen, fuente, url } = req.body;

        if (!titulo || !categoria) {
            return res.status(400).json({
                exito: false,
                error: 'Título y categoría son obligatorios'
            });
        }

        const datos = cargarNoticiasLocal();
        
        const nuevaNoticia = {
            id: Date.now().toString(36) + Math.random().toString(36).substr(2, 9),
            titulo,
            resumen: resumen || titulo.substring(0, 150) + '...',
            contenido: contenido || '',
            categoria,
            imagen: imagen || 'https://via.placeholder.com/800x400?text=Sin+Imagen',
            fuente: fuente || 'Manual',
            url: url || '#',
            fecha: new Date().toISOString(),
            destacada: false,
            scrapeada: false
        };

        datos.noticias.push(nuevaNoticia);
        datos.ultimaActualizacion = new Date().toISOString();
        datos.totalNoticias = datos.noticias.length;

        guardarNoticiasLocal(datos);

        res.status(201).json({
            exito: true,
            datos: { noticia: nuevaNoticia },
            mensaje: 'Noticia agregada exitosamente'
        });

    } catch (error) {
        console.error('Error en POST /api/noticias:', error);
        res.status(500).json({
            exito: false,
            error: 'Error al agregar noticia'
        });
    }
});

/**
 * PUT /api/noticias/:id
 * Actualiza una noticia existente
 */
app.put('/api/noticias/:id', async (req, res) => {
    try {
        const datos = cargarNoticiasLocal();
        const index = datos.noticias.findIndex(n => n.id === req.params.id);

        if (index === -1) {
            return res.status(404).json({
                exito: false,
                error: 'Noticia no encontrada'
            });
        }

        // Actualizar campos permitidos
        const camposPermitidos = ['titulo', 'resumen', 'contenido', 'categoria', 'imagen', 'destacada'];
        camposPermitidos.forEach(campo => {
            if (req.body[campo] !== undefined) {
                datos.noticias[index][campo] = req.body[campo];
            }
        });

        // Si se marca como destacada, quitar destacada de las demás
        if (req.body.destacada === true) {
            datos.noticias.forEach((n, i) => {
                if (i !== index) n.destacada = false;
            });
        }

        datos.ultimaActualizacion = new Date().toISOString();
        guardarNoticiasLocal(datos);

        res.json({
            exito: true,
            datos: { noticia: datos.noticias[index] },
            mensaje: 'Noticia actualizada exitosamente'
        });

    } catch (error) {
        console.error('Error en PUT /api/noticias/:id:', error);
        res.status(500).json({
            exito: false,
            error: 'Error al actualizar noticia'
        });
    }
});

// Endpoint de salud
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`🚀 API del Periódico Digital corriendo en http://localhost:${PORT}`);
    console.log(`📰 Endpoint de noticias: http://localhost:${PORT}/api/noticias`);
    console.log(`📊 Estadísticas: http://localhost:${PORT}/api/stats`);
});
