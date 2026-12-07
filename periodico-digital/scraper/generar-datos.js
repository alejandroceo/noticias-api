const fs = require('fs');
const path = require('path');

const RUTA_NOTICIAS = path.join(__dirname, '..', 'api', 'data', 'noticias.json');

const categorias = ['politica', 'economia', 'deportes', 'tecnologia', 'cultura'];
const fuentes = ['Reuters', 'AP News', 'EFE', 'BBC', 'El País'];

const titulos = [
    'Nuevo acuerdo climático alcanza consenso histórico en la cumbre mundial',
    'Los mercados financieros registran alza récord en el trimestre',
    'Equipo nacional clasifica a la final del campeonato continental',
    'Inteligencia artificial revoluciona el sector de la salud',
    'Festival internacional de cine anuncia su programación anual',
    'Reforma educativa busca modernizar el sistema de enseñanza',
    'Crisis energética impulsa inversión en energías renovables',
    'Atleta rompe récord mundial en competencia de atletismo',
    'Nueva startup tecnológica recibe financiación millonaria',
    'Exposición de arte contemporáneo atrae miles de visitantes',
    'Debate parlamentario sobre nuevas leyes de transparencia',
    'Inflación global muestra señales de estabilización',
    'Torneo de tenis enfrenta a los mejores jugadores del mundo',
    'Avances en computación cuántica abren nuevas posibilidades',
    'Obra literaria gana el premio más prestigioso del año',
    'Elecciones municipales: resultados y análisis de la jornada',
    'Sector inmobiliario experimenta crecimiento sostenido',
    'Campeonato de fútbol femenino bate récord de audiencia',
    'Redes sociales implementan nuevas políticas de privacidad',
    'Museo nacional inaugura colección de arte prehispánico',
    'Cumbre económica define nuevas estrategias para 2027',
    'Descubrimiento arqueológico reescribe la historia antigua',
    'Lanzamiento espacial marca hito en la exploración planetaria',
    'Revolución en transporte urbano con vehículos eléctricos',
    'Festival de música reúne a artistas de 30 países',
    'Avances médicos prometen tratamiento contra enfermedades raras',
    'Debate sobre regulación de criptomonedas en el congreso',
    'Competencia de robótica estudiantil gana reconocimiento internacional',
    'Nueva política ambiental busca reducir emisiones en un 40%',
    'Industria del entretenimiento reporta crecimiento récord'
];

function generarId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

// Cargar noticias existentes
let datosExistentes = { noticias: [], ultimaActualizacion: null };
try {
    if (fs.existsSync(RUTA_NOTICIAS)) {
        datosExistentes = JSON.parse(fs.readFileSync(RUTA_NOTICIAS, 'utf8'));
    }
} catch (e) {
    console.log('No hay datos existentes, creando desde cero');
}

// Solo generar si no hay noticias o hay muy pocas
if (datosExistentes.noticias.length < 10) {
    console.log(`📝 Generando ${titulos.length} noticias de prueba...`);
    
    const nuevasNoticias = titulos.map((titulo, index) => ({
        id: generarId() + index,
        titulo: titulo,
        resumen: `Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.`,
        contenido: `Contenido completo de la noticia: ${titulo}. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.`,
        categoria: categorias[index % categorias.length],
        imagen: `https://picsum.photos/seed/noticia${index}/800/400`,
        fuente: fuentes[index % fuentes.length],
        url: `#noticia-${index + 1}`,
        fecha: new Date(Date.now() - index * 3600000).toISOString(),
        destacada: index === 0,
        scrapeada: false
    }));

    const datos = {
        noticias: nuevasNoticias,
        ultimaActualizacion: new Date().toISOString(),
        totalNoticias: nuevasNoticias.length,
        nuevasEstaEjecucion: nuevasNoticias.length
    };

    fs.writeFileSync(RUTA_NOTICIAS, JSON.stringify(datos, null, 2), 'utf8');
    console.log(`✅ ${nuevasNoticias.length} noticias generadas en api/data/noticias.json`);
} else {
    console.log(`✓ Ya hay ${datosExistentes.noticias.length} noticias, no se generan más`);
}
