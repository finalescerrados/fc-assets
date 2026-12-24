/*! finalescerrados.com · fc-cl.js · fc-assets v10.66 · bloques propios de las fichas /p/cl-.
   Bloque 1 (2026-12-23): los relacionados son concursos abiertos del mismo género a los que el visitante se puede presentar.
   Bloque 1 (2026-12-23, v10.61): en fichas cerradas, botón «Avisame si vuelve a abrir» dentro del recuadro #fc-siguen.
   Bloque 0 (2026-12-23, v10.66): las fichas viejas (2021 a principios de 2026) quedan con los mismos datos que las nuevas.
   Bloque 2 (2026-12-23): sin popup de convocatoria cerrada; la etiqueta "Cerrado" baja al recuadro de concursos abiertos.
   Bloque 4 (2026-11-30): botón "Preparar mi envío". Cada sentencia ejecutable va en su propio try/catch: si un bloque falla, los demás siguen corriendo. */

// Botón con la estética de los del recuadro de datos (tema y noncritical.css), claro y oscuro. Lo usan «Preparar mi envío»
// (#fc-envio-cta) y «Avisame si vuelve a abrir» (#fc-edicion-cta).
function fcClCssBoton() {
  if (document.getElementById('fc-envio-cta-css')) return;
  var st = document.createElement('style'), b = ':is(#fc-envio-cta,#fc-edicion-cta) button';
  st.id = 'fc-envio-cta-css';
  st.textContent =
    '#fc-envio-cta{margin:-6px 0 15px}#fc-edicion-cta{margin:0 0 1.2em}#fc-edicion-cta p{margin:0 0 .6em}' +
    b + '{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;background:#fff;color:#a80000;' +
    'border:1px solid #a80000;border-radius:6px;padding:9px 12px;font:700 11px/1.2 "Open Sans",sans-serif;text-transform:uppercase;' +
    'letter-spacing:.4px;cursor:pointer;-webkit-appearance:none;appearance:none;box-shadow:0 2px 8px rgba(0,0,0,.03);transition:background .15s,color .15s}' +
    b + ' i{font-size:14px;color:inherit}' +
    '#fc-edicion-cta button{background:transparent;box-shadow:none}' +   // va dentro del recuadro gris: deja ver su fondo
    b + ':hover,#fc-envio-cta button[aria-expanded="true"]{background:#a80000;color:#fff}' +
    'body.dark-mode ' + b + '{background:#262626;color:#ff4d4d;border-color:#ff4d4d55}body.dark-mode #fc-edicion-cta button{background:transparent}' +
    'body.dark-mode ' + b + ':hover,body.dark-mode #fc-envio-cta button[aria-expanded="true"]{background:#2f2f2f;color:#ff6666}';
  document.head.appendChild(st);
}

/* ── bloque 0 · FICHAS VIEJAS ──
   Antes el botón «Agendar» era un enlace a Google Calendar con el cierre en la dirección (dates=AAAAMMDD). Se le ponen la clase y
   el data-fecha del botón actual: de ahí leen el cierre los bloques de abajo y los favoritos (fc-core.js, extraerFechaDeHTML). */
try {
(function () {
  if (location.pathname.indexOf('/p/cl-') === -1 || document.querySelector('.link-agendar')) return;
  var a = document.querySelector('.entry-content a[href*="calendar/render"][href*="dates="]');
  var m = a && /[?&]dates=(\d{4})(\d{2})(\d{2})/.exec(a.getAttribute('href'));
  if (!m) return;
  a.classList.add('link-agendar');
  a.setAttribute('data-fecha', m[3] + '/' + m[2] + '/' + m[1]);
})();
} catch (e) { console.error('[fc-cl.js bloque 0]', e); }

