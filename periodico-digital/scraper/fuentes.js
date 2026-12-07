module.exports = {
    fuentes: [
        { nombre: 'BBC Mundo', rss: 'http://feeds.bbci.co.uk/mundo/index.xml', activo: true },
        { nombre: 'El País', rss: 'https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/internacional/portada', activo: true },
        { nombre: 'Deutsche Welle', rss: 'https://rss.dw.com/rdf/rss-sp-all', activo: true },
        { nombre: 'France 24', rss: 'https://www.france24.com/es/rss', activo: true },
        { nombre: 'Clarín', rss: 'https://www.clarin.com/rss/lo-ultimo/', activo: true },
        { nombre: 'Euronews', rss: 'https://www.euronews.com/rss?level=theme&name=news', activo: true },
        { nombre: 'El Mundo', rss: 'https://e00-elmundo.uecdn.es/rss/portada.xml', activo: true }
    ],
    config: {
        maxNoticiasPorFuente: 30,
        timeout: 15000
    }
};
