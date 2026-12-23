/*! finalescerrados.com · fc-cl.js · fc-assets v10.57 · bloques propios de las fichas /p/cl-.
   Bloque 1 (2026-12-23): los relacionados son concursos abiertos del mismo género a los que el visitante se puede presentar.
   Bloque 4 (2026-11-30): botón "Preparar mi envío". Cada sentencia ejecutable va en su propio try/catch: si un bloque falla, los demás siguen corriendo. */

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

  var rows = document.querySelectorAll('.recuadro-concurso table tr');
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
    var ref = document.querySelector('.entry-content .resultado-concurso') || document.querySelector('.entry-content .recuadro-concurso');
    if (!m || !ref || new Date(+m[3], +m[2] - 1, +m[1], 23, 59) >= new Date()) return null;
    var st = document.createElement('style');
    st.textContent = '#fc-siguen{margin:27px 0;padding:14px 16px;border-left:3px solid #a80000;background:rgba(127,127,127,.08);min-height:256px;box-sizing:border-box;text-align:left}'
      + '#fc-siguen b{display:block;font-size:15px;line-height:22px;margin:0 0 6px}'
      + '#fc-siguen a{color:#a80000!important;text-decoration:none!important}#fc-siguen a:hover{text-decoration:underline!important}'
      + '#fc-siguen .fc-sg{display:block;padding:8px 0;border-top:1px solid rgba(127,127,127,.25);font-size:15px;line-height:21px;font-weight:600}'
      + '#fc-siguen small{display:block;font-size:12px;line-height:18px;font-weight:400;color:#666!important}'
      + '#fc-siguen .fc-sg-t{display:inline-block;margin-top:8px;font-size:13px;line-height:24px}'
      + 'body.dark-mode #fc-siguen a{color:#ff6b6b!important}body.dark-mode #fc-siguen small{color:#aaa!important}'
      // las fichas traen un <br /> antes de la NOTA EDITORIAL: con el recuadro en el medio, sumaría un renglón de más
      + '#fc-siguen+br,#fc-siguen+br+br{display:none}';
    document.head.appendChild(st);
    var caja = document.createElement('nav');
    caja.id = 'fc-siguen';
    caja.setAttribute('aria-label', 'Concursos abiertos parecidos');
    caja.innerHTML = '<b>Este concurso ya cerró. Estos siguen abiertos:</b>';
    ref.parentNode.insertBefore(caja, ref.nextSibling);
    return caja;
  }

  function llenar(caja, items, datos) {
    items.forEach(function (it) {
      var a = document.createElement('a'), s = document.createElement('small');
      a.className = 'fc-sg'; a.href = it.url; a.textContent = it.title;
      s.textContent = it.nota; a.appendChild(s);
      caja.appendChild(a);
    });
    var g = datos.g && datos.g[letras(generoCompleto).replace('*', '').charAt(0)];
    var t = document.createElement('a');
    t.className = 'fc-sg-t';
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
  function sinLista() { if (caja) caja.remove(); porBuscador(); }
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

  var enlaces = [
    { texto: 'Todos los concursos', url: '/p/concursos.html', icono: 'fa-infinity' },
    { texto: 'Populares', url: '/p/concursos-literarios-mas-populares-hoy.html', icono: 'fa-fire' },
    { texto: 'Nuevos', url: '/p/concursos-literarios-agregados-esta.html', icono: 'fa-calendar-week' },
    { texto: 'Envío electrónico', url: '/p/concursos-literarios-que-permiten-envio.html', icono: 'fa-wifi' }
  ];

  function posicionarPopover(popover, ancla) {
    var rect = ancla.getBoundingClientRect();
    var top = rect.bottom + window.scrollY + 8;
    var left = rect.left + window.scrollX;

    // evitar que se salga por la derecha en mobile
    var maxLeft = window.scrollX + document.documentElement.clientWidth - popover.offsetWidth - 12;
    if (left > maxLeft) left = Math.max(window.scrollX + 12, maxLeft);

    popover.style.top = top + 'px';
    popover.style.left = left + 'px';
  }

  function mostrarPopover(ancla) {
    if (document.getElementById('fc-concurso-cerrado-popover')) return;

    var popover = document.createElement('div');
    popover.id = 'fc-concurso-cerrado-popover';
    popover.className = 'fc-popover-card';
    popover.setAttribute('role', 'dialog');
    popover.setAttribute('aria-label', 'Convocatoria cerrada');

    var closeBtn = document.createElement('button');
    closeBtn.className = 'fc-popover-close';
    closeBtn.innerHTML = '&times;';
    closeBtn.setAttribute('aria-label', 'Cerrar');
    closeBtn.onclick = cerrarPopover;
    popover.appendChild(closeBtn);

    var titulo = document.createElement('h3');
    titulo.className = 'fc-popover-title';
    titulo.textContent = '⏰ Convocatoria cerrada';
    popover.appendChild(titulo);

    var mensaje = document.createElement('p');
    mensaje.className = 'fc-popover-text';
    mensaje.textContent = 'Este concurso ya no acepta trabajos. Mirá otras convocatorias abiertas:';
    popover.appendChild(mensaje);

    var lista = document.createElement('ul');
    lista.className = 'fc-popover-links';
    enlaces.forEach(function(item) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = item.url;
      a.innerHTML = '<i class="fas ' + item.icono + '"></i> ' + item.texto;
      li.appendChild(a);
      lista.appendChild(li);
    });
    popover.appendChild(lista);

    document.body.appendChild(popover);
    posicionarPopover(popover, ancla);

    // listeners de cierre
	document.addEventListener('click', clickAfuera, true);
    document.addEventListener('keydown', escKey);
    window.addEventListener('resize', onReposicionarThrottled);
    window.addEventListener('scroll', onReposicionarThrottled, { passive: true });

    var reposicionarTicking = false;
    function onReposicionar() { posicionarPopover(popover, ancla); }
    function onReposicionarThrottled() {
      if (reposicionarTicking) return;
      reposicionarTicking = true;
      requestAnimationFrame(function() {
        onReposicionar();
        reposicionarTicking = false;
      });
    }
    popover._onReposicionar = onReposicionarThrottled;
  }

  function clickAfuera(e) {
    var popover = document.getElementById('fc-concurso-cerrado-popover');
    if (!popover) return;
    if (!popover.contains(e.target) && e.target.id !== 'fav-badge-widget' && !e.target.closest('#fav-badge-widget')) {
      cerrarPopover();
    }
  }

  function escKey(e) {
    if (e.key === 'Escape') cerrarPopover();
  }

  function cerrarPopover() {
    var popover = document.getElementById('fc-concurso-cerrado-popover');
    if (!popover) return;
    document.removeEventListener('click', clickAfuera, true);
    document.removeEventListener('keydown', escKey);
    window.removeEventListener('resize', popover._onReposicionar);
    window.removeEventListener('scroll', popover._onReposicionar);
    popover.remove();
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

    var td = link.parentNode.nextElementSibling;
    if (!td) return;

    var badge = document.createElement('span');
    badge.id = 'fav-badge-widget';
    badge.className = 'fav-badge';

    var dotBase = 'display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;';

    if (hoy > fechaCierre) {
      badge.className += ' fav-badge--warn';
      badge.style.cssText = 'display:inline-block;font-size:11px;font-weight:600;padding:1px 7px;border-radius:99px;margin-left:10px;vertical-align:middle;background:#c0392b;border:1px solid #e74c3c;color:#fff;cursor:pointer;';
      badge.innerHTML = "<span style='" + dotBase + "background:#b45f06;'></span>Cerrado";
      badge.setAttribute('tabindex', '0');
      badge.setAttribute('aria-label', 'Convocatoria cerrada, ver alternativas');

      td.appendChild(badge);
      link.setAttribute('data-badge', 'ok');

      badge.addEventListener('click', function(e) {
        e.stopPropagation();
        mostrarPopover(badge);
      });
      badge.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          mostrarPopover(badge);
        }
      });

      // Auto-mostrar una sola vez, con delay corto, sin bloquear lectura
      setTimeout(function() { mostrarPopover(badge); }, 4000);

    } else {
      badge.className += ' fav-badge--ok';
      badge.style.cssText = 'display:inline-block;font-size:11px;font-weight:600;padding:1px 7px;border-radius:99px;margin-left:10px;vertical-align:middle;background:#e6f4ea;color:#1e7e34;';
      badge.innerHTML = "<span style='" + dotBase + "background:#1e7e34;'></span>Activo";
      td.appendChild(badge);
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
    if (!document.getElementById('fc-envio-cta-css')) {
      // Misma estética que los botones del recuadro de datos (tema y noncritical.css), claro y oscuro
      var st = document.createElement('style');
      st.id = 'fc-envio-cta-css';
      st.textContent =
        '#fc-envio-cta{margin:-6px 0 15px}' +
        '#fc-envio-cta button{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;background:#fff;color:#a80000;' +
        'border:1px solid #a80000;border-radius:6px;padding:9px 12px;font:700 11px/1.2 "Open Sans",sans-serif;text-transform:uppercase;' +
        'letter-spacing:.4px;cursor:pointer;-webkit-appearance:none;appearance:none;box-shadow:0 2px 8px rgba(0,0,0,.03);transition:background .15s,color .15s}' +
        '#fc-envio-cta button i{font-size:14px;color:inherit}' +
        '#fc-envio-cta button:hover,#fc-envio-cta button[aria-expanded="true"]{background:#a80000;color:#fff}' +
        'body.dark-mode #fc-envio-cta button{background:#262626;color:#ff4d4d;border-color:#ff4d4d55}' +
        'body.dark-mode #fc-envio-cta button:hover,body.dark-mode #fc-envio-cta button[aria-expanded="true"]{background:#2f2f2f;color:#ff6666}';
      document.head.appendChild(st);
    }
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
