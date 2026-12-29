/*! finalescerrados.com · fc-concursos.js · fc-assets v10.67 · sincronización de favoritos (Firebase) y relacionados de los listados.
   Cada sentencia ejecutable va en su propio try/catch: si un bloque falla, los demás siguen corriendo. */

/* ── bloque 1/2 · sincronización de favoritos con Firebase (fcSync) ── */
//
try {
(function () {
  // Clave web pública del proyecto. No es secreta: la seguridad la dan las reglas de la base.
  var API_KEY = 'AIzaSyAzDKNtgwqW53u5LuHT2HqC0k-oaFcipWs';
  // Firebase → Authentication → Método de acceso → Google → "ID de cliente web"
  var CLIENT_ID = '275610793018-h04l5h4fr8fvljd4fd3g0scmlk668076.apps.googleusercontent.com';
  var DB = 'https://finalescerrados-b075c-default-rtdb.firebaseio.com';
  var PAGINA = 'https://www.finalescerrados.com/p/mis-concursos-favoritos.html';
  var K_AUTH = 'fc_sync_auth', K_COD = 'fc_sync_codigo', K_SNAP = 'fc_sync_snap', K_PEND = 'fc_sync_pend';
  var ID_OK = /^[0-9]{6,25}$/;
  var ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sin 0/O ni 1/I para que no se confundan
  var COD_OK = /^[A-HJ-NP-Z2-9]{16}$/;
  var ultimaSync = 0, enCurso = false, gisPromesa = null, gisIniciado = false;

  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function jget(k) { try { return JSON.parse(ls(k) || 'null'); } catch (e) { return null; } }
  function toast(m, t) { if (typeof window.mostrarToast === 'function') window.mostrarToast(m, t || 'success'); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function auth() { return jget(K_AUTH); }
  function codigo() { var c = ls(K_COD); return (c && COD_OK.test(c)) ? c : null; }
  function vinculado() { return !!(auth() || codigo()); }

  // ---------- Medición del embudo (fcTrack de fc-core.js → Zaraz) ----------
  // De dónde vino la acción: la tarjeta flotante abierta (su data-origen), Flechazo, la página de favoritos u otra.
  function origen() {
    var c = document.getElementById('fc-inv');
    if (c && c.getAttribute('data-origen')) return c.getAttribute('data-origen');
    if (document.documentElement.classList.contains('fc-mazo')) return 'flechazo';
    if (location.pathname.indexOf('/p/mis-concursos-favoritos') === 0) return 'favoritos';
    return 'pagina';
  }
  function medir(nombre, props) {
    props = props || {};
    if (!props.origen) props.origen = origen();
    try { if (typeof window.fcTrack === 'function') window.fcTrack(nombre, props); } catch (e) {}
  }

  // ---------- OneSignal: avisos de favoritos que cierran pronto ----------
  // external_id = 'fc_' + 32 hex de SHA-256('g:'+uid | 'k:'+código); el código nunca viaja a OneSignal.
  // Mismo cálculo que idExterno() en ConcursosNotificarFavoritos.py. Si OneSignal (Zaraz) todavía no
  // cargó, el pedido queda en la cola OneSignalDeferred y corre cuando llegue el SDK.
  var K_OS = 'fc_os_ext', K_OS_OFF = 'fc_os_off';
  var K_PREFC = 'fc_os_prefc';   // copia local de la etiqueta pref_concursos ('1' / '0'; sin valor = no la tiene)
  var sinSuscripcion = false;   // permiso dado, pero OneSignal no tiene suscripción de este navegador: no le llega nada (reofrecerAvisos)
  var avisoPend = false;   // tocó "Avisarme" sin estar sincronizado: falta elegir Google o código
  function identidad() { var a = auth(), c = codigo(); return a ? 'g:' + a.uid : (c ? 'k:' + c : ''); }
  // Las tareas de la cola pueden correr segundos después (esperan a que cargue OneSignal). Si para entonces el
  // usuario desvinculó o cambió de cuenta, no hay que identificarlo: se descarta la tarea.
  function sigueIgual(id0) { return !!id0 && identidad() === id0; }
  async function idExterno() {
    var a = auth(), c = codigo(), base = a ? 'g:' + a.uid : (c ? 'k:' + c : null);
    if (!base || !window.crypto || !crypto.subtle) return null;
    var h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(base));
    return 'fc_' + Array.from(new Uint8Array(h)).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').slice(0, 32);
  }
  // Cola de OneSignal. Zaraz carga el SDK recién con la primera interacción y agrega su OneSignal.init() a la cola
  // después de lo que ya pusimos nosotros: lo nuestro corre ANTES del init y login()/logout() fallan
  // ("Cannot read properties of undefined (reading 'en')", probado en producción). Por eso: no se devuelve la promesa
  // (no frena la cola, así el init corre) y si la tarea falla se reintenta cada 1,5 s hasta que el SDK esté listo.
  function osCola(fn) {
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    var intentos = 0;
    function correr(OneSignal) {
      var r;
      try { r = fn(OneSignal); } catch (e) { r = Promise.reject(e); }
      if (r && typeof r.then === 'function') {
        r.then(null, function () { if (++intentos < 40) setTimeout(function () { correr(OneSignal); }, 1500); });
      }
    }
    window.OneSignalDeferred.push(function (OneSignal) { correr(OneSignal); });
  }
  async function osVincular() {
    try {
      if (ls(K_OS_OFF) === '1') return;   // pidió "Dejar de avisarme"
      var ext = await idExterno(); if (!ext) return;
      try { if (sessionStorage.getItem(K_OS) === ext) return; } catch (e) {}   // una vez por sesión
      var id0 = identidad();
      osCola(function (OneSignal) { if (!sigueIgual(id0)) return; return osLogin(OneSignal, ext); });
    } catch (e) {}
  }
  // Login en OneSignal conservando las preferencias del navegador. Si el external_id ya existía (otro dispositivo,
  // o volvió a vincular), OneSignal pasa la suscripción a ese usuario y descarta las etiquetas del usuario anónimo
  // (probado: el anónimo tenía pref_concursos y pref_blog en 1 y después del login quedaron {}). Por eso se leen
  // antes y se le suman al usuario las pref_* que no tenga; las que ya tiene en el servidor no se tocan.
  // Una sola vez por página y external_id: todos los que llaman comparten la misma promesa.
  var loginEnCurso = null, loginExt = null;
  function osLogin(OneSignal, ext) {
    if (loginEnCurso && loginExt === ext) return loginEnCurso;
    loginExt = ext;
    var previo = {};
    try { if (!(OneSignal.User && OneSignal.User.externalId)) previo = OneSignal.User.getTags() || {}; } catch (e) {}   // solo del anónimo
    loginEnCurso = OneSignal.login(ext).then(function () {
      try { sessionStorage.setItem(K_OS, ext); } catch (e) {}
      return new Promise(function (ok) { setTimeout(ok, 1500); });   // el SDK trae del servidor las etiquetas del usuario
    }).then(function () {
      var ahora = {}, faltan = {}, n = 0;
      try { ahora = OneSignal.User.getTags() || {}; } catch (e) {}
      Object.keys(previo).forEach(function (k) {
        if (/^pref_/.test(k) && ahora[k] == null) { faltan[k] = String(previo[k]); n++; }
      });
      if (n && OneSignal.User && OneSignal.User.addTags) { try { OneSignal.User.addTags(faltan); } catch (e) {} }
      var t = {}, k;
      for (k in faltan) t[k] = faltan[k];
      for (k in ahora) t[k] = ahora[k];
      guardarPrefc(t);
      return t;
    });
    loginEnCurso.catch(function () { loginEnCurso = null; });
    return loginEnCurso;
  }
  // Guarda pref_concursos en localStorage para que el recuadro sepa si los avisos de concursos están activos.
  function guardarPrefc(t) {
    var antes = ls(K_PREFC), v = String(t.pref_concursos == null ? '' : t.pref_concursos);
    if (v === '1' || v === '0') lsSet(K_PREFC, v); else lsDel(K_PREFC);
    if (ls(K_PREFC) !== antes) pintar();
  }
  // Igual que osVincular, pero siempre (sin el "una vez por sesión") y sumando etiquetas al usuario identificado.
  // Primero login y después tags: si el usuario ya existía en OneSignal, lo anónimo no se le pasa.
  async function osVincularCon(tags) {
    try {
      var ext = await idExterno(); if (!ext) return;
      var id0 = identidad();
      osCola(function (OneSignal) {
        if (!sigueIgual(id0)) return;
        return osLogin(OneSignal, ext).then(function () {   // lo elegido ahora pisa lo conservado
          if (tags && tags.pref_concursos != null) lsSet(K_PREFC, String(tags.pref_concursos));
          if (tags && OneSignal.User && OneSignal.User.addTags) return OneSignal.User.addTags(tags);
        });
      });
    } catch (e) {}
  }
  // logout() deja la suscripción del navegador en un usuario anónimo nuevo, sin etiquetas: sin las pref_* deja de
  // estar en los segmentos de los masivos (concursos, blog). Se leen antes y se le ponen al anónimo.
  function osDesvincular() {
    loginEnCurso = null; loginExt = null;
    try { sessionStorage.removeItem(K_OS); } catch (e) {}
    var pref = {}, n = 0, salio = false;   // si se reintenta después del logout, solo se reintentan las etiquetas
    osCola(function (OneSignal) {
      if (!salio) {
        var t = {}; pref = {}; n = 0;
        try { t = (OneSignal.User && OneSignal.User.getTags && OneSignal.User.getTags()) || {}; } catch (e) {}
        Object.keys(t).forEach(function (k) {
          if (/^pref_/.test(k) && t[k] !== '' && t[k] != null) { pref[k] = String(t[k]); n++; }
        });
      }
      var paso = salio ? Promise.resolve() : OneSignal.logout().then(function () {
        salio = true;
        try { sessionStorage.removeItem(K_OS); } catch (e) {}   // por si un login de la cola terminó antes
        return new Promise(function (ok) { setTimeout(ok, 1000); });
      });
      return paso.then(function () {
        if (n && OneSignal.User && OneSignal.User.addTags) return OneSignal.User.addTags(pref);
      });
    });
  }

  // ---------- Recuadro "Avisarme antes del cierre" (página de favoritos) ----------
  function hayFavoritos() {
    var o = leerLocal();
    return Object.keys(o).some(function (id) { return o[id].charAt(0) === '1'; });
  }
  function esIOSsinApp() {
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var app = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    return ios && !app;
  }
  // Estado para el recuadro de favoritos. (Antes se llamaba estadoAvisos, igual que la función de Flechazo de más
  // abajo; la segunda declaración pisaba a esta y el recuadro nunca mostraba "bloqueado", "iPhone" ni "solo blog".)
  function estadoRecuadro() {
    if (esIOSsinApp()) return 'ios';
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return 'nosoporta';
    if (Notification.permission === 'denied') return 'bloqueado';
    if (vinculado() && Notification.permission === 'granted' && ls(K_OS_OFF) !== '1' && !sinSuscripcion) return ls(K_PREFC) === '0' ? 'sinconcursos' : 'activo';
    return 'inactivo';
  }
  function htmlAvisos() {
    if (!hayFavoritos()) return '';
    var est = estadoRecuadro();
    if (est === 'activo') {
      return '<p class="fc-av-linea"><i class="fa-solid fa-bell fc-av-ok"></i> <strong>Avisos activados</strong>'
        + ' <span class="fc-av-sub">\u00b7 antes del cierre de tus favoritos y cuando salgan tus resultados</span>'
        + ' <a href="#" class="fc-av-mini" data-fcs="noavisar">Dejar de avisarme</a></p>'
        + (mailActivo() || mailPend() ? htmlMailRecuadro() : '');
    }
    if (est === 'sinconcursos') {
      return '<div class="fc-av-cta"><i class="fa-solid fa-bell fc-av-ico"></i><div>'
        + '<p class="fc-av-tit"><strong>Tus avisos est\u00e1n activados solo para el blog</strong></p>'
        + '<p class="fc-av-sub">Activ\u00e1 tambi\u00e9n los de concursos y te avisamos antes del cierre de tus favoritos y cuando salgan tus resultados.</p>'
        + '<button type="button" class="btn-borrar btn-verde" data-fcs="concursos"><i class="fa-solid fa-bell"></i> Avisarme de concursos</button>'
        + '</div></div>';
    }
    // Sin notificaciones posibles en este navegador: los avisos van por mail
    if (est === 'bloqueado') {
      return '<p class="fc-av-linea fc-av-sub"><i class="fa-solid fa-triangle-exclamation fc-av-warn"></i> '
        + 'Bloqueaste las notificaciones de este sitio. Pod\u00e9s habilitarlas desde el candado de la barra de direcciones'
        + (mailActivo() ? '.' : ' o recibir los avisos por mail.') + '</p>' + htmlMailRecuadro(true);
    }
    if (est === 'ios') {
      return '<p class="fc-av-linea fc-av-sub"><i class="fa-solid fa-mobile-screen"></i> '
        + 'En iPhone y iPad el navegador todav\u00eda no nos deja mandarte notificaciones'
        + (mailActivo() ? '.' : ', pero te avisamos por mail: una semana antes y en los \u00faltimos d\u00edas de cada favorito, y cuando salgan tus resultados.') + '</p>'
        + htmlMailRecuadro(true) + HTML_TELEGRAM;
    }
    if (est === 'nosoporta') {
      return '<p class="fc-av-linea fc-av-sub"><i class="fa-solid fa-envelope"></i> '
        + 'Este navegador no muestra notificaciones' + (mailActivo() ? '.' : ', pero te avisamos por mail antes de que cierren tus favoritos y cuando salgan tus resultados.') + '</p>'
        + htmlMailRecuadro(true) + HTML_TELEGRAM;
    }
    if (avisoPend && !vinculado()) {
      return '<div class="fc-av-cta"><i class="fa-solid fa-bell fc-av-ico"></i><div>'
        + '<p class="fc-av-tit"><strong>\u00daltimo paso: eleg\u00ed c\u00f3mo guardar tu lista</strong></p>'
        + '<p class="fc-av-sub">Para avisarte necesitamos tu lista de favoritos en la nube. Es la misma sincronizaci\u00f3n que te deja verla en tus otros dispositivos.</p>'
        + '<div id="fc-sync-google" class="fc-sync-google"></div>'
        + '<div class="fc-sync-acciones">'
        + '<button type="button" class="btn-borrar btn-gris" data-fcs="avisocod"><i class="fa-solid fa-lock"></i> Seguir sin cuenta, con un c\u00f3digo</button>'
        + '<a href="#" class="fc-av-mini" data-fcs="avisocancel">Cancelar</a>'
        + '</div></div></div>';
    }
    return '<div class="fc-av-cta"><i class="fa-solid fa-bell fc-av-ico"></i><div>'
      + '<p class="fc-av-tit"><strong>Que no se te pase ning\u00fan cierre</strong></p>'
      + '<p class="fc-av-sub">Te avisamos una semana antes y en los \u00faltimos d\u00edas de cada favorito, y cuando salgan tus resultados.'
      + (vinculado() ? '' : ' Para eso tu lista se sincroniza: con tu cuenta de Google o con un c\u00f3digo, sin cuenta.') + '</p>'
      + '<button type="button" class="btn-borrar btn-verde" data-fcs="avisar"><i class="fa-solid fa-bell"></i> Avisarme antes del cierre</button>'
      + (vinculado() && !mailActivo() && !mailPend() && !verMail ? ' <a href="#" class="fc-av-mini" data-fcs="vermail">\u00bfPrefer\u00eds por mail?</a>' : '')
      + '</div></div>'
      + (vinculado() && (mailActivo() || mailPend() || verMail) ? htmlMailRecuadro() : '');
  }

  // Canal de Telegram de concursos: se ofrece donde el navegador no permite notificaciones. No reemplaza los avisos de sus favoritos.
  var HTML_TELEGRAM = '<p class="fc-av-linea fc-av-sub"><i class="fab fa-telegram-plane"></i> '
    + 'Adem\u00e1s, en nuestro <a href="https://t.me/finalescerradosconcursos" target="_blank" rel="noopener noreferrer">canal de Telegram</a> '
    + 'publicamos concursos destacados y resultados importantes.</p>';

  // ---------- Avisos por mail (para quien no puede o no quiere notificaciones del navegador) ----------
  // Google: mailg/<uid> = {ok, t}; el pipeline toma el correo de Firebase Auth. C\u00f3digo: mailk/<c\u00f3digo> = {m, t};
  // vale cuando el usuario confirma desde el mail que manda el Worker (/__mailconf) y el Worker anota la firma (c).
  // El pipeline (ConcursosNotificarFavoritos.py) manda por mail los avisos a quien no recibe el push.
  var K_MAIL = 'fc_mail';   // copia local: 'g' (Google, activo) | 'k:p:<correo>' (sin confirmar) | 'k:ok:<correo>'
  var K_MAIL_OFF = 'fc_mail_off';   // '1' = pidió dejar de recibirlos: no se le vuelve a ofrecer solo (el recuadro lo sigue mostrando)
  var MAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  var verMail = false;      // toc\u00f3 "\u00bfPrefer\u00eds por mail?" en el recuadro
  function mailLocal() { return ls(K_MAIL) || ''; }
  function mailActivo() { var v = mailLocal(); return v === 'g' || v.indexOf('k:ok:') === 0; }
  function mailPend() { var v = mailLocal(); return v.indexOf('k:p:') === 0 ? v.slice(4) : ''; }
  function mailDe() { var v = mailLocal(); return v === 'g' ? ((auth() || {}).email || '') : v.replace(/^k:(ok|p):/, ''); }
  var CSS_MAIL = '.fc-mail-form{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 4px}'
    + '.fc-mail-form input{flex:1 1 200px;min-width:0;box-sizing:border-box;padding:10px 16px;border-radius:30px;border:2px solid #ddd;font:inherit;font-size:15px;outline:none;text-transform:none;background:#fff;color:#1a1a1a}'
    + '.fc-mail-form input:focus{border-color:#2e8b57}'
    + '#fc-inv .fc-mail-form .fc-inv-btn{flex:1 1 100%}'
    + '.fc-mail-nl{display:flex;gap:6px;align-items:flex-start;flex:1 1 100%;font-size:13px;line-height:1.35;margin:4px 0 2px;cursor:pointer}'
    + '.fc-mail-nl input{margin:2px 0 0;flex:0 0 auto}'
    + 'body.dark-mode .fc-mail-form input{background:#2a2a2a;color:#eee;border-color:#444}';
  function cssMail() {
    if (document.getElementById('fc-mail-css')) return;
    var st = document.createElement('style'); st.id = 'fc-mail-css'; st.textContent = CSS_MAIL; document.head.appendChild(st);
  }
  // Casilla del newsletter (El sobre cerrado, MailRelay grupo General): marcada de entrada; queda en mailg/mailk como n
  // y el pipeline da de alta a quien la deja tildada (ConcursosNotificarFavoritos, corrida de las 00:00)
  var HTML_NL = '<label class="fc-mail-nl"><input type="checkbox" checked> <span>Tambi\u00e9n quiero recibir <i>El sobre cerrado</i>, '
    + 'el newsletter de Finales Cerrados (pod\u00e9s darte de baja desde cualquier env\u00edo)</span></label>';
  // Bot\u00f3n (Google) o campo de correo (c\u00f3digo). attr: 'fcs' (recuadro) o 'inv' (tarjeta)
  function formMail(attr) {
    cssMail();
    var clase = attr === 'inv' ? 'fc-inv-btn' : 'btn-borrar btn-verde';
    if (auth()) {
      return '<div class="fc-mail-form"><button type="button" class="' + clase + '" data-' + attr + '="mail"><i class="fa-solid fa-envelope"></i> Avisarme a '
        + esc((auth() || {}).email || 'mi correo') + '</button>' + HTML_NL + '</div>';
    }
    return '<form class="fc-mail-form" novalidate><input type="email" autocomplete="email" inputmode="email" placeholder="Tu correo" aria-label="Tu correo"'
      + (mailDe() ? ' value="' + esc(mailDe()) + '"' : '') + '>'
      + '<button type="submit" class="' + clase + '"><i class="fa-solid fa-envelope"></i> Avisarme por mail</button>' + HTML_NL + '</form>';
  }
  function quiereNewsletter(desde) {
    var c = desde && desde.querySelector ? desde.querySelector('.fc-mail-nl input') : null;
    return !!(c && c.checked);
  }
  function htmlMailRecuadro(sinPush) {
    if (!vinculado()) return sinPush ? '<p class="fc-av-sub">Para eso, guard\u00e1 tu lista en la nube (ac\u00e1 abajo).</p>' : '';
    if (mailActivo()) {
      return '<p class="fc-av-linea"><i class="fa-solid fa-envelope fc-av-ok"></i> <strong>Avisos por mail</strong>'
        + ' <span class="fc-av-sub">\u00b7 a ' + esc(mailDe()) + '</span> <a href="#" class="fc-av-mini" data-fcs="nomail">Dejar de recibirlos</a></p>';
    }
    if (mailPend()) {
      return '<p class="fc-av-linea fc-av-sub"><i class="fa-solid fa-envelope"></i> Te mandamos un mail a <strong>' + esc(mailPend())
        + '</strong> para confirmar (si no lo ves, revis\u00e1 el spam). <a href="#" class="fc-av-mini" data-fcs="mailreenv">Reenviar</a>'
        + ' <a href="#" class="fc-av-mini" data-fcs="nomail">Cancelar</a></p>';
    }
    return formMail('fcs');
  }
  // País (de /__geo del Worker) y zona horaria del navegador (minutos respecto de UTC: −180 en Argentina): con eso
  // el pipeline elige a qué hora mandar el mail en la zona de cada usuario (prueba de horarios, fxHorarios.py)
  async function zonaMail() {
    var z = { o: -new Date().getTimezoneOffset() };
    try {
      var r = await fetch('/__geo', { cache: 'no-store', priority: 'low' });
      var d = r.ok ? await r.json() : null;
      if (d && /^[A-Z]{2}$/.test(d.country || '')) z.p = d.country;
    } catch (e) {}
    return z;
  }
  var zonaRevisada = false;   // los pedidos anteriores a la zona horaria la reciben una sola vez por página
  async function urlMail() {
    var a = auth();
    if (a) { var tk = await token(); return tk ? DB + '/mailg/' + a.uid + '.json?auth=' + encodeURIComponent(tk) : null; }
    var c = codigo();
    return c ? DB + '/mailk/' + c + '.json' : null;
  }
  // Estado real en la nube (otro dispositivo pudo activarlo, confirmarlo o desactivarlo)
  async function refrescarMail() {
    if (!vinculado()) { if (mailLocal()) lsDel(K_MAIL); return; }
    try {
      var id0 = identidad(), url = await urlMail(); if (!url) return;
      var r = await fetch(url); if (!r.ok || !sigueIgual(id0)) return;
      var j = await r.json(), antes = mailLocal(), v = '';
      if (auth()) v = (j && j.ok === true) ? 'g' : '';
      else if (j && j.m) v = (j.c ? 'k:ok:' : 'k:p:') + String(j.m).toLowerCase();
      if (v) { lsSet(K_MAIL, v); lsDel(K_MAIL_OFF); } else lsDel(K_MAIL);
      if (auth() && j && j.ok === false) lsSet(K_MAIL_OFF, '1');   // lo apagó, acá o en otro dispositivo
      if (v !== antes) pintar();
      if (v && j && typeof j.o !== 'number' && !zonaRevisada) {
        zonaRevisada = true;
        var z0 = await zonaMail(), url2 = await urlMail();
        if (url2 && sigueIgual(id0)) await fetch(url2, { method: 'PATCH', body: JSON.stringify(z0) });
      }
    } catch (e) {}
  }
  async function activarMail(correo, newsletter) {
    var a = auth(), nl = !!newsletter;
    try {
      var url = await urlMail(); if (!url) throw new Error('sin destino');
      var z = await zonaMail();
      if (a) {
        var r = await fetch(url, { method: 'PUT', body: JSON.stringify({ ok: true, n: nl, t: { '.sv': 'timestamp' }, p: z.p, o: z.o }) });
        if (!r.ok) throw new Error('mailg');
        lsSet(K_MAIL, 'g');
        medir('mail_activado', { via: 'google', newsletter: nl ? '1' : '0' });
        toast('Listo: te vamos a avisar por mail' + (a.email ? ' a ' + a.email : ''));
      } else {
        correo = String(correo || '').trim().toLowerCase();
        if (!MAIL_OK.test(correo) || correo.length > 120) { toast('Revis\u00e1 el correo: no parece v\u00e1lido.', 'warning'); return false; }
        var r2 = await fetch(url, { method: 'PATCH', body: JSON.stringify({ m: correo, n: nl, t: { '.sv': 'timestamp' }, p: z.p, o: z.o }) });
        if (!r2.ok) throw new Error('mailk');
        lsSet(K_MAIL, 'k:p:' + correo);
        medir('mail_activado', { via: 'codigo', newsletter: nl ? '1' : '0' });
        if (await pedirConfirmacion()) toast('Te mandamos un mail a ' + correo + '. Confirmalo para empezar a recibir los avisos.');
        refrescarMail();   // si ese correo ya estaba confirmado, queda activo
      }
      lsDel(K_MAIL_OFF); lsDel(K_REOF_N);
      pintar();
      return true;
    } catch (e) {
      toast('No se pudo activar el aviso por mail. Prob\u00e1 de nuevo en un rato.', 'warning');
      return false;
    }
  }
  async function pedirConfirmacion(manual) {
    var c = codigo(); if (!c) return false;
    var aviso = 'No pudimos mandar el mail de confirmaci\u00f3n. Prob\u00e1 con "Reenviar" en Mis favoritos.';
    try {
      var r = await fetch('/__mailconf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: c }) });
      if (r.ok) {
        var j = await r.json().catch(function () { return {}; });
        if (j && j.ya) { refrescarMail(); return false; }
        if (manual) toast('Te reenviamos el mail de confirmaci\u00f3n.');
        return true;
      }
      if (r.status === 429) aviso = manual ? 'Ya te mandamos el mail hace un rato. Revis\u00e1 tambi\u00e9n la carpeta de spam.'
        : 'Guardamos tu correo. Si en un rato no te lleg\u00f3 el mail de confirmaci\u00f3n, toc\u00e1 "Reenviar" en Mis favoritos.';
    } catch (e) {}
    toast(aviso, 'warning');
    return false;
  }
  async function desactivarMail() {
    try {
      var g = !!auth(), url = await urlMail(); if (!url) throw new Error('sin destino');
      var r = await fetch(url, g ? { method: 'PUT', body: JSON.stringify({ ok: false, t: { '.sv': 'timestamp' } }) } : { method: 'DELETE' });
      if (!r.ok) throw new Error('mail');
      lsDel(K_MAIL); lsSet(K_MAIL_OFF, '1');
      medir('mail_desactivado', {});
      toast('Listo: no te vamos a mandar avisos por mail.');
      pintar();
    } catch (e) {
      toast('No se pudo desactivar. Prob\u00e1 de nuevo en un rato.', 'warning');
    }
  }
  // El permiso se pide dentro del clic (si no, el navegador bloquea el cartel). Con el SDK ya cargado lo
  // pide OneSignal; si Zaraz todavía no lo cargó, lo pide el navegador y OneSignal suscribe al llegar.
  async function pedirPermiso() {   // llamar dentro de un clic
    if (!('Notification' in window)) return 'nosoporta';
    var permiso, antes = Notification.permission;
    try {
      if (window.OneSignal && OneSignal.Notifications && OneSignal.Notifications.requestPermission) {
        await OneSignal.Notifications.requestPermission();
        permiso = Notification.permission;
      } else {
        permiso = await Notification.requestPermission();
      }
    } catch (e) { permiso = Notification.permission; }
    if (antes === 'default') medir('avisos_permiso', { resultado: permiso });   // solo cuando de verdad se mostró el cartel
    if (permiso !== 'granted') return permiso;
    lsDel(K_OS_OFF); lsDel(K_REOF_N); sinSuscripcion = false;
    try { sessionStorage.removeItem(K_OS); } catch (e) {}
    osCola(function (OneSignal) {
      var ps = OneSignal.User && OneSignal.User.PushSubscription;
      if (ps && ps.optedIn === false) return ps.optIn();
    });
    return permiso;
  }
  async function activarAvisos() {
    if (await pedirPermiso() !== 'granted') { pintar(); return; }
    if (!vinculado()) { avisoPend = true; pintar(); return; }   // sin lista en la nube no hay a quién avisar: que elija Google o código
    osVincularCon({ pref_concursos: '1' });
    medir('avisos_activados', {});
    toast('Listo: te vamos a avisar antes de que cierren tus favoritos y cuando salgan tus resultados');
    pintar();
  }
  function desactivarAvisos() {
    lsSet(K_OS_OFF, '1');
    osDesvincular();
    toast('Listo: no te vamos a avisar de tus favoritos ni de tus resultados');
    pintar();
  }
  function formatear(c) { return c.replace(/(.{4})(?=.)/g, '$1-'); }
  function enlaceCodigo(c) { return PAGINA + '#fcsync=' + c; }

  function nuevoCodigo() {
    var b = new Uint8Array(16), s = '';
    crypto.getRandomValues(b);
    for (var i = 0; i < 16; i++) s += ALFABETO[b[i] % 32];
    return s;
  }
  // Acepta el código con o sin guiones, o el enlace completo
  function normalizarCodigo(txt) {
    txt = String(txt || '');
    var m = txt.match(/fcsync=([A-Za-z0-9-]+)/);
    if (m) txt = m[1];
    var c = txt.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return COD_OK.test(c) ? c : null;
  }

  // ---------- Estado local ----------
  // { id: "estado|fecha" }, solo estados 1 (favorito) y 2 (ya participé).
  // En "ya participé" se suma el resultado si hay alguno: "2|fecha|r|fallo|texto" (texto con encodeURIComponent).
  // Claves del resultado: fcres_<id> (g/f/m/s), fcfallo_<id> (AAAA-MM-DD), fctxt_<id> (título del texto).
  var RES_OK = /^[gfms]$/, FALLO_OK = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
  function sufijoRes(r, l, x) {
    r = RES_OK.test(r || '') ? r : ''; l = FALLO_OK.test(l || '') ? l : ''; x = String(x || '').slice(0, 120);
    return (r || l || x) ? '|' + r + '|' + l + '|' + encodeURIComponent(x) : '';
  }
  function leerLocal() {
    var o = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k.indexOf('fav_') !== 0 || k.indexOf('fav_fecha_') === 0) continue;
        var id = k.slice(4), e = parseInt(localStorage.getItem(k), 10);
        if (!ID_OK.test(id) || (e !== 1 && e !== 2)) continue;
        o[id] = e + '|' + (localStorage.getItem('fav_fecha_' + id) || '')
          + (e === 2 ? sufijoRes(localStorage.getItem('fcres_' + id), localStorage.getItem('fcfallo_' + id), localStorage.getItem('fctxt_' + id)) : '');
      }
    } catch (err) {}
    return o;
  }
  function escribirRes(id, x) {   // aplica en este dispositivo el resultado que llegó de la nube
    var r = RES_OK.test(x.r || '') ? x.r : '', l = FALLO_OK.test(x.l || '') ? x.l : '', t = String(x.x || '').slice(0, 120);
    if (r) lsSet('fcres_' + id, r); else lsDel('fcres_' + id);
    if (l) lsSet('fcfallo_' + id, l); else lsDel('fcfallo_' + id);
    if (t) lsSet('fctxt_' + id, t); else lsDel('fctxt_' + id);
  }

  // Diferencias contra la última foto sincronizada. Así no hace falta tocar los scripts que
  // escriben fav_* (tema, listados de ConcursosPost.py, página de favoritos).
  function cambiosLocales() {
    var cur = leerLocal(), snap = jget(K_SNAP) || {}, pend = jget(K_PEND) || {};
    var ahora = Date.now(), out = {}, n = 0;
    function marca(id, val) { return (pend[id] && pend[id].v === val) ? pend[id].t : ahora; }
    Object.keys(cur).forEach(function (id) {
      // Lo subido al salir (pend) todavía no está en la foto: si difiere de lo actual, es un cambio
      if (cur[id] === snap[id] && !(pend[id] && pend[id].v !== cur[id])) return;
      var p = cur[id].split('|');
      out[id] = { e: +p[0], t: marca(id, cur[id]) };
      if (p[1]) out[id].f = p[1];
      if (p[2]) out[id].r = p[2];
      if (p[3]) out[id].l = p[3];
      if (p[4]) { try { out[id].x = decodeURIComponent(p[4]); } catch (e) {} }
      n++;
    });
    // Bajas: lo que estaba en la foto o en lo pendiente y ya no está acá
    Object.keys(snap).concat(Object.keys(pend)).forEach(function (id) {
      if ((id in cur) || (id in out)) return;
      out[id] = { e: 0, t: marca(id, '') };
      n++;
    });
    return { cur: cur, out: out, n: n };
  }

  // ---------- Destino en la base ----------
  async function token() {
    var a = auth(); if (!a) return null;
    if (a.it && a.exp > Date.now() + 60000) return a.it;
    var r = await fetch('https://securetoken.googleapis.com/v1/token?key=' + API_KEY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(a.rt)
    });
    if (!r.ok) { if (r.status === 400) desvincular(true); return null; }
    var j = await r.json();
    a.it = j.id_token; a.rt = j.refresh_token; a.exp = Date.now() + (+j.expires_in || 3600) * 1000;
    lsSet(K_AUTH, JSON.stringify(a));
    return a.it;
  }
  async function destino() {
    var a = auth();
    if (a) { var tk = await token(); return tk ? DB + '/favs/' + a.uid + '.json?auth=' + encodeURIComponent(tk) : null; }
    var c = codigo();
    return c ? DB + '/favk/' + c + '.json' : null;
  }
  function destinoInmediato() {   // para pagehide: sin pedidos previos
    var a = auth();
    if (a) return (a.it && a.exp > Date.now() + 5000) ? DB + '/favs/' + a.uid + '.json?auth=' + encodeURIComponent(a.it) : null;
    var c = codigo();
    return c ? DB + '/favk/' + c + '.json' : null;
  }

  // ---------- Sincronización ----------
  async function sincronizar(manual) {
    if (!vinculado() || enCurso) return;
    enCurso = true; ultimaSync = Date.now();
    var fallo = function () { if (manual) toast('No se pudo sincronizar. Probá más tarde.', 'warning'); };
    try {
      var url = await destino(); if (!url) { fallo(); return; }
      var c = cambiosLocales();
      var r = await fetch(url, { priority: 'low' });
      if (!r.ok) { fallo(); return; }
      var remoto = (await r.json()) || {};
      var snap = {}, aplicados = 0;
      Object.keys(c.cur).forEach(function (id) { snap[id] = c.cur[id]; });

      Object.keys(remoto).forEach(function (id) {
        var x = remoto[id] || {};
        if (!ID_OK.test(id)) return;
        if (c.out[id]) {   // conflicto: gana el cambio más reciente
          if ((+x.t || 0) > c.out[id].t) { delete c.out[id]; c.n--; } else return;
        }
        var actual = c.cur[id] ? c.cur[id].split('|') : ['0', ''];
        var eLoc = +actual[0], fLoc = actual[1];
        var eRem = (x.e === 1 || x.e === 2) ? x.e : 0;
        var resLoc = c.cur[id] ? c.cur[id].split('|').slice(2).join('|') : '';
        var resRem = eRem === 2 ? sufijoRes(x.r, x.l, x.x).slice(1) : '';
        if (eLoc !== eRem) {
          if (eRem) {
            lsSet('fav_' + id, String(eRem));
            if (x.f) lsSet('fav_fecha_' + id, x.f);
            if (eRem === 2) escribirRes(id, x);
            snap[id] = eRem + '|' + (x.f || fLoc || '') + (resRem ? '|' + resRem : '');
          } else {
            lsDel('fav_' + id); lsDel('fav_fecha_' + id);
            escribirRes(id, {});
            delete snap[id];
          }
          aplicados++;
        } else if (eRem === 2 && resRem !== resLoc) {
          escribirRes(id, x);
          if (x.f && !fLoc) lsSet('fav_fecha_' + id, x.f);
          snap[id] = eRem + '|' + (x.f || fLoc || '') + (resRem ? '|' + resRem : '');
          aplicados++;
        } else if (eRem && x.f && !fLoc) {
          lsSet('fav_fecha_' + id, x.f);
          snap[id] = eRem + '|' + x.f + (resLoc ? '|' + resLoc : '');
        }
      });

      if (c.n > 0) {
        var w = await fetch(url, { method: 'PATCH', body: JSON.stringify(c.out), priority: 'low' });
        if (!w.ok) { fallo(); return; }
      }
      lsSet(K_SNAP, JSON.stringify(snap));
      lsDel(K_PEND);

      if (aplicados > 0) {
        if (typeof window.actualizarCookie === 'function') { try { window.actualizarCookie(); } catch (e) {} }
        if (typeof window.actualizarCookieRes === 'function') { try { window.actualizarCookieRes(); } catch (e) {} }
        if (document.getElementById('lista-favoritos')) {
          toast('Se trajeron ' + aplicados + ' cambio(s) de tus otros dispositivos');
          setTimeout(function () { location.reload(); }, 900);
          return;
        }
      }
      if (manual) toast('Todo sincronizado');
    } catch (err) {
      fallo();
    } finally {
      enCurso = false;
      pintar();
    }
  }

  // ---------- Resumen de uso del año (v10.67) ----------
  // Los contadores de fc-core.js (fc_uso) se suman en usog/<uid>/<año> o usok/<código>/<año>. Se manda la diferencia con
  // lo ya enviado, como incremento del servidor: así dos dispositivos se suman en lugar de pisarse, y no hay que leer nada.
  // Como mucho un envío por día y por navegador. fc_uso_env = {h: huella de la identidad, d: día del envío, v: lo enviado}.
  var K_USO = 'fc_uso', K_USO_ENV = 'fc_uso_env', USO_OK = /^([lbaf]|m(0[1-9]|1[0-2]))$/;
  function huella(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
  async function urlUso() {
    var a = auth();
    if (a) { var tk = await token(); return tk ? DB + '/usog/' + a.uid + '.json?auth=' + encodeURIComponent(tk) : null; }
    var c = codigo();
    return c ? DB + '/usok/' + c + '.json' : null;
  }
  async function subirUso() {
    try {
      var id0 = identidad(), uso = jget(K_USO); if (!id0 || !uso) return;
      var hoy = new Date().toISOString().slice(0, 10), h = huella(id0), env = jget(K_USO_ENV) || {};
      if (env.h !== h) env = { h: h, v: {} };   // otra cuenta u otro código: allá todavía no hay nada de este navegador
      if (env.d === hoy) return;
      var out = {}, v = {}, n = 0;
      Object.keys(uso).forEach(function (y) {
        if (!/^20[2-9][0-9]$/.test(y)) return;
        var ya = (env.v || {})[y] || {}; v[y] = {};
        Object.keys(uso[y]).forEach(function (k) {
          var x = uso[y][k]; if (!USO_OK.test(k) || typeof x !== 'number') return;
          v[y][k] = x;
          if (x !== (ya[k] || 0)) { out[y + '/' + k] = { '.sv': { increment: x - (ya[k] || 0) } }; n++; }
        });
      });
      if (!n) return;
      var url = await urlUso(); if (!url || !sigueIgual(id0)) return;
      lsSet(K_USO_ENV, JSON.stringify({ h: h, d: hoy, v: env.v || {} }));   // otra pestaña abierta ya no lo manda
      var r = await fetch(url, { method: 'PATCH', body: JSON.stringify(out), priority: 'low' });
      if (r.ok && sigueIgual(id0)) lsSet(K_USO_ENV, JSON.stringify({ h: h, d: hoy, v: v }));   // si falló, va mañana con lo de mañana
    } catch (e) {}
  }

  // Al salir de la página: sube lo pendiente sin esperar respuesta y guarda la hora real del cambio
  function empujarAlSalir() {
    if (!vinculado()) return;
    var c = cambiosLocales(); if (!c.n) return;
    var pend = {};
    Object.keys(c.out).forEach(function (id) { pend[id] = { v: c.cur[id] || '', t: c.out[id].t }; });
    lsSet(K_PEND, JSON.stringify(pend));
    var url = destinoInmediato(); if (!url) return;
    try { fetch(url, { method: 'PATCH', body: JSON.stringify(c.out), keepalive: true }); } catch (e) {}
  }

  // Al vincular (Google o código): se suma todo lo local a lo que ya haya guardado
  function empezarDeCero() { lsDel(K_SNAP); lsDel(K_PEND); }

  function desvincular(silencioso) {
    lsDel(K_AUTH); lsDel(K_COD); lsDel(K_SNAP); lsDel(K_PEND); lsDel(K_PREFC); lsDel(K_MAIL); lsDel(K_MAIL_OFF); lsDel(K_REOF_N);
    try { sessionStorage.removeItem('fc_inv_ses'); } catch (e) {}   // si vuelve a guardar algo, se le ofrece de nuevo
    osDesvincular();
    if (!silencioso) toast('Este dispositivo dejó de sincronizar. Tus concursos siguen guardados acá.');
    pintar();
  }

  // Supresión: borra la lista guardada en la base y desvincula este dispositivo (los datos locales quedan)
  async function borrarNube() {
    if (!window.confirm('¿Borrar tu lista sincronizada de la nube? En este dispositivo tus concursos siguen guardados.')) return;
    try {
      var url = await destino();
      if (!url) throw new Error('sin destino');
      var r = await fetch(url, { method: 'DELETE' });
      if (!r.ok) throw new Error('borrado');
      var uu = await urlUso(), ru = uu ? await fetch(uu, { method: 'DELETE' }) : null;   // y el resumen de uso del año
      if (!ru || !ru.ok) { toast('Borramos tu lista, pero no tu resumen de uso. Probá de nuevo.', 'warning'); return; }
      lsDel(K_USO_ENV);
      try { var um = await urlMail(); if (um) await fetch(um, { method: 'DELETE' }); } catch (e) {}   // y el pedido de avisos por mail
      desvincular(true);
      toast('Listo: borramos tu lista de la nube. Tus concursos siguen en este dispositivo.');
    } catch (e) {
      toast('No se pudo borrar. Probá de nuevo o escribinos.', 'warning');
    }
  }

  // ---------- Google ----------
  function cargarGIS() {
    if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
    if (gisPromesa) return gisPromesa;
    gisPromesa = new Promise(function (ok, mal) {
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.onload = ok; s.onerror = function () { gisPromesa = null; mal(); };
      document.head.appendChild(s);
    });
    return gisPromesa;
  }
  function iniciarGIS() {
    return cargarGIS().then(function () {
      if (!gisIniciado) {
        google.accounts.id.initialize({
          client_id: CLIENT_ID, callback: alVolverDeGoogle,
          auto_select: false, cancel_on_tap_outside: true, itp_support: true, use_fedcm_for_prompt: true
        });
        gisIniciado = true;
      }
    });
  }
  function montarBotonGoogle(el) {
    el = el || document.getElementById('fc-sync-google'); if (!el) return;
    // El iframe de Google es claro: con el sitio en oscuro (color-scheme: dark) el navegador le pinta un fondo
    // opaco y queda un rectángulo blanco detrás del botón. Con el mismo esquema que el iframe, el fondo es transparente.
    el.style.colorScheme = 'light';
    iniciarGIS().then(function () {
      google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'es' });
    }).catch(function () { el.textContent = 'No se pudo cargar el botón de Google.'; });
  }
  // One Tap de Google: una vez por sesión, solo si hay algo guardado (favorito o "ya participé") y sin la tarjeta
  // abierta. En favoritos siempre; en listados y fichas, solo si en esta sesión no salió ya la tarjeta de invitación
  // (para no insistir dos veces). En Flechazo no: tiene su propia invitación.
  var K_ONETAP = 'fc_onetap_ses', K_INV = 'fc_inv_ses';
  function sesion(k) { try { return sessionStorage.getItem(k) === '1'; } catch (e) { return true; } }
  function marcarSesion(k) { try { sessionStorage.setItem(k, '1'); } catch (e) {} }
  function hayGuardados() {
    var o = leerLocal();
    return Object.keys(o).some(function (id) { var e = o[id].charAt(0); return e === '1' || e === '2'; });
  }
  function oneTap() {
    if (vinculado() || sesion(K_ONETAP) || !hayGuardados() || document.getElementById('fc-inv')) return;
    if (document.documentElement.classList.contains('fc-mazo')) return;
    if (!document.getElementById('lista-favoritos') && sesion(K_INV)) return;
    marcarSesion(K_ONETAP);
    iniciarGIS().then(function () { google.accounts.id.prompt(); medir('onetap_pedido', { origen: 'onetap' }); }).catch(function () {});
  }
  function avisarVinculado(pidioAvisos) {
    if (pidioAvisos) { osVincularCon({ pref_concursos: '1' }); medir('avisos_activados', {}); cerrarInvitacion(); }   // venía de "Avisarme" (permiso ya concedido en el clic)
    else if (puedePedirAvisos()) mostrarPreferencias('pedir');
    else if (avisosConcedidos()) { cerrarInvitacion(); revisarPrefs(); }
    else if (!document.documentElement.classList.contains('fc-mazo')) {
      // Sin notificaciones posibles (iPhone sin la web instalada, bloqueadas, sin soporte): ofrecer el mail
      var c0 = document.getElementById('fc-inv'), part0 = !!(c0 && c0.getAttribute('data-motivo') === 'participe');
      refrescarMail().then(function () { if (mailActivo() || mailPend()) cerrarInvitacion(); else mostrarMail(part0); });
    } else cerrarInvitacion();
    try { window.dispatchEvent(new CustomEvent('fc-sync-vinculado')); } catch (e) {}
  }
  function avisosConcedidos() {
    return !esIOSsinApp() && ('Notification' in window) && Notification.permission === 'granted' && ls(K_OS_OFF) !== '1';
  }
  // Ya tenía las notificaciones activadas: si no tiene las de concursos (p. ej. eligió solo Blog en el cartel de
  // OneSignal), se le ofrece sumarlas sin volver a pedir el permiso.
  async function revisarPrefs() {
    try {
      var ext = await idExterno(); if (!ext) return;
      var id0 = identidad();
      osCola(function (OneSignal) {
        if (!sigueIgual(id0)) return;
        return osLogin(OneSignal, ext).then(function (t) {
          var pc = t.pref_concursos == null ? '' : String(t.pref_concursos);
          if (pc === '0') mostrarPreferencias('guardar', t.pref_blog);   // eligió explícitamente sin concursos
          else if (pc !== '1') {   // sin etiqueta (suscriptor viejo): ya aceptó avisos y concursos es obligatorio al sincronizar
            lsSet(K_PREFC, '1');
            if (OneSignal.User && OneSignal.User.addTags) OneSignal.User.addTags({ pref_concursos: '1' });
          }
        });
      });
    } catch (e) {}
  }
  // Solo si el navegador todavía no respondió el permiso (ni lo aceptó ni lo bloqueó)
  function puedePedirAvisos() {
    return !esIOSsinApp() && ('Notification' in window) && ('serviceWorker' in navigator) && Notification.permission === 'default';
  }
  // Para otras páginas (Flechazo): en qué punto están los avisos de concursos de este navegador.
  // 'sincuenta' no vinculado · 'pedir' nunca respondió el permiso · 'guardar' tiene avisos pero eligió sin concursos
  // · 'activo' ya los recibe · 'no' bloqueados, iPhone sin la web instalada o pidió "Dejar de avisarme"
  function estadoAvisos() {
    if (!vinculado()) return 'sincuenta';
    if (puedePedirAvisos()) return 'pedir';
    if (avisosConcedidos()) return ls(K_PREFC) === '0' ? 'guardar' : 'activo';
    return 'no';
  }
  // Abre la tarjeta de preferencias que corresponda (llamar desde un clic: 'pedir' pide el permiso)
  function ofrecerAvisos() {
    var e = estadoAvisos();
    if (e === 'pedir') mostrarPreferencias('pedir');
    else if (e === 'guardar') revisarPrefs();   // lee las etiquetas del servidor y muestra "Guardar" si hace falta
    return e;
  }

  // ---------- Invitación al guardar algo sin estar sincronizado (una vez por sesión) ----------
  var ICO_NUBE = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19H7a5 5 0 1 1 1.1-9.9A6 6 0 0 1 19.5 11a4 4 0 0 1-2 8z"/><path d="M12 16v-5M9.5 13.5 12 11l2.5 2.5"/></svg>';
  var ICO_CAMPANA = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
  var CSS_INV = '#fc-inv{position:fixed;left:50%;bottom:16px;transform:translate(-50%,24px);opacity:0;transition:opacity .25s,transform .25s;z-index:99990;width:calc(100% - 24px);max-width:400px;box-sizing:border-box;background:#fff;color:#1a1a1a;border-radius:16px;box-shadow:0 10px 36px rgba(0,0,0,.28);padding:16px 16px 12px;font-family:inherit;line-height:1.45}'
    + '#fc-inv.fc-inv-ver{opacity:1;transform:translate(-50%,0)}'
    + '#fc-inv .fc-inv-cab{display:flex;gap:12px;align-items:flex-start;padding-right:22px}'
    + '#fc-inv .fc-inv-ico{color:#CD2122;flex-shrink:0;margin-top:2px}'
    + '#fc-inv strong{display:block;font-size:16px;margin-bottom:2px}'
    + '#fc-inv p{margin:0;font-size:14px;color:#4a4a4a}'
    + '#fc-inv .fc-inv-g{min-height:44px;margin:12px 0 6px;display:flex;justify-content:center}'
    + '#fc-inv .fc-inv-pie{display:flex;justify-content:space-between;align-items:center;font-size:13px}'
    + '#fc-inv .fc-inv-pie a,#fc-inv .fc-inv-pie button{color:#5f5f5f;background:none;border:0;padding:6px 0;font:inherit;cursor:pointer;text-decoration:underline}'
    + '#fc-inv .fc-inv-ops{display:flex;flex-direction:column;gap:8px;margin:12px 0}'
    + '#fc-inv .fc-inv-op{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.4;cursor:pointer}'
    + '#fc-inv .fc-inv-fijo{cursor:default}'
    + '#fc-inv .fc-inv-op input{width:18px;height:18px;margin:1px 0 0;flex-shrink:0;accent-color:#CD2122}'
    + '#fc-inv .fc-inv-btn{display:block;width:100%;min-height:44px;border:0;border-radius:22px;background:#CD2122;color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer}'
    + '#fc-inv .fc-inv-pie-der{justify-content:flex-end}'
    + '#fc-inv .fc-inv-x{position:absolute;top:8px;right:8px;width:32px;height:32px;border:0;background:none;color:#5f5f5f;font-size:22px;line-height:1;cursor:pointer;border-radius:50%}'
    + 'body.dark-mode #fc-inv{background:#1f1f1f;color:#f1f1f1;box-shadow:0 10px 36px rgba(0,0,0,.6)}'
    + 'body.dark-mode #fc-inv p{color:#c8c8c8}'
    + 'body.dark-mode #fc-inv .fc-inv-pie a,body.dark-mode #fc-inv .fc-inv-pie button,body.dark-mode #fc-inv .fc-inv-x{color:#b0b0b0}'
    + '@media (prefers-reduced-motion:reduce){#fc-inv{transition:none}}';
  function cerrarInvitacion() {
    var c = document.getElementById('fc-inv'); if (!c) return;
    c.classList.remove('fc-inv-ver');
    var t = document.getElementById('toast-container'); if (t) t.style.bottom = '';
    setTimeout(function () { edicion = false; if (c.parentNode) c.parentNode.removeChild(c); }, 300);
  }
  // Crea (o reutiliza) la tarjeta flotante y le pone el contenido. `tipo` queda en data-tipo (para medir) y el
  // origen del embudo se fija al crearla: si la tarjeta sigue de un paso a otro, conserva de dónde arrancó.
  function tarjeta(html, tipo) {
    if (!document.getElementById('fc-inv-css')) {
      var st = document.createElement('style'); st.id = 'fc-inv-css'; st.textContent = CSS_INV; document.head.appendChild(st);
    }
    var c = document.getElementById('fc-inv'), nueva = !c;
    if (nueva) {
      var orig = origen();
      c = document.createElement('div');
      c.id = 'fc-inv'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-labelledby', 'fc-inv-tit');
      c.setAttribute('data-origen', orig);
      c.addEventListener('click', function (ev) {
        var b = ev.target.closest && ev.target.closest('[data-inv]'); if (!b) return;
        var acc = b.getAttribute('data-inv');
        if (acc === 'cerrar') { medir('sync_tarjeta_cerrada', { tipo: c.getAttribute('data-tipo') || '' }); avisoPend = false; cerrarInvitacion(); }
        else if (acc === 'avisos') activarDesdeTarjeta();
        else if (acc === 'guardar') guardarDesdeTarjeta();
        else if (acc === 'avisarsync') avisarYGuardar();
        else if (acc === 'sologuardar') { avisoPend = false; mostrarGuardar(c.getAttribute('data-motivo') === 'participe'); }
        else if (acc === 'avisocod') { avisoPend = false; vincularCodigo(nuevoCodigo(), 'aviso'); }
        else if (acc === 'pormail') mostrarMail(c.getAttribute('data-motivo') === 'participe', 'elegido');
        else if (acc === 'mail') { activarMail(null, quiereNewsletter(c)).then(function (ok) { if (ok) cerrarInvitacion(); }); }
      });
      document.body.appendChild(c);
    }
    if (tipo) c.setAttribute('data-tipo', tipo);
    c.innerHTML = html;
    requestAnimationFrame(function () {
      c.classList.add('fc-inv-ver');
      var t = document.getElementById('toast-container'); if (t) t.style.setProperty('bottom', (c.offsetHeight + 28) + 'px', 'important');   // el tema lo fija con !important
    });
    return c;
  }
  var X_CERRAR = '<button type="button" class="fc-inv-x" data-inv="cerrar" aria-label="Cerrar">×</button>';
  function cabecera(ico, titulo, texto) {
    return '<div class="fc-inv-cab"><span class="fc-inv-ico">' + ico + '</span><div>'
      + '<strong id="fc-inv-tit">' + titulo + '</strong><p>' + texto + '</p></div></div>';
  }
  // Avisar si abre una nueva edición (fichas cerradas, fc-cl.js). El aviso lo manda ConcursosNotificarFavoritos.py a quien tiene el
  // concurso en su lista; acá solo cambian los textos de las tarjetas. `edicion` vale hasta que se cierra la tarjeta.
  var edicion = false, sinInvitar = false;
  function motivoDe(part) { return part ? 'participe' : edicion ? 'edicion' : 'favorito'; }
  function recibeAvisos() { return vinculado() && ((avisosConcedidos() && !sinSuscripcion && ls(K_PREFC) !== '0') || mailActivo()); }
  // Llamar desde un clic. guardar(): marca el concurso como favorito, si todavía no lo está
  function avisarEdicion(guardar) {
    sinInvitar = true;   // guardar() dispararía la invitación común
    try { guardar(); } finally { sinInvitar = false; }
    medir('aviso_edicion', { estado: recibeAvisos() ? 'activo' : vinculado() ? 'sin_canal' : 'sin_nube' });
    if (recibeAvisos()) { toast('Listo: si abre una nueva edici\u00f3n, te avisamos'); return; }
    edicion = true;
    marcarSesion(K_INV);
    var puede = !esIOSsinApp() && ('Notification' in window) && ('serviceWorker' in navigator) && Notification.permission !== 'denied';
    if (!vinculado()) { if (puedePedirAvisos()) mostrarAvisar(false); else mostrarGuardar(false); }
    else if (puede) mostrarPreferencias('pedir', null, tituloAviso(false));
    else if (mailPend()) { edicion = false; toast('Falta confirmar tu correo: busc\u00e1 el mail que te mandamos', 'warning'); }
    else mostrarMail(false);
  }
  function tituloAviso(part) {
    if (edicion && !part) return '¿Te avisamos si abre una nueva edici\u00f3n?';
    return part ? '¿Te avisamos cuando salga el resultado?' : '¿Te avisamos antes de que cierre?';
  }
  // modo 'pedir': todavía no respondió el permiso; 'guardar': ya lo concedió, solo se eligen las etiquetas.
  // titulo (opcional): reemplaza "¡Listo, tus concursos están en la nube!" (lo usa el pedido al guardar algo ya sincronizado)
  // op (opcional, reofrecerAvisos): texto = reemplaza la bajada; mail = suma "Prefiero por mail"
  function mostrarPreferencias(modo, blogActual, titulo, op) {
    op = op || {};
    var guardar = modo === 'guardar', blogOn = String(blogActual) !== '0';
    var chk = function (tag, txt, sub, fijo) {   // fijo: marcado y sin poder desmarcar (es el motivo de sincronizar)
      var on = fijo || tag !== 'pref_blog' || blogOn;
      return '<label class="fc-inv-op' + (fijo ? ' fc-inv-fijo' : '') + '"><input type="checkbox" data-tag="' + tag + '"' + (on ? ' checked' : '') + (fijo ? ' disabled' : '') + '> <span><b>' + txt + '</b> ' + sub + '</span></label>';
    };
    tarjeta(X_CERRAR
      + cabecera(ICO_CAMPANA, titulo || '¡Listo, tus concursos están en la nube!',
        op.texto ? op.texto : guardar ? 'Ya tenés los avisos activados. ¿Qué querés recibir?'
          : (titulo ? 'Tu lista ya está en la nube. ¿Qué querés que te avisemos?' : '¿Qué querés que te avisemos?'))
      + '<div class="fc-inv-ops">'
      + chk('pref_concursos', 'Concursos:', (edicion ? 'nuevas ediciones de los que guardaste, ' : '') + 'tus favoritos antes del cierre y los resultados de donde participaste', true)
      + chk('pref_blog', 'Blog:', 'artículos nuevos')
      + '</div>'
      + '<button type="button" class="fc-inv-btn" data-inv="' + (guardar ? 'guardar' : 'avisos') + '">' + (guardar ? 'Guardar' : 'Activar avisos') + '</button>'
      + '<div class="fc-inv-pie' + (op.mail ? '"><button type="button" data-inv="pormail">Prefiero por mail</button>' : ' fc-inv-pie-der">')
      + '<button type="button" data-inv="cerrar">Ahora no</button></div>',
      guardar ? 'preferencias_guardar' : 'preferencias');
  }
  function tagsDeTarjeta(c) {
    var tags = {};
    [].forEach.call(c.querySelectorAll('input[data-tag]'), function (i) { tags[i.getAttribute('data-tag')] = i.checked ? '1' : '0'; });
    tags.pref_concursos = '1';   // siempre: es lo que se activa al sincronizar
    return tags;
  }
  function avisoListo(tags) {
    toast((edicion ? 'Listo: si abre una nueva edici\u00f3n, te avisamos. Tambi\u00e9n' : 'Listo: te vamos a avisar') + ' antes de que cierren tus favoritos y cuando salgan tus resultados' + (tags.pref_blog === '1' ? ' y cuando haya artículos nuevos' : ''));
  }
  function guardarDesdeTarjeta() {
    var c = document.getElementById('fc-inv'); if (!c) return;
    var tags = tagsDeTarjeta(c);
    medir('avisos_activados', { blog: tags.pref_blog || '' });
    cerrarInvitacion();
    osVincularCon(tags);
    avisoListo(tags);
    pintar();
  }
  async function activarDesdeTarjeta() {
    var c = document.getElementById('fc-inv'); if (!c) return;
    var tags = tagsDeTarjeta(c);
    var permiso = await pedirPermiso();
    // Al volver a ofrecer: si bloqueó las notificaciones, queda el mail
    if (permiso === 'denied' && c.getAttribute('data-reof') === '1' && ofrecibleMail() && document.getElementById('fc-inv')) {
      pintar(); mostrarMail(c.getAttribute('data-motivo') === 'participe', 'reoferta'); return;
    }
    if (permiso !== 'granted') {
      cerrarInvitacion();
      if (permiso === 'denied') toast('El navegador bloqueó los avisos. Podés habilitarlos desde el candado de la barra de direcciones.', 'warning');
      pintar(); return;
    }
    medir('avisos_activados', { blog: tags.pref_blog || '' });
    cerrarInvitacion();
    osVincularCon(tags);
    avisoListo(tags);
    pintar();
  }

  // ---------- Pedidos al guardar algo (favorito o "ya participé") desde listados, fichas o favoritos ----------
  // Sin sincronizar (una vez por sesión): si el navegador todavía puede preguntar por los avisos, la tarjeta ofrece
  // el aviso ("¿Te avisamos antes de que cierre?" / "...cuando salga el resultado?") y la nube es el medio: el clic
  // pide el permiso y después se elige Google o código. Si no puede (iPhone sin la web instalada, bloqueado, ya
  // concedido o sin soporte), la tarjeta de siempre: guardar en la nube con Google.
  // Ya sincronizado y sin haber respondido nunca el permiso: la tarjeta de avisos, como mucho una vez cada 7 días.
  var K_REOF_N = 'fc_av_reof_n';   // veces seguidas que se volvió a ofrecer sin que activara nada (reofrecerAvisos)
  var K_AVREP = 'fc_av_rep_ts', AVREP_MS = 7 * 86400000;
  function invitar(estadoNuevo) {
    if (sinInvitar) return;
    if (sesion(K_INV) || document.getElementById('fc-inv')) return;
    if (document.documentElement.classList.contains('fc-mazo')) return;   // Flechazo tiene su propia invitación
    var part = +estadoNuevo === 2;
    edicion = !part && !!(window.FC && window.FC.fichaCerrada);   // corazón en una ficha cerrada: ya no hay cierre que avisar
    if (vinculado()) {
      var sinPush = !puedePedirAvisos() && !avisosConcedidos();   // iPhone sin la web instalada, bloqueadas o sin soporte
      if (!puedePedirAvisos() && !(sinPush && !mailActivo() && !mailPend())) return;
      var ult = parseInt(ls(K_AVREP) || '0', 10) || 0;
      if (Date.now() - ult < AVREP_MS) return;
      marcarSesion(K_INV);
      lsSet(K_AVREP, String(Date.now()));
      if (sinPush) { mostrarMail(part); return; }
      mostrarPreferencias('pedir', null, tituloAviso(part));
      document.getElementById('fc-inv').setAttribute('data-tipo', 'avisos');
      medir('sync_tarjeta', { tipo: 'avisos', motivo: motivoDe(part) });
      return;
    }
    marcarSesion(K_INV);
    if (puedePedirAvisos()) mostrarAvisar(part);
    else mostrarGuardar(part);
  }
  function mostrarAvisar(part) {
    var c = tarjeta(X_CERRAR
      + cabecera(ICO_CAMPANA, tituloAviso(part), part
        ? 'Te mandamos una notificación apenas se publique el fallo. Para eso guardamos tus participaciones en la nube, y así tampoco se pierden si cambiás de celu.'
        : edicion ? 'Si este concurso vuelve a abrir, te mandamos una notificación. Para eso guardamos tus favoritos en la nube, y así tampoco se pierden si cambiás de celu.'
        : 'Te mandamos una notificación una semana antes y en los últimos días. Para eso guardamos tus favoritos en la nube, y así tampoco se pierden si cambiás de celu.')
      + '<div class="fc-inv-ops"><button type="button" class="fc-inv-btn" data-inv="avisarsync">Avisarme</button></div>'
      + '<div class="fc-inv-pie"><button type="button" data-inv="sologuardar">Solo guardar, sin avisos</button>'
      + '<button type="button" data-inv="cerrar">Ahora no</button></div>', 'avisar');
    c.setAttribute('data-motivo', part ? 'participe' : 'favorito');
    medir('sync_tarjeta', { tipo: 'avisar', motivo: motivoDe(part) });
  }
  function mostrarGuardar(part) {
    var c = document.getElementById('fc-inv'), cambio = !!c;   // viene de "Solo guardar" o de un permiso no concedido
    var concedido = avisosConcedidos();
    var texto = concedido
      ? 'Ya tenés las notificaciones activadas: guardá tu lista en la nube y te avisamos. Además, la tenés en todos tus dispositivos.'
      : 'Por ahora ' + (part ? 'está' : 'están') + ' solo en este navegador: si lo borrás o cambiás de celu, se pierde' + (part ? '' : 'n') + '. Con Google ' + (part ? 'lo' : 'los') + ' tenés en todos tus dispositivos.'
        + (esIOSsinApp() ? ' En iPhone, Safari puede borrar los datos de un sitio si no entrás por una semana.' : '')
        + (!puedePedirAvisos() ? ' Y así también te podemos avisar por mail.' : '');
    c = tarjeta(X_CERRAR
      + cabecera(ICO_NUBE, concedido ? tituloAviso(part) : (part ? 'No pierdas tu historial de participaciones' : edicion ? 'Guardá tu lista en la nube y te avisamos' : 'Guardá tus concursos en la nube'), texto)
      + '<div class="fc-inv-g" id="fc-inv-g"></div>'
      + '<div class="fc-inv-pie"><a href="/p/mis-concursos-favoritos.html#fc-sync-box">Prefiero un código, sin cuenta</a>'
      + '<button type="button" data-inv="cerrar">Ahora no</button></div>', 'guardar');
    c.setAttribute('data-motivo', part ? 'participe' : 'favorito');
    montarBotonGoogle(document.getElementById('fc-inv-g'));
    if (!cambio) medir('sync_tarjeta', { tipo: 'guardar', motivo: motivoDe(part) });
  }
  var ICO_SOBRE = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
  // Tarjeta de avisos por mail: para quien ya sincroniza y no puede recibir notificaciones en este navegador
  // via: 'elegido' (tocó "Prefiero por mail": el navegador sí puede) o 'reoferta' (reofrecerAvisos); vacío = al guardar algo
  function mostrarMail(part, via) {
    var c = tarjeta(X_CERRAR
      + cabecera(ICO_SOBRE, via ? '\u00bfTe avisamos por mail ' + cuandoAvisa(part) + '?' : part ? '\u00bfTe avisamos por mail cuando salga el resultado?' : edicion ? '\u00bfTe avisamos por mail si abre una nueva edici\u00f3n?' : '\u00bfTe avisamos por mail antes de que cierre?',
        (via === 'elegido' ? 'Te escribimos' : 'En este navegador no podemos mandarte notificaciones, pero te mandamos los mismos avisos por mail:') + (edicion ? ' si abre una nueva edici\u00f3n,' : '') + ' antes del cierre de tus favoritos y cuando salgan tus resultados.'
        + (auth() ? '' : ' Te vamos a pedir que confirmes el correo.'))
      + '<div class="fc-inv-ops">' + formMail('inv') + '</div>'
      + '<div class="fc-inv-pie fc-inv-pie-der"><button type="button" data-inv="cerrar">Ahora no</button></div>', 'mail');
    c.setAttribute('data-motivo', part ? 'participe' : 'favorito');
    medir('sync_tarjeta', { tipo: 'mail', motivo: via || motivoDe(part) });
  }

  // ---------- Volver a ofrecer los avisos al entrar a Mis favoritos ----------
  // Para quien ya sincroniza y no tiene ningún canal: ni push ni mail (la mayoría de las listas, según el pipeline).
  // · Nunca respondió el permiso, o lo dio y OneSignal no tiene la suscripción → tarjeta de avisos, con salida al mail.
  // · Bloqueadas, iPhone sin la web instalada o sin soporte → tarjeta de mail.
  // No se le ofrece a quien tocó "Dejar de avisarme", eligió recibir solo el blog o ya recibe el mail. El mail tampoco
  // a quien lo apagó. Espera desde la última tarjeta (fc_av_rep_ts, la misma de invitar): 7 días, y se duplica cada vez
  // que se mostró sin que activara nada (7, 14, 28 y 56 días como máximo).
  function cuandoAvisa(part) { return part ? 'cuando salgan tus resultados' : 'antes de que cierren tus favoritos'; }
  function ofrecibleMail() { return !mailActivo() && !mailPend() && ls(K_MAIL_OFF) !== '1'; }
  function tocaReofrecer() {
    if (!document.getElementById('fc-sync-box') || !vinculado() || !hayGuardados()) return false;
    if (sesion(K_INV) || document.getElementById('fc-inv')) return false;
    if (mailActivo() || mailPend() || ls(K_OS_OFF) === '1') return false;
    var n = Math.min(parseInt(ls(K_REOF_N) || '0', 10) || 0, 4), ult = parseInt(ls(K_AVREP) || '0', 10) || 0;
    return Date.now() - ult >= AVREP_MS * Math.pow(2, Math.max(0, n - 1));
  }
  function reofrecerAvisos() {
    if (!tocaReofrecer()) return;
    if (puedePedirAvisos()) { mostrarReoferta(false); return; }
    if (avisosConcedidos()) { revisarSuscripcion(); return; }
    if (ofrecibleMail()) mostrarReoferta(true);
  }
  // Con el permiso dado hay que preguntarle a OneSignal: login() recién funciona con el SDK iniciado (osCola reintenta)
  // y al terminar ya se sabe si hay suscripción. Se mira dos veces por si la está creando en ese momento.
  async function revisarSuscripcion() {
    try {
      var ext = await idExterno(); if (!ext) return;
      var id0 = identidad();
      var recibe = function (OneSignal) { var ps = OneSignal.User && OneSignal.User.PushSubscription; return !!(ps && ps.optedIn && ps.token); };
      osCola(function (OneSignal) {
        if (!sigueIgual(id0)) return;
        return osLogin(OneSignal, ext).then(function (t) {
          if (recibe(OneSignal) || String(t.pref_concursos) === '0') return;
          setTimeout(function () {
            if (!sigueIgual(id0) || recibe(OneSignal) || !avisosConcedidos()) return;
            if (!(OneSignal.Notifications && OneSignal.Notifications.permission === true)) return;   // SDK sin iniciar: no se puede afirmar nada
            sinSuscripcion = true;
            pintar();   // el recuadro decía "Avisos activados"
            if (tocaReofrecer()) mostrarReoferta(false, t.pref_blog);
          }, 5000);
        });
      });
    } catch (e) {}
  }
  function mostrarReoferta(porMail, blog) {
    var part = !hayFavoritos();   // solo tiene "ya participé": lo que le importa es el resultado
    marcarSesion(K_INV);
    lsSet(K_AVREP, String(Date.now()));
    lsSet(K_REOF_N, String((parseInt(ls(K_REOF_N) || '0', 10) || 0) + 1));
    if (porMail) { mostrarMail(part, 'reoferta'); return; }
    mostrarPreferencias('pedir', blog, sinSuscripcion ? 'Tus avisos no te están llegando' : '¿Te avisamos ' + cuandoAvisa(part) + '?', {
      mail: ofrecibleMail(),
      texto: sinSuscripcion ? 'Las notificaciones de este navegador quedaron desactivadas. ¿Las volvemos a activar?' : ''
    });
    var c = document.getElementById('fc-inv');
    c.setAttribute('data-tipo', 'avisos'); c.setAttribute('data-reof', '1');
    c.setAttribute('data-motivo', part ? 'participe' : 'favorito');
    medir('sync_tarjeta', { tipo: 'avisos', motivo: 'reoferta' });
  }
  // "Avisarme" de la tarjeta: el permiso se pide en el clic; con el sí, falta elegir dónde guardar la lista.
  async function avisarYGuardar() {
    var c = document.getElementById('fc-inv'); if (!c) return;
    var part = c.getAttribute('data-motivo') === 'participe';
    var permiso = await pedirPermiso();
    if (!document.getElementById('fc-inv')) return;
    if (permiso !== 'granted') {
      if (permiso === 'denied') toast('El navegador bloqueó los avisos. Igual podés guardar tu lista en la nube.', 'warning');
      mostrarGuardar(part);
      return;
    }
    avisoPend = true;   // al volver de Google (o con el código) se activan los avisos de concursos
    tarjeta(X_CERRAR
      + cabecera(ICO_NUBE, 'Último paso: ¿dónde guardamos tu lista?',
        'Con Google la tenés en todos tus dispositivos. Si preferís no usar una cuenta, te damos un código.')
      + '<div class="fc-inv-g" id="fc-inv-g"></div>'
      + '<div class="fc-inv-pie"><button type="button" data-inv="avisocod">Seguir con un código, sin cuenta</button>'
      + '<button type="button" data-inv="cerrar">Cancelar</button></div>', 'ultimo_paso');
    montarBotonGoogle(document.getElementById('fc-inv-g'));
  }
  async function alVolverDeGoogle(resp) {
    try {
      var r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=' + API_KEY, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postBody: 'id_token=' + encodeURIComponent(resp.credential) + '&providerId=google.com',
          requestUri: location.origin, returnSecureToken: true
        })
      });
      var j = await r.json();
      if (!r.ok || !j.idToken) throw new Error('login');
      lsSet(K_AUTH, JSON.stringify({
        uid: j.localId, email: j.email || '', it: j.idToken, rt: j.refreshToken,
        exp: Date.now() + (+j.expiresIn || 3600) * 1000
      }));
      lsDel(K_COD);
      empezarDeCero();
      var pidio = avisoPend;
      toast(pidio ? 'Listo: sincronizado con tu cuenta de Google. Te vamos a avisar antes de que cierren tus favoritos y cuando salgan tus resultados'
        : 'Listo: este dispositivo quedó sincronizado con tu cuenta de Google');
      avisoPend = false;
      try { sessionStorage.removeItem(K_OS); } catch (e) {}
      var sel = String(resp.select_by || '');
      medir('sync_vinculado', { via: sel.indexOf('btn') === 0 ? 'google' : 'google_onetap', con_avisos: pidio ? '1' : '0',
        origen: (sel && sel.indexOf('btn') !== 0 && !document.getElementById('fc-inv')) ? 'onetap' : origen() });
      osVincular();
      pintar();
      avisarVinculado(pidio);
      await sincronizar();
    } catch (e) {
      toast('No se pudo entrar con Google. Probá de nuevo en un rato.', 'warning');
    }
  }

  // ---------- Código ----------
  function vincularCodigo(c, creado) {
    lsDel(K_AUTH);
    lsSet(K_COD, c);
    empezarDeCero();
    toast(creado === 'aviso' ? 'Listo: tu lista quedó sincronizada con un código. Te vamos a avisar antes de que cierren tus favoritos y cuando salgan tus resultados'
      : (creado ? 'Código creado: usalo en tus otros dispositivos' : 'Listo: este dispositivo quedó vinculado'));
    try { sessionStorage.removeItem(K_OS); } catch (e) {}
    medir('sync_vinculado', { via: creado ? 'codigo_nuevo' : 'codigo', con_avisos: creado === 'aviso' ? '1' : '0' });
    osVincular();
    pintar();
    avisarVinculado(creado === 'aviso');
    sincronizar();
  }
  function copiar(txt, msg) {
    var hecho = function () { toast(msg); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(hecho, function () { window.prompt('Copiá esto:', txt); });
    } else { window.prompt('Copiá esto:', txt); }
  }

  // ---------- Recuadro de la página de favoritos: <div id="fc-sync-box"></div> ----------
  function pintar() {
    setTimeout(function () { try { window.dispatchEvent(new CustomEvent('fc-avisos-pintado')); } catch (e) {} }, 0);
    var box = document.getElementById('fc-sync-box'); if (!box) return;
    var a = auth(), c = codigo(), av = htmlAvisos(), sync;
    if (a) {
      sync =
        '<p class="fc-sync-linea"><i class="fa-solid fa-circle-check"></i> Sincronizado' + (a.email ? ' con <strong>' + esc(a.email) + '</strong>' : '') + ' en todos tus dispositivos</p>' +
        '<p class="fc-sync-nota"><a href="#" data-fcs="salir">Cerrar sesi\u00f3n</a> \u00b7 <a href="#" data-fcs="borrar">Borrar mi lista de la nube</a></p>';
    } else if (c) {
      sync =
        '<p class="fc-sync-linea"><i class="fa-solid fa-lock"></i> Sincronizado con el c\u00f3digo <strong class="fc-sync-cod">' + formatear(c) + '</strong>' +
        ' \u00b7 <a href="#" data-fcs="enlace">Copiar enlace</a></p>' +
        '<p class="fc-sync-nota">Usalo en tus otros dispositivos. No lo compartas. \u00b7 <a href="#" data-fcs="salir">Desvincular</a> \u00b7 <a href="#" data-fcs="borrar">Borrar mi lista de la nube</a></p>';
    } else {
      sync =
        '<p class="fc-sync-linea"><i class="fa-solid fa-right-left"></i> <strong>Guard\u00e1 tus concursos en la nube</strong></p>' +
        '<p class="fc-av-sub">Hoy est\u00e1n solo en este navegador. Con Google los ves en el celu y en la compu, y no se pierden.</p>' +
        '<div id="fc-sync-google" class="fc-sync-google"></div>' +
        '<details class="fc-sync-sincuenta"><summary>\u00bfPrefer\u00eds no usar Google? Us\u00e1 un c\u00f3digo</summary>' +
        '<div class="fc-sync-acciones"><button type="button" class="btn-borrar btn-verde" data-fcs="crear"><i class="fa-solid fa-lock"></i> Crear c\u00f3digo</button></div>' +
        '<form class="fc-sync-form" novalidate>' +
        '<input type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="C\u00f3digo o enlace" aria-label="C\u00f3digo de sincronizaci\u00f3n">' +
        '<button type="submit" class="btn-borrar btn-gris">Ya tengo un c\u00f3digo</button>' +
        '</form></details>';
    }
    var paso2 = avisoPend && !a && !c && av.indexOf('fc-sync-google') !== -1;
    box.innerHTML = (av ? '<div class="fc-avisos">' + av + '</div>' : '')
      + (paso2 ? '' : '<div class="fc-sync-parte' + (av ? ' fc-sync-sep' : '') + '">' + sync + '</div>');
    if (!a && !c) montarBotonGoogle();
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('#fc-sync-box [data-fcs]');
    if (!b) return;
    var acc = b.getAttribute('data-fcs');
    if (b.tagName === 'A') ev.preventDefault();
    if (acc === 'borrar') { borrarNube(); return; }
    if (acc === 'avisar') { activarAvisos(); return; }
    if (acc === 'noavisar') { desactivarAvisos(); return; }
    if (acc === 'concursos') { medir('avisos_activados', {}); osVincularCon({ pref_concursos: '1' }); lsSet(K_PREFC, '1'); toast('Listo: te vamos a avisar antes de que cierren tus favoritos y cuando salgan tus resultados'); pintar(); return; }
    if (acc === 'avisocod') { avisoPend = false; vincularCodigo(nuevoCodigo(), 'aviso'); return; }
    if (acc === 'avisocancel') { avisoPend = false; pintar(); return; }
    if (acc === 'vermail') { verMail = true; pintar(); return; }
    if (acc === 'mail') { activarMail(null, quiereNewsletter(b.closest('.fc-mail-form'))); return; }
    if (acc === 'nomail') { desactivarMail(); return; }
    if (acc === 'mailreenv') { pedirConfirmacion(true); return; }
    if (acc === 'ahora') sincronizar(true);
    else if (acc === 'salir') desvincular();
    else if (acc === 'crear') vincularCodigo(nuevoCodigo(), true);
    else if (acc === 'enlace' && codigo()) copiar(enlaceCodigo(codigo()), 'Enlace copiado. Abrilo en tu otro dispositivo.');
  });

  document.addEventListener('submit', function (ev) {
    var f = ev.target;
    if (f.classList && f.classList.contains('fc-mail-form')) {
      ev.preventDefault();
      var enTarjeta = !!(f.closest && f.closest('#fc-inv'));
      var btn = f.querySelector('button'); if (btn) btn.disabled = true;
      activarMail(f.querySelector('input[type="email"]').value, quiereNewsletter(f)).then(function (ok) {
        if (btn) btn.disabled = false;
        if (ok && enTarjeta) cerrarInvitacion();
      });
      return;
    }
    if (!f.classList || !f.classList.contains('fc-sync-form')) return;
    ev.preventDefault();
    var input = f.querySelector('input');
    // Códigos viejos de exportación (FCFAVS:...): se importan una vez con la función de la página
    var viejo = document.getElementById('campoCodigoFavs');
    if (/^\s*FCFAVS:/.test(input.value) && viejo && typeof window.importarCodigoFavs === 'function') {
      viejo.value = input.value.trim();
      window.importarCodigoFavs();
      return;
    }
    var c = normalizarCodigo(input.value);
    if (!c) { toast('Ese código no es válido. Revisalo.', 'warning'); input.focus(); return; }
    vincularCodigo(c, false);
  });

  function init() {
    var m = (location.hash || '').match(/fcsync=([A-Za-z0-9-]+)/);
    if (m) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      var c = normalizarCodigo(m[1]);
      if (auth()) toast('Este dispositivo ya sincroniza con Google; no hace falta el código.', 'warning');
      else if (c && c !== codigo()) { vincularCodigo(c, false); return; }
    }
    pintar();
    if (vinculado()) {
      osVincular();
      // con la lista y el estado del mail al día (otro dispositivo pudo cambiarlos), se ve si no tiene ningún aviso
      Promise.all([sincronizar(), refrescarMail()]).then(function () { setTimeout(reofrecerAvisos, 1200); return subirUso(); });
    }
    else oneTap();
    medirEstado();
  }
  // Foto del embudo una vez por día y por navegador, solo si tiene algo guardado: cuántos tienen la lista solo
  // local, cuántos sincronizan (y cómo) y en qué punto están los avisos.
  function medirEstado() {
    try {
      var hoy = new Date().toISOString().slice(0, 10);
      if (ls('fc_sync_est_dia') === hoy) return;
      var o = leerLocal(), f = 0, p = 0;
      Object.keys(o).forEach(function (id) { if (o[id].charAt(0) === '1') f++; else p++; });
      if (!f && !p) return;
      lsSet('fc_sync_est_dia', hoy);
      var tramo = function (n) { return n === 0 ? '0' : n === 1 ? '1' : n <= 4 ? '2-4' : n <= 9 ? '5-9' : '10+'; };
      var est = estadoRecuadro();
      medir('sync_estado', {
        sync: auth() ? 'google' : (codigo() ? 'codigo' : 'no'),
        favoritos: tramo(f), participados: tramo(p),
        mail: mailActivo() ? 'activo' : (mailPend() ? 'pendiente' : 'no'),
        avisos: est !== 'inactivo' ? est : !vinculado() ? 'sin_sync' : (Notification.permission === 'granted' ? 'apagados' : 'sin_pedir'),
        origen: origen()
      });
    } catch (e) {}
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') empujarAlSalir();
    else if (vinculado() && Date.now() - ultimaSync > 60000) sincronizar();
  });
  window.addEventListener('pagehide', empujarAlSalir);

  window.addEventListener('load', function () {
    if (typeof idle === 'function') idle(init, 3000); else setTimeout(init, 500);
  });

  window.fcSync = {
    sincronizar: function () { return sincronizar(true); }, desvincular: desvincular,
    vinculado: vinculado, invitar: invitar, botonGoogle: montarBotonGoogle,
    estadoAvisos: estadoAvisos, ofrecerAvisos: ofrecerAvisos,
    // true si a este usuario le va a llegar el aviso de resultados (push con concursos activo, o mail confirmado)
    avisaResultados: recibeAvisos, avisarEdicion: avisarEdicion
  };
})();
} catch (e) { console.error('[fc-concursos.js bloque 1]', e); }
//