/* ── bloque 1/3 · PÁGINAS RELACIONADAS (p/cl-) ── */
//
// ====== PÁGINAS RELACIONADAS (p/cl-) ======
try {
(function() {
  'use strict';
  var url = window.location.href;
  if (url.indexOf('/p/cl-') === -1) return;

  var pais = '';
  var genero = '';
  var generoCompleto = '';

  // Tabla de datos: .recuadro-concurso; en las fichas de 2021 y parte de 2022, .recuadro
  var rows = document.querySelectorAll('.recuadro-concurso table tr, .entry-content .recuadro table tr');
  rows.forEach(function(tr) {
    var tds = tr.querySelectorAll('td');
    if (tds.length < 2) return;
    var icon = tds[0].querySelector('i');
    if (!icon) return;
    var cls = icon.className;
    var val = tds[1].textContent.trim().toLowerCase();
    if (cls.indexOf('fa-map-marker') !== -1) pais = val.split(/[,(]/)[0].trim();
    if (cls.indexOf('fa-tags') !== -1) { generoCompleto = val; genero = val.split(/[,(]/)[0].trim(); }
  });

  // Algunas de 2022 no tienen tabla: ícono, dato y salto de línea
  function datoSuelto(clase) {
    var n = document.querySelector('.entry-content i.' + clase), t = '';
    while (n && (n = n.nextSibling) && n.nodeName !== 'BR') t += n.textContent;
    return t.trim().toLowerCase();
  }
  if (!pais && !genero) {
    pais = datoSuelto('fa-map-marker-alt').split(/[,(]/)[0].trim();
    generoCompleto = datoSuelto('fa-tags');
    genero = generoCompleto.split(/[,(]/)[0].trim();
  }

  if (!pais && !genero) return;

  var blogUrl = 'https://www.finalescerrados.com';
  var currentUrl = url.split('?')[0].replace(/\/$/, '');
  var iconos = ['fa-trophy','fa-award','fa-medal','fa-star','fa-crown','fa-feather-alt','fa-pen-nib','fa-scroll'];

  function renderizar(items) {
    if (items.length === 0) return;

    var section = document.createElement('div');
    section.className = 'related-posts';
    var heading = document.createElement('h3');
    heading.className = 'related-posts-title';
    heading.textContent = 'Concursos relacionados';
    section.appendChild(heading);

    var grid = document.createElement('div');
    grid.className = 'related-posts-container';

    items.forEach(function(item) {
      var card = document.createElement('a');
      card.href = item.url;
      card.className = 'related-post-card related-post-card--noimg';

      var content = document.createElement('div');
      content.className = 'related-post-content';

      var iconEl = document.createElement('span');
      iconEl.className = 'related-post-icon';
      var icono = iconos[Math.floor(Math.random() * iconos.length)];
      iconEl.innerHTML = '<i class="fas ' + icono + '"></i>';
      content.appendChild(iconEl);

      var title = document.createElement('h4');
      title.className = 'related-post-title';
      title.textContent = item.title;
      content.appendChild(title);

      if (item.nota) {
        var nota = document.createElement('span');
        nota.style.cssText = 'display:block;margin-top:6px;font-size:12px;line-height:18px;text-align:center;opacity:.8';
        nota.textContent = item.nota;
        content.appendChild(nota);
      }

      card.appendChild(content);
      grid.appendChild(card);
    });

    section.appendChild(grid);

    var adBeforeRelated = document.createElement('div');
    adBeforeRelated.style.cssText = 'margin: 20px 0; text-align: center; overflow: hidden;';
    adBeforeRelated.classList.add('ad-reservado');
    adBeforeRelated.innerHTML = '<ins class="adsbygoogle"'
      + ' style="display:block; text-align:center;"'
      + ' data-ad-layout="in-article"'
      + ' data-ad-format="fluid"'
      + ' data-ad-client="ca-pub-7776262814765753"'
      + ' data-ad-slot="8986089529"></ins>';
    idle(function() {
        var share = document.querySelector('.post-share');
        if (share && share.parentNode) {
            share.parentNode.insertBefore(adBeforeRelated, share.nextSibling);
            window.FC.pushAd(adBeforeRelated.querySelector('ins.adsbygoogle'));
            share.parentNode.insertBefore(section, adBeforeRelated.nextSibling);
        } else {
            var container = document.querySelector('.entry-container');
            if (container) {
                container.appendChild(adBeforeRelated);
                window.FC.pushAd(adBeforeRelated.querySelector('ins.adsbygoogle'));
                container.appendChild(section);
            }
        }
    });
  }

  // ── Concursos abiertos: los publica fxRelacionados.py en /envio/cl-abiertos.json (Worker, KV) ──
  // Fila: [ficha sin "cl-", nombre, cierre aammdd, géneros, país, quiénes ('' = cualquiera; 'ES,MX' = solo esos países)]
  // Mismas letras y mismo orden que GENEROS en fxRelacionados.py: si cambian ahí, cambiarlas acá.
  var RE_GENEROS = [
    ['m', /microrr|microcuent|microfic|minific|nanorr/], ['c', /cuento|relato|narrativ|narracion|prosa|ficcion/],
    ['p', /poe[mst]|haiku|soneto|verso|aforismo|liric/], ['n', /novel/], ['e', /ensay|investig|monograf|tesis/],
    ['t', /teatr|dramat|guion|monologo/], ['k', /comic|album|ilustra|historieta|manga|grafic/], ['i', /infantil|juvenil|\blij\b/],
    ['a', /\bcarta|epistol/], ['r', /periodis|cronica|reportaje|articulo/], ['b', /biograf|testimoni|memoria/], ['o', /publicad|editad/]
  ];
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  function plano(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }

  function letras(texto) {
    var t = plano(texto), pos = [];
    var sinMicro = t.replace(/microrrelat/g, '___________');   // «microrrelato» no cuenta como relato
    RE_GENEROS.forEach(function (g, i) { var k = (g[0] === 'c' ? sinMicro : t).search(g[1]); if (k !== -1) pos.push([k, i, g[0]]); });
    pos.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    return (/\btodos\b/.test(t) ? '*' : '') + pos.map(function (x) { return x[2]; }).join('');
  }

  function fechaDe(f) { return new Date(2000 + +f.slice(0, 2), +f.slice(2, 4) - 1, +f.slice(4, 6), 23, 59); }

  // País de quien lee, como en los listados (fc-listados.js): lo guardado en la sesión o /cdn-cgi/trace de Cloudflare.
  // Si no se sabe, '' (entonces no se recomiendan los que son para un solo país).
  function paisVisitante() {
    var c = window.FC_COUNTRY || '';
    if (!c) { try { c = sessionStorage.getItem('fc_pais') || ''; } catch (e) {} }
    if (c) return Promise.resolve(c.toUpperCase());
    return fetch('/cdn-cgi/trace', { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (t) {
        var m = /^loc=([A-Z]{2})$/m.exec(t);
        if (!m) return '';
        try { sessionStorage.setItem('fc_pais', m[1]); } catch (e) {}
        return m[1];
      })
      .catch(function () { return ''; });
  }

  function elegir(datos, visitante) {
    var mias = letras(generoCompleto), principal = mias.replace('*', '').charAt(0);
    var miFicha = location.pathname.replace(/^\/p\/cl-|\.html$/g, '');
    var miPais = plano(pais), limite = Date.now() + 86400000;   // no los que cierran hoy
    var lista = [];
    datos.c.forEach(function (c, i) {
      if (c[0] === miFicha || fechaDe(c[2]) < limite) return;
      if (c[5] && c[5].split(',').indexOf(visitante) === -1) return;   // es para otro país (o no se sabe el del visitante)
      var p = 0, g = c[3];
      if (principal && g.charAt(0) === principal) p = 6;               // mismo género principal
      else if (principal && g.indexOf(principal) !== -1) p = 4;
      else if (mias.replace('*', '').split('').some(function (l) { return g.indexOf(l) !== -1; })) p = 3;
      else if (g.indexOf('*') !== -1 || !principal) p = 2;             // acepta cualquier género, o la ficha no dice cuál
      else if ((principal === 'm' && g.indexOf('c') !== -1) || (principal === 'c' && g.indexOf('m') !== -1)) p = 2;
      if (!p) return;
      if (miPais && c[4] === miPais) p += 1;
      if (c[5]) p += 1;                                                // pensado para el país de quien lee
      lista.push([p, i, c]);                                           // i: del más popular al menos popular
    });
    lista.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; });
    return lista.map(function (x) {
      var f = fechaDe(x[2][2]);
      return { title: x[2][1], url: '/p/cl-' + x[2][0] + '.html',
               nota: 'Cierra el ' + f.getDate() + ' de ' + MESES[f.getMonth()] + (f.getFullYear() !== new Date().getFullYear() ? ' de ' + f.getFullYear() : '') };
    });
  }

  // Ficha cerrada: el lugar se reserva apenas carga este archivo, para que el texto de abajo no se mueva después
  function reservar() {
    var ag = document.querySelector('.link-agendar[data-fecha]');
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(ag ? ag.getAttribute('data-fecha') : '');
    var ref = document.querySelector('.entry-content .resultado-concurso') || document.querySelector('.entry-content .recuadro-concurso')
      || (ag && ag.closest('.recuadro')), reglas = ref ? null : document.querySelector('.entry-content #reglas');   // sin tabla: antes de las bases
    var cierre = m && new Date(+m[3], +m[2] - 1, +m[1], 23, 59);
    if (!m || !(ref || reglas) || cierre >= new Date()) return null;
    // Misma familia que «Edición más reciente» y «Ediciones anteriores» (.alert-neutro): márgenes en noncritical.css
    var caja = document.createElement('div');
    caja.id = 'fc-siguen';
    caja.className = 'alert alert-neutro fc-siguen';
    window.FC = window.FC || {};
    window.FC.fichaCerrada = true;   // fc-concursos.js: textos de los avisos
    // Con «Edición más reciente» o «Plazo extendido» arriba ya hay adónde ir: no se ofrece el aviso. Tampoco si cerró hace más de tres
    // años y medio: en la base, el 98 % de los concursos que volvieron lo hicieron antes (entran los bienales y los trienales).
    var conAviso = !document.querySelector('.fc-edicion-vigente') && Date.now() - cierre < 1278 * 86400000;
    caja.innerHTML = conAviso
      ? '<h4>Este concurso ya cerró</h4><div id="fc-edicion-cta"></div><h4>Estos siguen abiertos</h4>'
      : '<h4>Este concurso ya cerró. Estos siguen abiertos</h4>';
    if (ref) ref.parentNode.insertBefore(caja, ref.nextSibling); else reglas.parentNode.insertBefore(caja, reglas);
    var conFecha = conAviso && !!document.querySelector('.fc-ediciones-anteriores .fc-cuando');
    if (conAviso) avisoEdicion(caja.querySelector('#fc-edicion-cta'));
    caja.style.minHeight = (conFecha ? 490 : conAviso ? 430 : 320) + 'px';   // lugar reservado hasta que llegue la lista
    return caja;
  }

  // «Avisame si vuelve a abrir»: guarda el concurso en favoritos y ofrece los avisos (fcSync.avisarEdicion)
  function avisoEdicion(cta) {
    fcClCssBoton();
    // «¿Cuándo vuelve a abrir?» lo escribe ConcursosVincularEdiciones.py al pie, en «Ediciones anteriores»: se muestra acá
    var p = document.querySelector('.fc-ediciones-anteriores .fc-cuando'), cuando = p ? p.innerHTML + ' ' : '';
    if (p) p.remove();
    function id() { return typeof obtenerPageIdActual === 'function' ? obtenerPageIdActual() : null; }
    function guardado() { try { return !!id() && getEstado(id()) > 0; } catch (e) { return false; } }
    function pintar() {
      var esta = guardado(), avisa = false;
      try { avisa = esta && window.fcSync.avisaResultados(); } catch (e) {}
      var html = avisa
        ? '<p>' + cuando + '✓ Está en <a href="/p/mis-concursos-favoritos.html">tu lista</a>: si vuelve a abrir, te avisamos.</p>'
        : '<p>' + cuando + (esta ? 'Está en tu lista. Activá los avisos y te contamos si vuelve a abrir.' : 'Si vuelve a abrir, te avisamos.') + '</p>'
          + '<button type="button"><i class="fa-solid fa-bell" aria-hidden="true"></i> ' + (esta ? 'Activar avisos' : 'Avisame si vuelve a abrir') + '</button>';
      if (cta.getAttribute('data-html') !== html) { cta.innerHTML = html; cta.setAttribute('data-html', html); }
    }
    cta.addEventListener('click', function (ev) {
      if (!ev.target.closest('button') || !id()) return;
      var guardar = function () { if (!guardado()) toggleFavIndividual(id()); };
      if (window.fcSync && window.fcSync.avisarEdicion) window.fcSync.avisarEdicion(guardar); else guardar();
      pintar();
    });
    ['fc-fav-estado', 'fc-avisos-pintado', 'fc-sync-vinculado', 'load'].forEach(function (e) { window.addEventListener(e, pintar); });
    pintar();
  }

  function llenar(caja, items, datos) {
    var ul = document.createElement('ul');   // mismo formato que «Ediciones anteriores» (ConcursosVincularEdiciones.html_bloque)
    items.forEach(function (it) {
      var li = document.createElement('li'), a = document.createElement('a');
      a.href = it.url; a.textContent = it.title;
      li.appendChild(a);
      var s = document.createElement('small');
      s.textContent = '(' + it.nota.charAt(0).toLowerCase() + it.nota.slice(1) + ')';
      li.appendChild(document.createTextNode(' '));
      li.appendChild(s);
      ul.appendChild(li);
    });
    caja.appendChild(ul);
    caja.style.minHeight = '';
    var g = datos.g && datos.g[letras(generoCompleto).replace('*', '').charAt(0)];
    var t = document.createElement('a');
    t.href = g ? '/p/' + g[1] + '.html' : '/p/concursos.html';
    t.textContent = g ? 'Ver todos los de ' + g[0] : 'Ver todos los concursos abiertos';
    caja.appendChild(t);
  }

  // Si la lista no está (o quedó vieja), el buscador de Blogger de siempre, ahora sin los cerrados
  function porBuscador() {
    var cbName = '_prel_cb_' + Date.now();
    var feedSrc = blogUrl + '/feeds/pages/summary?alt=json-in-script&max-results=50&q=' + encodeURIComponent(pais || genero) + '&callback=' + cbName;

    window[cbName] = function() {
      var json = arguments[0];
      delete window[cbName];
      var s = document.getElementById(cbName);
      if (s) s.parentNode.removeChild(s);
      if (!json || !json.feed || !json.feed.entry) return;

      var scored = [];
      json.feed.entry.forEach(function(entry) {
        var entryUrl = '';
        for (var i = 0; i < entry.link.length; i++) {
          if (entry.link[i].rel === 'alternate') { entryUrl = entry.link[i].href; break; }
        }
        if (!entryUrl) return;
        if (entryUrl.indexOf('/p/cl-') === -1) return;
        if (entryUrl.split('?')[0].replace(/\/$/, '') === currentUrl) return;
        if (/\s·\s(?:Ganadores|Resultado)$/.test(entry.title.$t)) return;                     // ya tiene resultado
        var fc = /Cierra\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/i.exec(entry.title.$t);
        if (!fc || new Date(+fc[3], +fc[2] - 1, +fc[1], 23, 59) < new Date()) return;           // cerrado o sin fecha

        var score = 0;
        var txt = entry.title.$t.toLowerCase();
        if (pais   && txt.indexOf(pais)   !== -1) score += 2;
        if (genero && txt.indexOf(genero) !== -1) score += 2;
        if (score === 0) score = 1;

        scored.push({ title: entry.title.$t, url: entryUrl, score: score });
      });

      scored.sort(function(a, b) { return b.score - a.score; });
      renderizar(scored.slice(0, 3));
    };

    var sc = document.createElement('script');
    sc.id = cbName;
    sc.fetchPriority = 'low'; // contenido debajo del fold, no crítico para el primer render
    sc.src = feedSrc;
    sc.async = true;
    sc.onerror = function() { delete window[cbName]; };
    idle(function () { document.body.appendChild(sc); });
  }

  var caja = reservar();
  function sinLista() {   // sin recomendados: queda solo el aviso, si corresponde
    if (caja && caja.querySelector('#fc-edicion-cta')) { caja.lastElementChild.remove(); caja.style.minHeight = ''; }
    else if (caja) caja.remove();
    porBuscador();
  }
  if (!window.fetch) { sinLista(); return; }
  Promise.all([
    fetch('/envio/cl-abiertos.json', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }),
    paisVisitante()
  ])
    .then(function (res) {
      var datos = res[0];
      var items = datos && datos.v === 1 && datos.c ? elegir(datos, res[1]) : [];
      if (items.length < 3) { sinLista(); return; }
      if (caja) { llenar(caja, items.slice(0, 3), datos); items = items.slice(3); }
      renderizar(items.slice(0, 3));
    })
    .catch(function (e) { console.warn('[fc-cl.js] relacionados:', e); if (!document.querySelector('.related-posts')) sinLista(); });
})();
} catch (e) { console.error('[fc-cl.js bloque 1]', e); }
//

/* ── bloque 2/3 · (function() { ── */
//
try {
(function() {

  if (window.location.pathname.indexOf('/p/cl-') === -1) return;

  // La etiqueta "Cerrado" lleva al recuadro de concursos abiertos (bloque 1). Si no está, va a la lista completa.
  // El enlace es interno (#fc-siguen) para que AdSense no abra un anuncio a pantalla completa en el medio.
  function irAAbiertos(e) {
    var caja = document.getElementById('fc-siguen');
    e.preventDefault();
    if (!caja) { window.location.href = '/p/concursos.html'; return; }
    var quieto = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    caja.setAttribute('tabindex', '-1');
    caja.style.outline = 'none';
    caja.focus({ preventScroll: true });
    caja.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'center' });
  }

  function initBadge(link) {
    var fechaStr = link.getAttribute('data-fecha');
    if (!fechaStr) return;
    if (link.getAttribute('data-badge') === 'ok') return;

    var partes = fechaStr.split('/');
    if (partes.length !== 3) return;

    var dia = parseInt(partes[0], 10);
    var mes = parseInt(partes[1], 10) - 1;
    var anio = parseInt(partes[2], 10);

    var fechaCierre = new Date(anio, mes, dia, 23, 59, 59);
    var hoy = new Date();

    var td = link.closest('td') ? link.parentNode.nextElementSibling : link.parentNode;
    if (!td) return;

    var badge = document.createElement(hoy > fechaCierre ? 'a' : 'span');
    badge.id = 'fav-badge-widget';
    badge.className = 'fav-badge';

    var dotBase = 'display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;';

    if (hoy > fechaCierre) {
      badge.className += ' fav-badge--warn';
      badge.style.cssText = 'display:inline-block;font-size:11px;font-weight:600;padding:1px 7px;border-radius:99px;margin-left:10px;vertical-align:middle;background:#c0392b;border:1px solid #e74c3c;color:#fff !important;text-decoration:none;';
      badge.innerHTML = "<span style='" + dotBase + "background:#b45f06;'></span>Cerrado";
      badge.href = '#fc-siguen';
      badge.setAttribute('data-google-vignette', 'false');
      badge.setAttribute('aria-label', 'Convocatoria cerrada, ver concursos abiertos');
      badge.addEventListener('click', irAAbiertos);

      td.insertBefore(badge, td.contains(link) ? link.nextSibling : null);   // sin tabla, al lado de la fecha
      link.setAttribute('data-badge', 'ok');

    } else {
      badge.className += ' fav-badge--ok';
      badge.style.cssText = 'display:inline-block;font-size:11px;font-weight:600;padding:1px 7px;border-radius:99px;margin-left:10px;vertical-align:middle;background:#e6f4ea;color:#1e7e34;';
      badge.innerHTML = "<span style='" + dotBase + "background:#1e7e34;'></span>Activo";
      td.insertBefore(badge, td.contains(link) ? link.nextSibling : null);   // sin tabla, al lado de la fecha
      link.setAttribute('data-badge', 'ok');
    }
  }

  // Una sola inicialización: si el enlace ya está en el HTML (lo normal en las fichas)
  // no se observa el DOM; si no, se observa hasta que aparezca y se desconecta.
  var badgeLanzado = false;
  function lanzarBadge(link) {
      if (badgeLanzado) return;
      badgeLanzado = true;
      idle(function() { initBadge(link); });
  }
  var linkInicial = document.querySelector('.link-agendar');
  if (linkInicial) {
      lanzarBadge(linkInicial);
  } else {
      var observer = new MutationObserver(function() {
          var link = document.querySelector('.link-agendar');
          if (link && !link.hasAttribute('data-badge')) {
              observer.disconnect();
              lanzarBadge(link);
          }
      });
      observer.observe(document.body, { childList: true, subtree: true });
  }

})();
} catch (e) { console.error('[fc-cl.js bloque 2]', e); }
//

