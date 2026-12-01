/*! finalescerrados.com · fc-envio.js · "Preparar mi envío" de las fichas /p/cl-.
   Lo carga fc-cl.js (bloque 4) recién cuando alguien toca el botón. La guía la arma el pipeline
   (fxEnvio.py) a partir de las bases y la sirve el Worker en /envio/<slug>.json.
   Los datos personales que se cargan acá quedan SOLO en localStorage de este navegador. */
(function () {
  'use strict';

  var LS_AUTOR = 'fc_envio_autor';          // datos del autor (todos los concursos)
  var LS_CONC = 'fc_envio_';                // + slug: título, seudónimo y casillas tildadas de ese concurso

  // ---------- utilidades ----------
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[^a-z0-9@]+/g, ' ').trim();
  }
  function val(it) { return it && it.valor ? (Array.isArray(it.valor) ? it.valor.join(', ') : String(it.valor)) : ''; }
  function medir(n, p) { if (typeof fcTrack === 'function') { try { fcTrack(n, p || {}); } catch (e) {} } }
  function toast(msg) {
    if (typeof mostrarToast === 'function') { try { mostrarToast(msg, 'success'); return; } catch (e) {} }
  }
  function copiar(texto, btn) {
    var ok = function () { var t = btn.textContent; btn.textContent = 'Copiado'; setTimeout(function () { btn.textContent = t; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(ok, function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok(); } catch (e) {}
      document.body.removeChild(ta);
    }
  }
  function descargar(nombre, texto) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
    a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ---------- estilos (solo los del panel) ----------
  function estilos() {
    if (document.getElementById('fc-envio-css')) return;
    var st = document.createElement('style'); st.id = 'fc-envio-css';
    st.textContent =
      '.fc-envio{margin:12px 0 18px;padding:14px 16px;border:1px solid #d6d6d6;border-radius:8px;text-align:left}' +
      '.fc-envio h3{margin:16px 0 8px;font-size:17px;font-weight:600}' +
      '.fc-envio h3:first-of-type{margin-top:4px}' +
      '.fc-envio .fe-cab{display:flex;justify-content:space-between;align-items:center;gap:8px}' +
      '.fc-envio .fe-cerrar{background:none;border:0;cursor:pointer;font-size:18px;padding:4px 8px;color:inherit}' +
      '.fc-envio ul.fe-lista{margin:6px 0 6px 0;padding:0}' +
      '.fc-envio ul.fe-lista li{list-style:none;margin:4px 0;display:flex;gap:8px;align-items:flex-start}' +
      '.fc-envio ul.fe-alertas li{list-style:disc;margin:4px 0 4px 20px}' +
      '.fc-envio .fe-ver{font-size:12px;white-space:nowrap;cursor:pointer;text-decoration:underline}' +
      '.fc-envio label.fe-campo{display:block;margin:6px 0}' +
      '.fc-envio label.fe-campo span{display:block;font-size:13px;opacity:.8}' +
      '.fc-envio input[type=text],.fc-envio textarea{width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #bbb;border-radius:6px;font:inherit;background:transparent;color:inherit}' +
      '.fc-envio textarea{min-height:90px}' +
      '.fc-envio .fe-bloque{border:1px dashed #c8c8c8;border-radius:6px;padding:10px 12px;margin:8px 0}' +
      '.fc-envio .fe-bloque pre{white-space:pre-wrap;font:inherit;margin:6px 0}' +
      '.fc-envio .fe-botones{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}' +
      '.fc-envio .fe-botones button,.fc-envio .fe-botones a{font-size:13px;padding:5px 10px;cursor:pointer}' +
      '.fc-envio .fe-botones a{display:inline-block;border:1px solid #bbb;border-radius:4px;text-decoration:none;color:inherit}' +
      '.fc-envio .fe-nota{font-size:13px;opacity:.85}' +
      '.fc-envio .fe-enviado{margin-top:14px;width:100%;padding:10px;font-size:15px;cursor:pointer}' +
      '.fc-envio-resaltado{background:rgba(255,152,0,.35);border-radius:2px}' +
      'body.dark-mode .fc-envio{border-color:#555}body.dark-mode .fc-envio input[type=text],body.dark-mode .fc-envio textarea{border-color:#666}';
    document.head.appendChild(st);
  }

  // ---------- hora límite en la hora local de quien mira ----------
  var HUSOS_TEXTO = [
    [/peninsular|espana|madrid|\bcet\b/, 'Europe/Madrid'], [/canarias/, 'Atlantic/Canary'],
    [/mexico|centro/, 'America/Mexico_City'], [/argentina|buenos aires/, 'America/Argentina/Buenos_Aires'],
    [/chile/, 'America/Santiago'], [/colombia|bogota/, 'America/Bogota'], [/peru|lima/, 'America/Lima'],
    [/uruguay/, 'America/Montevideo'], [/cuba/, 'America/Havana']
  ];
  function husoIana(pz) {
    if (pz.huso) { var n = norm(pz.huso); for (var i = 0; i < HUSOS_TEXTO.length; i++) if (HUSOS_TEXTO[i][0].test(n)) return HUSOS_TEXTO[i][1]; return ''; }
    return pz.huso_supuesto || '';
  }
  function offsetMin(tz, fecha) {   // minutos que el huso tz está adelantado respecto de UTC en esa fecha
    var p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(fecha).forEach(function (x) { p[x.type] = x.value; });
    return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - fecha.getTime()) / 60000;
  }
  function horaLocal(fechaDMY, hora, tz) {
    try {
      var d = fechaDMY.split('/'), h = hora.split(':');
      var guess = new Date(Date.UTC(+d[2], +d[1] - 1, +d[0], +h[0], +(h[1] || 0)));
      var real = new Date(guess.getTime() - offsetMin(tz, guess) * 60000);
      var miTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!miTz || offsetMin(miTz, real) === offsetMin(tz, real)) return '';
      return new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(real);
    } catch (e) { return ''; }
  }

  // ---------- "ver en las bases" ----------
  function verEnBases(cita) {
    var c = norm(cita).slice(0, 60);
    if (c.length < 12) return;
    var h2 = Array.prototype.find.call(document.querySelectorAll('h2'), function (x) { return /^\s*BASES\s*$/i.test(x.textContent); });
    var raiz = h2 ? h2.parentNode : (document.querySelector('.post-body, .entry-content') || document.body);
    // Las bases pueden venir en <p>, en <li> o como texto suelto con <br>: se recorren los nodos de texto
    var w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), nodos = [], partes = [], pos = 0, t;
    while ((t = w.nextNode())) {
      if (h2 && !(h2.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      if (t.parentNode.closest && t.parentNode.closest('.fc-envio, script, style')) continue;
      var n = norm(t.nodeValue);
      if (!n) continue;
      nodos.push({ nodo: t, ini: pos }); partes.push(n); pos += n.length + 1;
    }
    var todo = partes.join(' '), k = todo.indexOf(c.slice(0, 40));
    if (k < 0) { if (h2) h2.scrollIntoView({ behavior: 'smooth' }); return; }
    var desde = 0, hasta = k + norm(cita).length;
    for (var i = 0; i < nodos.length && nodos[i].ini <= k; i++) desde = i;
    var spans = [];
    for (var j = desde; j < nodos.length && nodos[j].ini < hasta; j++) {   // todos los nodos que cubre la cita
      var sp = document.createElement('span');
      sp.className = 'fc-envio-resaltado';
      nodos[j].nodo.parentNode.insertBefore(sp, nodos[j].nodo);
      sp.appendChild(nodos[j].nodo);
      spans.push(sp);
    }
    if (spans[0]) spans[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(function () {
      spans.forEach(function (sp) { if (sp.parentNode) { while (sp.firstChild) sp.parentNode.insertBefore(sp.firstChild, sp); sp.remove(); } });
    }, 3500);
    medir('envio_ver_bases', {});
  }

  // ---------- datos del autor ----------
  var CAMPOS = [
    ['nombre', 'Nombre y apellidos'], ['documento', 'Documento (DNI, pasaporte, INE…)'], ['domicilio', 'Domicilio'],
    ['ciudad', 'Ciudad, provincia y país'], ['telefono', 'Teléfono'], ['correo', 'Correo electrónico'],
    ['nacionalidad', 'Nacionalidad'], ['bio', 'Nota biográfica breve']
  ];
  var MAPA = [   // dato pedido por las bases -> campo del formulario
    [/titulo/, 'titulo'], [/seudonimo|lema/, 'seudonimo'], [/nombre|apellido/, 'nombre'],
    [/dni|documento|pasaporte|nif|nie|identific|ine\b|cedula|curp|rut\b/, 'documento'],
    [/domicilio|direccion postal|direccion\b|calle/, 'domicilio'], [/ciudad|poblacion|localidad|residencia|provincia|pais/, 'ciudad'],
    [/telefono|celular|movil/, 'telefono'], [/correo|mail|electronic/, 'correo'], [/nacionalidad/, 'nacionalidad'],
    [/bio|curricul|resena|nota|trayectoria/, 'bio']
  ];
  function datoPara(etiqueta, a, c) {
    var n = norm(etiqueta);
    for (var i = 0; i < MAPA.length; i++) if (MAPA[i][0].test(n)) {
      var k = MAPA[i][1]; return k === 'titulo' || k === 'seudonimo' ? (c[k] || '') : (a[k] || '');
    }
    return '';
  }

  // ---------- textos generados ----------
  function textoPlica(g, a, c) {
    var pedidos = g.datos_identificacion && Array.isArray(g.datos_identificacion.valor) ? g.datos_identificacion.valor : [];
    var lineas = [];
    lineas.push('Título de la obra: ' + (c.titulo || '__________'));
    if (c.seudonimo) lineas.push('Seudónimo / lema: ' + c.seudonimo);
    if (!pedidos.length) pedidos = ['Nombre y apellidos', 'Documento', 'Domicilio', 'Teléfono', 'Correo electrónico'];
    pedidos.forEach(function (p) {
      if (/titulo|seudonimo|lema/.test(norm(p))) return;
      lineas.push(p.charAt(0).toUpperCase() + p.slice(1) + ': ' + (datoPara(p, a, c) || '__________'));
    });
    return lineas.join('\n');
  }
  function rotuloPlica(g, c) {
    var r = val(g.rotulo_plica);
    var base = (c.titulo || '[título]') + ' — ' + (c.seudonimo || '[seudónimo]');
    return r ? r + '\n(' + base + ')' : base;
  }
  function textoDeclaracion(a, c, nombreConcurso) {
    return 'DECLARACIÓN\n\nYo, ' + (a.nombre || '__________') + ', con documento ' + (a.documento || '__________') +
      ', declaro que la obra «' + (c.titulo || '__________') + '», que presento al ' + nombreConcurso +
      ', es original e inédita, de mi autoría, y que cumple las condiciones establecidas en las bases.\n\n' +
      'Lugar y fecha: __________\n\nFirma: __________\n\n' +
      '(Modelo genérico: si las bases piden declarar otras cosas —que no fue premiada, que no está pendiente de fallo, que no usaste inteligencia artificial, la cesión de derechos—, agregalas con sus palabras.)';
  }

  function imprimirSobres(g, a, c, destino) {
    var anon = val(g.anonimato);
    var html = '<html><head><meta charset="utf-8"><title>Sobres</title><style>body{font-family:Arial,sans-serif;margin:24px}' +
      '.s{border:1px dashed #888;padding:24px;margin:0 0 28px;page-break-inside:avoid}.s h2{font-size:14px;color:#666;margin:0 0 12px}' +
      '.g{font-size:20px;line-height:1.5;white-space:pre-wrap}.n{font-size:12px;color:#666;margin-top:10px}</style></head><body>';
    html += '<div class="s"><h2>Sobre de envío — destinatario</h2><div class="g">' + esc(destino.valor) + '</div>' +
      (val(g.exterior_sobre) ? '<div class="g" style="margin-top:14px">' + esc(val(g.exterior_sobre)) + '</div>' : '') +
      '<div class="n">Remitente: ' + esc(val(g.remitente) || (anon && anon !== 'con_nombre' ? 'revisá en las bases si podés poner tu nombre o tenés que usar el seudónimo' : 'tus datos')) + '</div></div>';
    if (anon && anon !== 'con_nombre' && anon !== 'plataforma') {
      html += '<div class="s"><h2>Plica — exterior del sobre chico</h2><div class="g">' + esc(rotuloPlica(g, c)) + '</div></div>';
      html += '<div class="s"><h2>Plica — hoja de adentro</h2><div class="g">' + esc(textoPlica(g, a, c)) + '</div></div>';
    }
    html += '<p class="n">Generado en finalescerrados.com a partir de las bases. Verificá todo contra las bases oficiales.</p></body></html>';
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(function () { f.remove(); }, 60000); }, 300);
    medir('envio_imprimir', {});
  }

  // ---------- render ----------
  function render(g, slug, cont, info) {
    estilos();
    var a = lsGet(LS_AUTOR) || {};
    var c = lsGet(LS_CONC + slug) || { checks: {} };
    var nombreConcurso = info.nombre || 'concurso';
    var anon = val(g.anonimato);
    var pz = g.plazo || {};
    var h = [];

    h.push('<div class="fe-cab"><h3>Preparar mi envío</h3><button type="button" class="fe-cerrar" data-fe="cerrar" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>');
    h.push('<div class="alert alert-info"><b><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Guía automática, no oficial.</b> ' +
      'La armamos con inteligencia artificial a partir de las bases y la revisamos con reglas automáticas, pero puede tener errores u omisiones. ' +
      '<b>Lo único que vale son las bases oficiales</b>: leelas completas antes de enviar. Finales Cerrados no organiza este concurso ni recibe obras.' +
      '<br><span class="fe-nota">Los datos que cargues acá quedan guardados solo en este navegador; no se envían a Finales Cerrados.</span></div>');

    // 1) Cómo y adónde
    h.push('<h3>Cómo y adónde se envía</h3><ul class="fe-lista">');
    (g.destinos || []).forEach(function (d) {
      var via = { email: 'Por correo electrónico', formulario: 'Por formulario', plataforma: 'Por plataforma', postal: 'Por correo postal', presencial: 'En persona' }[d.via] || 'Envío';
      var req = (d.requisitos || []).filter(Boolean).join('; ');
      h.push('<li><span><b>' + via + ':</b> ' + esc(d.valor) + (req ? ' <span class="fe-nota">(' + esc(req) + ')</span>' : '') + '</span>' +
        (d.cita ? ' <a class="fe-ver" data-cita="' + esc(d.cita) + '">ver en las bases</a>' : '') + '</li>');
    });
    if (pz.hora) {
      var tz = husoIana(pz), loc = tz && info.fecha ? horaLocal(info.fecha, pz.hora, tz) : '';
      h.push('<li><span><b>Hora límite:</b> ' + esc(pz.hora) + ' ' + esc(pz.huso || (pz.huso_supuesto ? '(hora del país de la entidad, supuesta)' : '')) +
        (loc ? ' · <b>en tu hora: ' + esc(loc) + '</b>' : '') + '</span>' + (pz.cita ? ' <a class="fe-ver" data-cita="' + esc(pz.cita) + '">ver en las bases</a>' : '') + '</li>');
    }
    if (pz.criterio === 'matasellos') h.push('<li><span><b>Por correo:</b> cuenta la fecha del matasellos.</span></li>');
    if (pz.criterio === 'recepcion') h.push('<li><span><b>Por correo:</b> la obra tiene que <b>llegar</b> antes del cierre.</span></li>');
    h.push('</ul>');
    if (g.alertas && g.alertas.length) {
      h.push('<ul class="fe-alertas">' + g.alertas.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>');
    }

    // 2) Checklist
    var items = (g.checklist || []).map(function (x) { return { t: x.valor, cita: x.cita }; })
      .concat((g.documentos || []).map(function (x) { return { t: 'Adjuntar: ' + x.valor, cita: x.cita }; }));
    if (items.length) {
      h.push('<h3>Checklist</h3><ul class="fe-lista">');
      items.forEach(function (x, i) {
        var k = norm(x.t).slice(0, 40);
        h.push('<li><input type="checkbox" id="fe-chk-' + i + '" data-chk="' + esc(k) + '"' + (c.checks && c.checks[k] ? ' checked' : '') + '>' +
          '<label for="fe-chk-' + i + '">' + esc(x.t) + '</label>' + (x.cita ? ' <a class="fe-ver" data-cita="' + esc(x.cita) + '">ver en las bases</a>' : '') + '</li>');
      });
      h.push('</ul>');
    }

    // 3) Tus datos
    h.push('<h3>Tus datos</h3><p class="fe-nota">Se usan para armar los textos de abajo. Quedan en este navegador para tus próximos envíos.</p>');
    h.push('<label class="fe-campo"><span>Título de la obra (este concurso)</span><input type="text" data-c="titulo" value="' + esc(c.titulo || '') + '"></label>');
    if (anon && anon !== 'con_nombre') {
      h.push('<label class="fe-campo"><span>' + (anon === 'lema' ? 'Lema' : 'Seudónimo') + ' (este concurso)</span><input type="text" data-c="seudonimo" value="' + esc(c.seudonimo || '') + '"></label>');
    }
    h.push('<details' + (a.nombre ? '' : ' open') + '><summary>Datos personales</summary>');
    CAMPOS.forEach(function (f) {
      h.push('<label class="fe-campo"><span>' + f[1] + '</span>' + (f[0] === 'bio'
        ? '<textarea data-a="bio">' + esc(a.bio || '') + '</textarea>'
        : '<input type="text" data-a="' + f[0] + '" value="' + esc(a[f[0]] || '') + '">') + '</label>');
    });
    h.push('</details>');

    // 4) Lo que tenés que mandar
    h.push('<h3>Lo que tenés que mandar</h3><div data-fe="salida"></div>');
    h.push('<button type="button" class="fe-enviado" data-fe="enviado"><i class="fa-solid fa-check" aria-hidden="true"></i> Ya lo envié</button>');

    cont.innerHTML = h.join('');
    pintarSalida(g, cont, nombreConcurso);

    // eventos (delegados)
    cont.addEventListener('click', function (e) {
      var t = e.target.closest('[data-cita],[data-fe],[data-copiar],[data-imprimir],[data-bajar]');
      if (!t) return;
      if (t.hasAttribute('data-cita')) { e.preventDefault(); verEnBases(t.getAttribute('data-cita')); return; }
      if (t.hasAttribute('data-copiar')) { var src = cont.querySelector('#' + t.getAttribute('data-copiar')); copiar(src.value != null && src.tagName === 'TEXTAREA' ? src.value : src.textContent, t); medir('envio_copiar', {}); return; }
      if (t.hasAttribute('data-imprimir')) { imprimirSobres(g, lsGet(LS_AUTOR) || {}, lsGet(LS_CONC + slug) || {}, (g.destinos || [])[+t.getAttribute('data-imprimir')]); return; }
      if (t.hasAttribute('data-bajar')) { var b = cont.querySelector('#' + t.getAttribute('data-bajar')); descargar(t.getAttribute('data-nombre'), b.value != null && b.tagName === 'TEXTAREA' ? b.value : b.textContent); medir('envio_descargar', {}); return; }
      var fe = t.getAttribute('data-fe');
      if (fe === 'cerrar') { cont.hidden = true; return; }
      if (fe === 'enviado') { yaEnviado(slug, info, t); }
    });
    cont.addEventListener('input', function (e) {
      var t = e.target, aa = lsGet(LS_AUTOR) || {}, cc = lsGet(LS_CONC + slug) || { checks: {} };
      if (t.hasAttribute('data-a')) { aa[t.getAttribute('data-a')] = t.value; lsSet(LS_AUTOR, aa); }
      else if (t.hasAttribute('data-c')) { cc[t.getAttribute('data-c')] = t.value; lsSet(LS_CONC + slug, cc); }
      else return;
      clearTimeout(cont._fe_t); cont._fe_t = setTimeout(function () { pintarSalida(g, cont, nombreConcurso); }, 250);
    });
    cont.addEventListener('change', function (e) {
      var t = e.target; if (!t.hasAttribute('data-chk')) return;
      var cc = lsGet(LS_CONC + slug) || { checks: {} }; cc.checks = cc.checks || {};
      cc.checks[t.getAttribute('data-chk')] = t.checked; lsSet(LS_CONC + slug, cc);
    });
    medir('envio_abrir', {});

    function pintarSalida(g, cont, nombreConcurso) {
      var a = lsGet(LS_AUTOR) || {}, c = lsGet(LS_CONC + slug) || {};
      var out = [], n = 0;
      (g.destinos || []).forEach(function (d, i) {
        if (d.via === 'email' || /@/.test(d.valor)) {
          var asunto = val(g.asunto) || nombreConcurso;
          var cuerpo = 'Hola:\n\nEnvío mi obra «' + (c.titulo || '[título]') + '» para participar en el ' + nombreConcurso + '.' +
            (anon === 'plica' ? '\nAdjunto la obra y la plica en archivos separados.' : '\nAdjunto la obra.') +
            '\n\nSaludos.' + (anon === 'con_nombre' && a.nombre ? '\n' + a.nombre : '');
          n++;
          out.push('<div class="fe-bloque"><b>Mail</b> — para <b>' + esc(d.valor) + '</b><br>Asunto: <span id="fe-asunto-' + n + '">' + esc(asunto) + '</span>' +
            '<textarea id="fe-cuerpo-' + n + '">' + esc(cuerpo) + '</textarea>' +
            '<div class="fe-botones"><button type="button" data-copiar="fe-asunto-' + n + '">Copiar asunto</button>' +
            '<button type="button" data-copiar="fe-cuerpo-' + n + '">Copiar texto</button>' +
            '<a href="mailto:' + encodeURIComponent(d.valor) + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(cuerpo) + '"><i class="fa-solid fa-envelope" aria-hidden="true"></i> Abrir en mi correo</a></div>' +
            '<p class="fe-nota">Los archivos los adjuntás vos. Revisá en las bases el formato y el nombre que tienen que tener.</p></div>');
        } else if (d.via === 'postal' || d.via === 'presencial') {
          out.push('<div class="fe-bloque"><b>' + (d.via === 'postal' ? 'Envío postal' : 'Entrega en persona') + '</b> — ' + esc(d.valor) +
            (val(g.exterior_sobre) ? '<br>En el sobre: <b>' + esc(val(g.exterior_sobre)) + '</b>' : '') +
            '<div class="fe-botones"><button type="button" data-imprimir="' + i + '"><i class="fa-solid fa-print" aria-hidden="true"></i> Imprimir etiquetas' + (anon && anon !== 'con_nombre' && anon !== 'plataforma' ? ' y plica' : '') + '</button></div></div>');
        } else {
          var url = /^https?:|^www\./i.test(d.valor) ? (/^www\./i.test(d.valor) ? 'https://' + d.valor : d.valor) : '';
          n++;
          var lista = CAMPOS.filter(function (f) { return a[f[0]]; }).map(function (f) { return f[1] + ': ' + a[f[0]]; });
          if (c.titulo) lista.unshift('Título: ' + c.titulo); if (c.seudonimo) lista.splice(1, 0, 'Seudónimo: ' + c.seudonimo);
          out.push('<div class="fe-bloque"><b>' + (d.via === 'plataforma' ? 'Plataforma' : 'Formulario') + '</b> — ' + esc(d.valor) +
            '<pre id="fe-datos-' + n + '">' + esc(lista.join('\n') || 'Completá tus datos arriba para tenerlos a mano.') + '</pre>' +
            '<div class="fe-botones"><button type="button" data-copiar="fe-datos-' + n + '"><i class="fa-solid fa-copy" aria-hidden="true"></i> Copiar mis datos</button>' +
            (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener nofollow"><i class="fa-solid fa-link" aria-hidden="true"></i> Ir al formulario</a>' : '') + '</div></div>');
        }
      });
      if (anon && anon !== 'con_nombre' && anon !== 'plataforma') {
        n++;
        out.push('<div class="fe-bloque"><b>Plica</b>' + (val(g.rotulo_plica) ? ' — afuera: <b>' + esc(val(g.rotulo_plica)) + '</b>' : '') +
          '<pre id="fe-plica-' + n + '">' + esc(textoPlica(g, a, c)) + '</pre>' +
          '<div class="fe-botones"><button type="button" data-copiar="fe-plica-' + n + '">Copiar</button>' +
          '<button type="button" data-bajar="fe-plica-' + n + '" data-nombre="Plica_' + esc((c.seudonimo || 'seudonimo').replace(/[^\w-]+/g, '_')) + '.txt"><i class="fa-solid fa-paperclip" aria-hidden="true"></i> Descargar</button></div>' +
          '<p class="fe-nota">Si las bases piden la plica en PDF o Word, pegá este texto en un documento y guardalo con el nombre que indiquen.</p></div>');
      }
      if ((g.documentos || []).some(function (x) { return /declaraci/.test(norm(x.valor)); })) {
        n++;
        out.push('<div class="fe-bloque"><b>Modelo de declaración</b><textarea id="fe-decl-' + n + '">' + esc(textoDeclaracion(a, c, nombreConcurso)) + '</textarea>' +
          '<div class="fe-botones"><button type="button" data-copiar="fe-decl-' + n + '">Copiar</button></div></div>');
      }
      var dest = cont.querySelector('[data-fe="salida"]');
      // no repintar mientras se edita un textarea de salida (perdería lo escrito)
      if (dest && !(document.activeElement && dest.contains(document.activeElement))) dest.innerHTML = out.join('') || '<p class="fe-nota">Revisá en las bases cómo se presenta la obra.</p>';
    }
  }

  function yaEnviado(slug, info, btn) {
    var c = lsGet(LS_CONC + slug) || {};
    var id = info.pageId;
    if (id) {
      try { if (c.titulo && !localStorage.getItem('fctxt_' + id)) localStorage.setItem('fctxt_' + id, c.titulo); } catch (e) {}
      if (typeof getEstado === 'function' && typeof togglePartIndividual === 'function' && getEstado(id) !== 2) togglePartIndividual(id);
      else toast('Ya estaba marcado como enviado');
    }
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Anotado en "Ya participé"';
    medir('envio_enviado', {});
  }

  window.fcEnvio = { render: render };
})();
