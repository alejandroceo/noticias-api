const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const RUTA_NOTICIAS = path.join(__dirname, 'data', 'noticias.json');
const NOTICIAS_POR_PAGINA = 6;

function cargarNoticias() {
    try {
        if (fs.existsSync(RUTA_NOTICIAS)) {
            return JSON.parse(fs.readFileSync(RUTA_NOTICIAS, 'utf8'));
        }
    } catch (e) {
        console.error('Error leyendo JSON:', e.message);
    }
    return { noticias: [], ultimaActualizacion: null };
}

function guardarNoticias(data) {
    fs.writeFileSync(RUTA_NOTICIAS, JSON.stringify(data, null, 2), 'utf8');
}

app.get('/api/noticias', (req, res) => {
    const data = cargarNoticias();
    let noticias = [...data.noticias];

    if (req.query.categoria && req.query.categoria !== 'todas') {
        noticias = noticias.filter(n => n.categoria === req.query.categoria);
    }

    noticias.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

    const pagina = parseInt(req.query.pagina) || 1;
    const total = noticias.length;
    const totalPaginas = Math.ceil(total / NOTICIAS_POR_PAGINA);
    const inicio = (pagina - 1) * NOTICIAS_POR_PAGINA;

    res.json({
        exito: true,
        datos: {
            noticias: noticias.slice(inicio, inicio + NOTICIAS_POR_PAGINA),
            paginacion: {
                paginaActual: pagina,
                totalPaginas,
                totalNoticias: total,
                porPagina: NOTICIAS_POR_PAGINA,
                haySiguiente: pagina < totalPaginas,
                hayAnterior: pagina > 1
            }
        },
        meta: { ultimaActualizacion: data.ultimaActualizacion }
    });
});

app.get('/api/noticias/:id', (req, res) => {
    const data = cargarNoticias();
    const noticia = data.noticias.find(n => n.id === req.params.id);
    if (!noticia) return res.status(404).json({ exito: false, error: 'No encontrada' });
    res.json({ exito: true, datos: { noticia } });
});

app.get('/api/categorias', (req, res) => {
    const data = cargarNoticias();
    const categorias = [...new Set(data.noticias.map(n => n.categoria))];
    res.json({ exito: true, datos: { categorias } });
});

app.post('/api/noticias', (req, res) => {
    const { titulo, resumen, contenido, categoria, imagen, fuente, url } = req.body;
    if (!titulo || !categoria) {
        return res.status(400).json({ exito: false, error: 'Título y categoría obligatorios' });
    }
    const data = cargarNoticias();
    const nueva = {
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
    data.noticias.push(nueva);
    data.ultimaActualizacion = new Date().toISOString();
    data.totalNoticias = data.noticias.length;
    guardarNoticias(data);
    res.status(201).json({ exito: true, datos: { noticia: nueva } });
});

app.put('/api/noticias/:id', (req, res) => {
    const data = cargarNoticias();
    const idx = data.noticias.findIndex(n => n.id === req.params.id);
    if (idx === -1) return res.status(404).json({ exito: false, error: 'No encontrada' });
    ['titulo','resumen','contenido','categoria','imagen','destacada'].forEach(c => {
        if (req.body[c] !== undefined) data.noticias[idx][c] = req.body[c];
    });
    if (req.body.destacada === true) {
        data.noticias.forEach((n, i) => { if (i !== idx) n.destacada = false; });
    }
    data.ultimaActualizacion = new Date().toISOString();
    guardarNoticias(data);
    res.json({ exito: true, datos: { noticia: data.noticias[idx] } });
});

app.get('/api/health', (req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

app.listen(PORT, () => {
    console.log(`🚀 API corriendo en http://localhost:${PORT}`);
});