/* ── bloque 3/3 · (function() { ── */
//
try {
(function() {
  // Solo en páginas /p/cl-
  if (window.location.pathname.indexOf('/p/cl-') === -1) return;

  function insertarAnuncio() {
    var content = document.querySelector('.entry-content');
    if (!content) return;

    // Intentar localizar el recuadro de concurso
    // El anuncio va siempre justo después de la tabla de detalles (div.recuadro-concurso); si la ficha tiene
    // RESULTADO, el resultado queda debajo del anuncio (los <br /> que traen las fichas viejas delante del
    // resultado los oculta noncritical.css).
    var recuadro = content.querySelector('div.recuadro-concurso');
    if (recuadro) {
      // Si existe, lo usamos como referencia
      insertarDespuesDe(recuadro);
      return;
    }

    // Fallback: buscar la tabla y luego BASES (comportamiento anterior)
    var tabla = content.querySelector('table');
    if (!tabla) return;

    // Contar palabras fuera de la tabla (mismo criterio)
    var textoTotal = content.textContent.trim();
    var textoTabla = tabla.textContent.trim();
    var textoPost = textoTotal.replace(textoTabla, '').trim();
    var palabras = textoPost.split(/\s+/).filter(Boolean).length;
    if (palabras < 150) return;

    // Buscar encabezado BASES
    var basesH2 = null;
    var headings = content.querySelectorAll('h2, h3, h4, h5, h6');
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].textContent.trim().toUpperCase() === 'BASES') {
        basesH2 = headings[i];
        break;
      }
    }

    var referencia = basesH2 || tabla;
    insertarDespuesDe(referencia);
  }

  function insertarDespuesDe(referencia) {
    if (!referencia) return;

    var adWrapper = document.createElement('div');
    adWrapper.style.cssText = 'margin: 20px 0; text-align: center; overflow: hidden;';
    adWrapper.classList.add('ad-reservado');
    adWrapper.innerHTML = '<ins class="adsbygoogle"'
      + ' style="display:block; text-align:center;"'
      + ' data-ad-layout="in-article"'
      + ' data-ad-format="fluid"'
      + ' data-ad-client="ca-pub-7776262814765753"'
      + ' data-ad-slot="3366988807"></ins>';

    // Insertar después de la referencia
    referencia.parentNode.insertBefore(adWrapper, referencia.nextSibling);

    // Delegar la carga al IntersectionObserver
    if (window.adObserver) {
      var nuevaIns = adWrapper.querySelector('ins.adsbygoogle');
      if (nuevaIns) window.adObserver.observe(nuevaIns);
    } else {
      window.FC.pushAd(adWrapper.querySelector('ins.adsbygoogle'));
    }
  }

  var DELAY = 500;

  if (document.readyState === 'complete') {
    setTimeout(insertarAnuncio, DELAY);
  } else {
    window.addEventListener('load', function() {
      setTimeout(insertarAnuncio, DELAY);
    });
  }
})();
} catch (e) { console.error('[fc-cl.js bloque 3]', e); }
//

