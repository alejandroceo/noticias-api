module.exports = {
    fuentes: [
        {
            nombre: 'BBC Mundo',
            rss: 'http://feeds.bbci.co.uk/mundo/index.xml',
            categoria: 'general',
            activo: true
        },
        {
            nombre: 'El País',
            rss: 'https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/internacional/portada',
            categoria: 'politica',
            activo: true
        },
        {
            nombre: 'Deutsche Welle',
            rss: 'https://rss.dw.com/rdf/rss-sp-all',
            categoria: 'general',
            activo: true
        },
        {
            nombre: 'France 24',
            rss: 'https://www.france24.com/es/rss',
            categoria: 'general',
            activo: true
        },
        {
            nombre: 'Clarín',
            rss: 'https://www.clarin.com/rss/lo-ultimo/',
            categoria: 'general',
            activo: true
        },
        {
            nombre: 'Euronews',
            rss: 'https://www.euronews.com/rss?level=theme&name=news',
            categoria: 'general',
            activo: true
        },
        {
            nombre: 'El Mundo',
            rss: 'https://e00-elmundo.uecdn.es/rss/portada.xml',
            categoria: 'general',
            activo: true
        }
    ],
    config: {
        maxNoticiasPorFuente: 30,
        timeout: 15000
    }
};
