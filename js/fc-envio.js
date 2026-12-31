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
  function medir(n, p) {
    if (/^envio_(copiar|descargar|doc|imprimir)$/.test(n) && typeof window.fcAccion === 'function') window.fcAccion('documento');   // v10.69: popup al terminar (fc-core.js)
    if (typeof fcTrack === 'function') { try { fcTrack(n, p || {}); } catch (e) {} }
  }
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
      // Panel con la estética del recuadro de datos de la ficha; botones como los del recuadro (claro y oscuro)
      '.fc-envio{margin:0 0 18px;padding:12px 16px;background:#fff;border:1px solid #eee;border-left:2px solid #a80000;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,.03);text-align:left;font-size:14px;line-height:1.55}' +
      '.fc-envio h3{margin:16px 0 8px;font-size:16px;font-weight:600}' +
      '.fc-envio .fe-cab h3{margin:2px 0 6px}' +
      '.fc-envio .fe-cab{display:flex;justify-content:space-between;align-items:center;gap:8px}' +
      '.fc-envio .fe-cerrar{background:none!important;border:0!important;cursor:pointer;font-size:18px;padding:4px 8px;color:inherit;box-shadow:none}' +
      '.fc-envio ul.fe-lista{margin:6px 0;padding:0}' +
      '.fc-envio ul.fe-lista li{list-style:none;margin:4px 0;display:flex;gap:8px;align-items:flex-start}' +
      '.fc-envio ul.fe-lista input[type=checkbox]{margin-top:4px;accent-color:#a80000}' +
      '.fc-envio ul.fe-alertas{margin:6px 0;padding:0}' +
      '.fc-envio ul.fe-alertas li{list-style:disc;margin:4px 0 4px 20px}' +
      '.fc-envio .fe-ver{font-size:12px;white-space:nowrap;cursor:pointer;text-decoration:underline}' +
      '.fc-envio label.fe-campo{display:block;margin:6px 0}' +
      '.fc-envio label.fe-campo span{display:block;font-size:12px;opacity:.8}' +
      '.fc-envio summary{cursor:pointer;margin:6px 0;font-weight:600}' +
      '.fc-envio input[type=text],.fc-envio textarea{width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #ddd;border-radius:4px;font:inherit;font-size:14px;background:#fff;color:inherit}' +
      '.fc-envio textarea{min-height:90px}' +
      '.fc-envio .fe-bloque{border:1px solid #eee;border-radius:6px;padding:10px 12px;margin:8px 0;background:#fafafa}' +
      '.fc-envio .fe-bloque pre{white-space:pre-wrap;font:inherit;margin:6px 0}' +
      '.fc-envio .fe-botones{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
      '.fc-envio .fe-botones button,.fc-envio .fe-botones a,.fc-envio .fe-enviado{display:inline-flex;align-items:center;gap:6px;background:#fff;color:#a80000;border:1px solid #a80000;border-radius:4px;' +
      'padding:6px 10px;font:700 10px/1.2 "Open Sans",sans-serif;text-transform:uppercase;letter-spacing:.3px;text-decoration:none;cursor:pointer;-webkit-appearance:none;appearance:none}' +
      '.fc-envio .fe-botones button:hover,.fc-envio .fe-botones a:hover,.fc-envio .fe-enviado:hover{background:#a80000;color:#fff}' +
      '.fc-envio .fe-enviado{margin-top:14px;width:100%;justify-content:center;padding:9px 12px;font-size:11px;border-radius:6px}' +
      '.fc-envio .fe-enviado[disabled]{opacity:.7;cursor:default;background:#fff;color:#a80000}' +
      '.fc-envio .fe-nota,.fc-envio p.fe-nota{font-size:13px!important;line-height:1.5!important;margin:6px 0!important;opacity:.85}' +
      '.fc-envio-resaltado{background:rgba(255,152,0,.35);border-radius:2px}' +
      'body.dark-mode .fc-envio{background:#1b1b1b;color:#d6d6d6;border-color:#3a3a3a;border-left-color:#ff4d4d}' +
      'body.dark-mode .fc-envio .fe-bloque{background:#222;border-color:#333}' +
      'body.dark-mode .fc-envio input[type=text],body.dark-mode .fc-envio textarea{background:#262626;border-color:#444;color:#f1f1f1}' +
      'body.dark-mode .fc-envio ul.fe-lista input[type=checkbox]{accent-color:#ff4d4d}' +
      'body.dark-mode .fc-envio .fe-botones button,body.dark-mode .fc-envio .fe-botones a,body.dark-mode .fc-envio .fe-enviado{background:#262626;color:#ff4d4d;border-color:#ff4d4d55}' +
      'body.dark-mode .fc-envio .fe-botones button:hover,body.dark-mode .fc-envio .fe-botones a:hover,body.dark-mode .fc-envio .fe-enviado:hover{background:#2f2f2f;color:#ff6666}' +
      'body.dark-mode .fc-envio .fe-enviado[disabled]{background:#262626;color:#ff4d4d}';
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
      ', declaro que la obra «' + (c.titulo || '__________') + '», que presento en «' + nombreConcurso + '»' +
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
    html += '<p class="n">' + MARCA + ' a partir de las bases. Verificá todo contra las bases oficiales.</p></body></html>';
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(function () { f.remove(); }, 60000); }, 300);
    medir('envio_imprimir', {});
  }

  // ---------- documentos: marca, nombres de archivo, Word (.docx) y PDF ----------
  var MARCA = 'Preparado con finalescerrados.com';
  var MARCA_MAIL = '\n\n\n\n\n\n\nVía https://www.finalescerrados.com';   // como en los mailto de las fichas

  function nombreArchivo(patron, c, porDefecto) {
    var p = (patron && /\{(titulo|seudonimo)\}/.test(patron)) ? patron : porDefecto;
    var r = p.replace(/\{titulo\}/g, c.titulo || 'titulo').replace(/\{seudonimo\}/g, c.seudonimo || 'seudonimo');
    return r.replace(/[\\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'documento';
  }
  function formatosPedidos(g) {   // ['pdf'], ['docx'] o ambos (si las bases no dicen nada)
    var v = norm(val(g.formato_archivo));
    var f = []; if (/pdf/.test(v)) f.push('pdf'); if (/doc|word/.test(v)) f.push('docx');
    return f.length ? f : ['pdf', 'docx'];
  }

  // .docx = zip (sin compresión) con unos pocos XML. Sin librerías.
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(archivos) {   // [{nombre, texto}] -> Blob
    var enc = new TextEncoder(), partes = [], central = [], off = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    archivos.forEach(function (f) {
      var nom = enc.encode(f.nombre), dat = enc.encode(f.texto), crc = crc32(dat);
      var loc = [].concat([0x50, 0x4b, 3, 4], u16(20), u16(0), u16(0), u16(0), u16(0x21), u32(crc), u32(dat.length), u32(dat.length), u16(nom.length), u16(0));
      partes.push(new Uint8Array(loc), nom, dat);
      central.push(new Uint8Array([].concat([0x50, 0x4b, 1, 2], u16(20), u16(20), u16(0), u16(0), u16(0), u16(0x21), u32(crc), u32(dat.length), u32(dat.length), u16(nom.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nom);
      off += loc.length + nom.length + dat.length;
    });
    var tam = central.reduce(function (s, x) { return s + x.length; }, 0);
    var fin = new Uint8Array([].concat([0x50, 0x4b, 5, 6], u16(0), u16(0), u16(archivos.length), u16(archivos.length), u32(tam), u32(off), u16(0)));
    return new Blob(partes.concat(central, [fin]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function xesc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // parrafos: [{t, b(negrita), c(centrado), sz(pt), salto(página antes), gris}]
  function docx(parrafos, fmt, opciones) {
    fmt = fmt || {}; opciones = opciones || {};
    var fuente = xesc(fmt.fuente || 'Times New Roman'), sz = Math.round((fmt.cuerpo || 12) * 2);
    var line = Math.round(240 * (fmt.interlineado || 1.15));
    var carta = fmt.papel === 'carta', w = carta ? 12240 : 11906, h = carta ? 15840 : 16838;
    var mg = Math.round((fmt.margen_cm || 2.5) * 567);
    var cuerpo = parrafos.map(function (p) {
      var ppr = (p.c ? '<w:jc w:val="center"/>' : '') + (p.salto ? '<w:pageBreakBefore/>' : '');
      var rpr = (p.b ? '<w:b/>' : '') + (p.sz ? '<w:sz w:val="' + Math.round(p.sz * 2) + '"/>' : '') + (p.gris ? '<w:color w:val="808080"/>' : '');
      var runs = String(p.t || '').split('\n').map(function (l, i) { return (i ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + xesc(l) + '</w:t>'; }).join('');
      return '<w:p>' + (ppr ? '<w:pPr>' + ppr + '</w:pPr>' : '') + '<w:r>' + (rpr ? '<w:rPr>' + rpr + '</w:rPr>' : '') + runs + '</w:r></w:p>';
    }).join('');
    var pie = opciones.pie || fmt.numerar;
    var W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    var archivos = [
      { nombre: '[Content_Types].xml', texto: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' + (pie ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : '') + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>' },
      { nombre: '_rels/.rels', texto: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>' },
      { nombre: 'docProps/core.xml', texto: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + xesc(opciones.titulo || '') + '</dc:title><dc:creator>finalescerrados.com</dc:creator><dc:description>' + xesc(MARCA) + '</dc:description></cp:coreProperties>' },
      { nombre: 'word/_rels/document.xml.rels', texto: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' + (pie ? '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' : '') + '</Relationships>' },
      { nombre: 'word/styles.xml', texto: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + W + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="' + fuente + '" w:hAnsi="' + fuente + '" w:cs="' + fuente + '" w:eastAsia="' + fuente + '"/><w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/><w:lang w:val="es-ES"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="' + line + '" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>' },
      { nombre: 'word/document.xml', texto: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + W + '><w:body>' + cuerpo + '<w:sectPr>' + (pie ? '<w:footerReference w:type="default" r:id="rId2"/>' : '') + '<w:pgSz w:w="' + w + '" w:h="' + h + '"/><w:pgMar w:top="' + mg + '" w:right="' + mg + '" w:bottom="' + mg + '" w:left="' + mg + '" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>' }
    ];
    if (pie) {
      var txtPie = opciones.pie ? '<w:r><w:rPr><w:color w:val="808080"/><w:sz w:val="16"/></w:rPr><w:t xml:space="preserve">' + xesc(opciones.pie) + '</w:t></w:r>' : '';
      var num = fmt.numerar ? '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>' : '';
      archivos.push({ nombre: 'word/footer1.xml', texto: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + W + '><w:p><w:pPr><w:jc w:val="' + (num && !txtPie ? 'center' : 'left') + '"/></w:pPr>' + txtPie + (num && txtPie ? '<w:r><w:tab/></w:r>' : '') + num + '</w:p></w:ftr>' });
    }
    return zip(archivos);
  }

  var JSPDF_URL = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js';   // el mismo que usa favoritos
  function cargarJsPDF() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    return new Promise(function (ok, mal) {
      var sc = document.createElement('script'); sc.src = JSPDF_URL; sc.async = true;
      sc.onload = function () { (window.jspdf && window.jspdf.jsPDF) ? ok(window.jspdf.jsPDF) : mal(new Error('jsPDF')); };
      sc.onerror = mal; document.head.appendChild(sc);
    });
  }
  function pdfTxt(s) {   // las fuentes estándar del PDF solo tienen Windows-1252
    var extra = '€‚„…‘’“”•–—';
    return String(s == null ? '' : s).replace(/[‐‑‒−]/g, '-').replace(/[   ]/g, ' ')
      .replace(/[\s\S]/g, function (ch) { var n = ch.charCodeAt(0); return (n < 256 || extra.indexOf(ch) !== -1) ? ch : ''; });
  }
  function pdf(parrafos, nombre) {
    return cargarJsPDF().then(function (JsPDF) {
      var doc = new JsPDF({ unit: 'mm', format: 'a4' }), y = 25, ancho = 160;
      doc.setProperties({ title: nombre, creator: 'finalescerrados.com', subject: MARCA });
      parrafos.forEach(function (p) {
        doc.setFont('helvetica', p.b ? 'bold' : 'normal'); doc.setFontSize(p.sz || 11);
        doc.splitTextToSize(pdfTxt(p.t), ancho).forEach(function (l) {
          if (y > 270) { doc.addPage(); y = 25; }
          doc.text(l, p.c ? 105 : 25, y, p.c ? { align: 'center' } : undefined); y += (p.sz || 11) * 0.5;
        });
        y += 3;
      });
      var pags = doc.getNumberOfPages();
      for (var i = 1; i <= pags; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(128); doc.text(MARCA, 25, 287); }
      return doc.output('blob');
    });
  }
  function bajarBlob(blob, nombre) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  // Contenido de cada documento (párrafos) y su nombre de archivo
  function docPlica(g, a, c) {
    return { nombre: nombreArchivo(val(g.nombre_archivo_plica), c, 'Plica_{seudonimo}'),
             parrafos: [{ t: 'PLICA', b: true, c: true, sz: 14 }, { t: rotuloPlica(g, c), c: true }, { t: '' }, { t: textoPlica(g, a, c) }] };
  }
  function docDeclaracion(g, a, c, nombreConcurso) {
    return { nombre: nombreArchivo('', c, 'Declaracion_{seudonimo}'), parrafos: textoDeclaracion(a, c, nombreConcurso).split('\n\n').map(function (t, i) { return { t: t, b: i === 0, c: i === 0 }; }) };
  }
  function docPlantilla(g, a, c) {
    var anon = val(g.anonimato), ps = [{ t: c.titulo || '[Título de la obra]', b: true, c: true }];
    if (anon === 'con_nombre') ps.push({ t: a.nombre || '[Nombre y apellidos]', c: true });
    else if (anon && anon !== 'plataforma') ps.push({ t: (anon === 'lema' ? 'Lema: ' : 'Seudónimo: ') + (c.seudonimo || '[seudónimo]'), c: true });
    ps.push({ t: '' }, { t: '[Escribí o pegá tu texto acá.]' });
    return { nombre: nombreArchivo(val(g.nombre_archivo_obra), c, c.seudonimo ? '{titulo} - {seudonimo}' : '{titulo}'), parrafos: ps };
  }
  function generar(tipo, fmtArchivo, g, slug, nombreConcurso) {
    var a = lsGet(LS_AUTOR) || {}, c = lsGet(LS_CONC + slug) || {};
    var d = tipo === 'plica' ? docPlica(g, a, c) : tipo === 'decl' ? docDeclaracion(g, a, c, nombreConcurso) : docPlantilla(g, a, c);
    medir('envio_doc', { tipo: tipo, fmt: fmtArchivo });
    if (tipo === 'plantilla') {
      // La marca va en las propiedades del archivo y no a la vista: la obra no debe llevar señas ajenas al texto
      bajarBlob(docx(d.parrafos, g.plantilla || {}, { titulo: c.titulo || '' }), d.nombre + '.docx');
      return;
    }
    if (fmtArchivo === 'docx') bajarBlob(docx(d.parrafos, g.plantilla || {}, { titulo: d.nombre, pie: MARCA }), d.nombre + '.docx');
    else pdf(d.parrafos, d.nombre).then(function (b) { bajarBlob(b, d.nombre + '.pdf'); }, function () { toast('No se pudo generar el PDF; probá con Word'); });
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
      'La armamos a partir de las bases, pero puede tener errores u omisiones. ' +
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
    try {   // si ya estaba en "Ya participé", el botón lo muestra
      var idYa = idConcurso(info);
      if (idYa && typeof getEstado === 'function' && getEstado(idYa) === 2) {
        var bYa = cont.querySelector('[data-fe="enviado"]');
        bYa.disabled = true;
        bYa.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Guardado en "Ya participé"';
      }
    } catch (e) {}

    // eventos (delegados)
    cont.addEventListener('click', function (e) {
      var t = e.target.closest('[data-cita],[data-fe],[data-copiar],[data-imprimir],[data-bajar],[data-doc]');
      if (!t) return;
      if (t.hasAttribute('data-cita')) { e.preventDefault(); verEnBases(t.getAttribute('data-cita')); return; }
      if (t.hasAttribute('data-copiar')) { var src = cont.querySelector('#' + t.getAttribute('data-copiar')); copiar(src.value != null && src.tagName === 'TEXTAREA' ? src.value : src.textContent, t); medir('envio_copiar', {}); return; }
      if (t.hasAttribute('data-imprimir')) { imprimirSobres(g, lsGet(LS_AUTOR) || {}, lsGet(LS_CONC + slug) || {}, (g.destinos || [])[+t.getAttribute('data-imprimir')]); return; }
      if (t.hasAttribute('data-doc')) { generar(t.getAttribute('data-doc'), t.getAttribute('data-fmt'), g, slug, nombreConcurso); return; }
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
          var cuerpo = 'Hola:\n\nEnvío mi obra «' + (c.titulo || '[título]') + '» para participar en «' + nombreConcurso + '».' +
            (anon === 'plica' ? '\nAdjunto la obra y la plica en archivos separados.' : '\nAdjunto la obra.') +
            '\n\nSaludos.' + (anon === 'con_nombre' && a.nombre ? '\n' + a.nombre : '') + MARCA_MAIL;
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
          '<div class="fe-botones"><button type="button" data-copiar="fe-plica-' + n + '">Copiar</button>' + formatosPedidos(g).map(function (f) { return '<button type="button" data-doc="plica" data-fmt="' + f + '"><i class="fa-solid fa-paperclip" aria-hidden="true"></i> ' + (f === 'pdf' ? 'PDF' : 'Word') + '</button>'; }).join('') + '</div>' +
          '<p class="fe-nota">Archivo: <b>' + esc(nombreArchivo(val(g.nombre_archivo_plica), c, 'Plica_{seudonimo}')) + '</b>' + (val(g.formato_archivo) ? ' · formato que piden las bases' : '') + '</p></div>');
      }
      if ((g.documentos || []).some(function (x) { return /declaraci/.test(norm(x.valor)); })) {
        n++;
        out.push('<div class="fe-bloque"><b>Modelo de declaración</b><textarea id="fe-decl-' + n + '">' + esc(textoDeclaracion(a, c, nombreConcurso)) + '</textarea>' +
          '<div class="fe-botones"><button type="button" data-copiar="fe-decl-' + n + '">Copiar</button>' + formatosPedidos(g).map(function (f) { return '<button type="button" data-doc="decl" data-fmt="' + f + '"><i class="fa-solid fa-paperclip" aria-hidden="true"></i> ' + (f === 'pdf' ? 'PDF' : 'Word') + '</button>'; }).join('') + '</div></div>');
      }
      // Plantilla de la obra con el formato que piden las bases
      var pl = g.plantilla || {}, desc = [];
      if (pl.fuente) desc.push(pl.fuente); if (pl.cuerpo) desc.push(pl.cuerpo + ' pt');
      if (pl.interlineado) desc.push('interlineado ' + String(pl.interlineado).replace('.', ','));
      if (pl.papel) desc.push(pl.papel); if (pl.margen_cm) desc.push('márgenes de ' + String(pl.margen_cm).replace('.', ',') + ' cm');
      if (pl.numerar) desc.push('páginas numeradas');
      out.push('<div class="fe-bloque"><b>Plantilla para tu obra</b> (Word)' +
        '<p class="fe-nota">' + (desc.length ? 'Con el formato de las bases: ' + esc(desc.join(', ')) + '.' : 'Las bases no fijan un formato: va en Times New Roman 12, A4.') +
        ' Con el título' + (anon && anon !== 'con_nombre' && anon !== 'plataforma' ? ' y el seudónimo' : '') + ' en la primera página.' +
        (/pdf/.test(norm(val(g.formato_archivo))) && !/doc|word/.test(norm(val(g.formato_archivo))) ? ' Las bases piden PDF: cuando termines, guardala como PDF.' : '') + '</p>' +
        '<div class="fe-botones"><button type="button" data-doc="plantilla" data-fmt="docx"><i class="fa-solid fa-paperclip" aria-hidden="true"></i> Descargar plantilla</button></div>' +
        '<p class="fe-nota">Archivo: <b>' + esc(nombreArchivo(val(g.nombre_archivo_obra), c, c.seudonimo ? '{titulo} - {seudonimo}' : '{titulo}')) + '.docx</b></p></div>');
      var dest = cont.querySelector('[data-fe="salida"]');
      // no repintar mientras se edita un textarea de salida (perdería lo escrito)
      if (dest && !(document.activeElement && dest.contains(document.activeElement))) dest.innerHTML = out.join('') || '<p class="fe-nota">Revisá en las bases cómo se presenta la obra.</p>';
    }
  }

  // ID del concurso para "Ya participé": el que resolvió la ficha (fc-core), o el de los íconos de arriba
  function idConcurso(info) {
    if (info.pageId) return info.pageId;
    if (typeof obtenerPageIdActual === 'function') { var x = obtenerPageIdActual(); if (x) return x; }
    var el = document.querySelector('#acciones-concurso-individual [onclick*="togglePartIndividual"]');
    var m = el && /togglePartIndividual\('(\d+)'\)/.exec(el.getAttribute('onclick') || '');
    return m ? m[1] : '';
  }

  function yaEnviado(slug, info, btn) {
    var c = lsGet(LS_CONC + slug) || {};
    var id = idConcurso(info);
    if (!id || typeof getEstado !== 'function' || typeof togglePartIndividual !== 'function') {
      toast('No pudimos anotarlo: usá el botón ✓ de arriba');
      return;
    }
    try { if (c.titulo && !localStorage.getItem('fctxt_' + id)) localStorage.setItem('fctxt_' + id, c.titulo); } catch (e) {}
    if (getEstado(id) !== 2) togglePartIndividual(id);   // mismo camino que el ✓ de la ficha: estado, me gusta, respaldo y nube
    else toast('Ya estaba en "Ya participé"');
    if (getEstado(id) === 2) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Guardado en "Ya participé"';
      medir('envio_enviado', {});
    }
  }

  window.fcEnvio = { render: render, docx: docx, pdf: pdf, nombreArchivo: nombreArchivo };
})();