/* ── bloque 4 · PREPARAR MI ENVÍO (2026-11-30) ──
   Si la ficha tiene guía (la arma fxEnvio.py y la sirve el Worker v42 en /envio/<slug>.json) y el concurso
   no cerró, muestra el botón debajo del recuadro de datos. El panel (fc-envio.js) se baja recién al tocarlo. */
try {
(function () {
  'use strict';
  var m = location.pathname.match(/^\/p\/(cl-[a-z0-9_-]+)\.html$/);
  if (!m) return;
  var slug = m[1];
  var miSrc = (document.currentScript && document.currentScript.src) || '';
  var srcPanel = miSrc ? miSrc.replace(/fc-cl(\.min)?\.js(\?.*)?$/, 'fc-envio$1.js') : '';
  if (!srcPanel || srcPanel === miSrc) return;

  var ag = document.querySelector('.link-agendar[data-fecha]');
  var fecha = ag ? ag.getAttribute('data-fecha') : '';
  var fm = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(fecha || '');
  if (fm && new Date(+fm[3], +fm[2] - 1, +fm[1], 23, 59) < new Date()) return;   // concurso cerrado

  function nombreConcurso() {
    if (ag && ag.getAttribute('data-nombre')) return ag.getAttribute('data-nombre');
    var h1 = document.querySelector('h1');
    var t = (h1 && h1.textContent.trim()) || document.title;
    return t.split(' · ')[0].split(' | ')[0].trim();
  }

  function mostrarBoton(guia) {
    var ref = document.querySelector('.recuadro-concurso');
    if (!ref || document.getElementById('fc-envio-cta')) return;
    fcClCssBoton();
    var cta = document.createElement('div');
    cta.id = 'fc-envio-cta';
    cta.innerHTML = '<button type="button" aria-expanded="false"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i> Preparar mi envío</button>';
    ref.parentNode.insertBefore(cta, ref.nextSibling);
    var panel = null;
    var boton = cta.querySelector('button');
    boton.addEventListener('click', function () {
      if (panel) { panel.hidden = !panel.hidden; boton.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true'); return; }
      boton.setAttribute('aria-expanded', 'true');
      panel = document.createElement('div');
      panel.className = 'fc-envio';
      panel.textContent = 'Cargando…';
      cta.parentNode.insertBefore(panel, cta.nextSibling);
      var info = { nombre: nombreConcurso(), fecha: fecha,
                   pageId: typeof obtenerPageIdActual === 'function' ? (obtenerPageIdActual() || '') : '' };
      var abrir = function () {
        try { window.fcEnvio.render(guia, slug, panel, info); }
        catch (e) { panel.textContent = 'No se pudo abrir la guía. Revisá las bases más abajo.'; console.error('[fc-envio]', e); }
      };
      if (window.fcEnvio) { abrir(); return; }
      var sc = document.createElement('script');
      sc.src = srcPanel;
      sc.onload = abrir;
      sc.onerror = function () { panel.textContent = 'No se pudo cargar la guía. Revisá las bases más abajo.'; };
      document.body.appendChild(sc);
    });
  }

  var pedir = function () {
    fetch('/envio/' + slug + '.json', { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (g) { if (g && g.v === 1 && !g.vacio) mostrarBoton(g); })
      .catch(function () {});
  };
  if (typeof idle === 'function') idle(pedir); else setTimeout(pedir, 1500);
})();
} catch (e) { console.error('[fc-cl.js bloque 4]', e); }
//

/* ── clics que llegaron antes de que cargara este archivo (los guarda el stub inline del tema) ── */
if (window.fcFlushQ) { try { window.fcFlushQ(); } catch (e) { console.error(e); } }