/* ── bloque 2/2 · entradas del blog relacionadas en listados · solo si: location.pathname.indexOf('/p/concursos') !== -1 ── */
//
// ====== ENTRADAS DEL BLOG RELACIONADAS EN LISTADOS (p/concursos) ======
if (/^\/p\/(?:concursos|org-)/.test(location.pathname)) try {
(function() {
  'use strict';
  var url = window.location.pathname;
  if (!/^\/p\/(?:concursos|org-)/.test(url)) return;

  var blogUrl = 'https://www.finalescerrados.com';
  var cbName = '_prel_lst_' + Date.now();
  var feedSrc = blogUrl + '/feeds/posts/summary/-/Concursos%20literarios?alt=json-in-script&max-results=20&callback=' + cbName;

  function barajar(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  function renderizar(posts) {
    if (posts.length === 0) return;

    var section = document.createElement('div');
    section.className = 'related-posts';
    var heading = document.createElement('h3');
    heading.className = 'related-posts-title';
    heading.textContent = 'Del blog';
    section.appendChild(heading);

    var grid = document.createElement('div');
    grid.className = 'related-posts-container';

    posts.forEach(function(post) {
      var card = document.createElement('a');
      card.href = post.link;
      card.className = 'related-post-card' + (post.image ? '' : ' related-post-card--noimg');
      card.target = '_self';

      if (post.image) {
        var imageDiv = document.createElement('div');
        imageDiv.className = 'related-post-image';
        var img = document.createElement('img');
        img.src = post.image;
        img.alt = post.title;
        imageDiv.appendChild(img);
        card.appendChild(imageDiv);
      }

      var contentDiv = document.createElement('div');
      contentDiv.className = 'related-post-content';

      if (!post.image) {
        var iconEl = document.createElement('span');
        iconEl.className = 'related-post-icon';
        iconEl.innerHTML = '<i class="fas fa-feather-alt"></i>';
        contentDiv.appendChild(iconEl);
      }

      var postTitle = document.createElement('h4');
      postTitle.className = 'related-post-title';
      postTitle.textContent = post.title;
      contentDiv.appendChild(postTitle);

      card.appendChild(contentDiv);
      grid.appendChild(card);
    });

    section.appendChild(grid);

    // Ad antes de relacionados
	var adBeforeRelated = document.createElement('div');
    adBeforeRelated.style.cssText = 'margin: 20px 0; text-align: center; overflow: hidden;';
    adBeforeRelated.classList.add('ad-reservado');
    adBeforeRelated.innerHTML = '<ins class="adsbygoogle"'
      + ' style="display:block; text-align:center;"'
      + ' data-ad-layout="in-article"'
      + ' data-ad-format="fluid"'
      + ' data-ad-client="ca-pub-7776262814765753"'
      + ' data-ad-slot="8986089529"></ins>';

    function registrarAdRelacionados() {
      var ins = adBeforeRelated.querySelector('ins.adsbygoogle');
      if (!ins) return;
      if (window.adObserver) {
        window.adObserver.observe(ins);
      } else {
        window.FC.pushAd(ins);
      }
    }

    idle(function() {
        var share = document.querySelector('.post-share');
        if (share && share.parentNode) {
            share.parentNode.insertBefore(adBeforeRelated, share.nextSibling);
            share.parentNode.insertBefore(section, adBeforeRelated.nextSibling);
            registrarAdRelacionados();
        } else {
            var container = document.querySelector('.entry-container');
            if (container) {
                container.appendChild(adBeforeRelated);
                container.appendChild(section);
                registrarAdRelacionados();
            }
        }
    });
  }

  window[cbName] = function(json) {
    delete window[cbName];
    var s = document.getElementById(cbName);
    if (s) s.parentNode.removeChild(s);
    if (!json || !json.feed || !json.feed.entry) return;

    var posts = [];
    json.feed.entry.forEach(function(entry) {
      var entryUrl = '';
      if (entry.link) {
        for (var i = 0; i < entry.link.length; i++) {
          if (entry.link[i].rel === 'alternate') { entryUrl = entry.link[i].href; break; }
        }
      }
      if (!entryUrl) return;
      var postImage = '';
      if (entry.media$thumbnail) {
        postImage = entry.media$thumbnail.url.replace(/\/s72-c/, '/s400-c');
      }
      posts.push({ title: entry.title.$t, link: entryUrl, image: postImage });
    });

    posts = barajar(posts).slice(0, 3);
    renderizar(posts);
  };

  var sc = document.createElement('script');
  sc.id = cbName;
  sc.fetchPriority = 'low'; // contenido debajo del fold, no crítico para el primer render
  sc.src = feedSrc;
  sc.async = true;
  sc.onerror = function() { delete window[cbName]; };
  idle(function () { document.body.appendChild(sc); });
})();
} catch (e) { console.error('[fc-concursos.js bloque 2]', e); }
//

/* ── clics que llegaron antes de que cargara este archivo (los guarda el stub inline del tema) ── */
if (window.fcFlushQ) { try { window.fcFlushQ(); } catch (e) { console.error(e); } }
