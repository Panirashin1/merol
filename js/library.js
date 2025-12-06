// Lógica de la app de Biblioteca (UI + reglas)
(function(){
  const { db, today, addDays, formatDate, fromISODate } = window.BiblioStore;

  // Elements
  const el = {
    // socios
    formSocio: document.getElementById('formSocio'),
    socioDni: document.getElementById('socioDni'),
    socioNombre: document.getElementById('socioNombre'),
    socioCert: document.getElementById('socioCert'),
    tablaSocios: document.getElementById('tablaSocios').querySelector('tbody'),

    // libros
    formLibro: document.getElementById('formLibro'),
    libroTitulo: document.getElementById('libroTitulo'),
    libroAutor: document.getElementById('libroAutor'),
    libroIsbn: document.getElementById('libroIsbn'),
    libroBuenos: document.getElementById('libroBuenos'),
    libroMalos: document.getElementById('libroMalos'),
    tablaLibros: document.getElementById('tablaLibros').querySelector('tbody'),

    // prestamos
    formPrestamo: document.getElementById('formPrestamo'),
    prestamoSocio: document.getElementById('prestamoSocio'),
    prestamoLibro: document.getElementById('prestamoLibro'),
    prestamoDias: document.getElementById('prestamoDias'),
    tablaPrestamos: document.getElementById('tablaPrestamos').querySelector('tbody'),
  };

  // Helpers de reglas
  function socioSuspendido(socio){
    if(!socio.suspendidoHasta) return false;
    const hasta = fromISODate(socio.suspendidoHasta);
    return today() <= hasta;
  }
  function prestamosVigentesDe(socioId){
    return db.listPrestamos().filter(p=>p.socioId===socioId && !p.devuelto);
  }
  function libroDisponible(libro){
    return (libro?.buenos||0) > 0;
  }
  function puedePedirPrestamo(socio){
    if(!socio) return false;
    if(String(socio.certificado) !== 'si') return false;
    if(socioSuspendido(socio)) return false;
    const vigentes = prestamosVigentesDe(socio.id).length;
    return vigentes < 3; // max 3 vigentes
  }

  // Renderers
  function renderSocios(){
    const socios = db.listSocios();
    const rows = socios.map(s=>{
      const vig = prestamosVigentesDe(s.id).length;
      let susp = 'OK';
      if(socioSuspendido(s)){
        susp = `Suspendido hasta ${formatDate(s.suspendidoHasta)}`;
      }
      const badge = socioSuspendido(s) ? 'badge-suspendido' : '';
      return `<tr>
        <td>${s.id}</td>
        <td>${s.dni}</td>
        <td>${s.nombre}</td>
        <td>${vig}</td>
        <td><span class="badge ${badge}">${susp}</span></td>
      </tr>`;
    });
    el.tablaSocios.innerHTML = rows.join('') || '<tr><td colspan="5" class="text-center text-muted">Sin socios</td></tr>';

    // selects
    el.prestamoSocio.innerHTML = socios.map(s=>`<option value="${s.id}">${s.id} - ${s.nombre}${socioSuspendido(s)?' (suspendido)':''}</option>`).join('');
  }

  function renderLibros(){
    const libros = db.listLibros();
    const rows = libros.map(l=>{
      const disp = Math.max(0, Number(l.buenos||0));
      return `<tr>
        <td>${l.isbn}</td>
        <td>${l.titulo}</td>
        <td>${l.autor}</td>
        <td>${l.buenos}</td>
        <td>${l.malos}</td>
        <td>${disp}</td>
      </tr>`;
    });
    el.tablaLibros.innerHTML = rows.join('') || '<tr><td colspan="6" class="text-center text-muted">Sin libros</td></tr>';

    // select libros
    el.prestamoLibro.innerHTML = libros.map(l=>`<option value="${l.isbn}">${l.isbn} - ${l.titulo} (${l.buenos} disp.)</option>`).join('');
  }

  function estadoPrestamo(p){
    if(p.devuelto) return { label:'Devuelto', cls:'badge-devuelto' };
    const venc = fromISODate(p.fechaVence);
    if(today() > venc) return { label:'Vencido', cls:'badge-vencido' };
    return { label:'Vigente', cls:'badge-vigente' };
  }

  function renderPrestamos(){
    const prestamos = db.listPrestamos();
    const socios = db.listSocios();
    const libros = db.listLibros();
    const findSocio = id => socios.find(s=>s.id===id);
    const findLibro = isbn => libros.find(l=>l.isbn===isbn);

    const rows = prestamos.map(p=>{
      const s = findSocio(p.socioId);
      const l = findLibro(p.isbn);
      const est = estadoPrestamo(p);
      const btn = p.devuelto ? '' : `<button class="btn btn-sm btn-outline-success" data-action="devolver" data-id="${p.id}">Devolver</button>`;
      return `<tr>
        <td>${p.id}</td>
        <td>${s ? (s.nombre + ' (#' + s.id + ')') : '-'}</td>
        <td>${l ? (l.titulo + ' (' + p.isbn + ')') : p.isbn}</td>
        <td>${formatDate(p.fechaEntrega)}</td>
        <td>${formatDate(p.fechaVence)}</td>
        <td><span class="badge ${est.cls}">${est.label}</span></td>
        <td>${btn}</td>
      </tr>`;
    });

    el.tablaPrestamos.innerHTML = rows.join('') || '<tr><td colspan="7" class="text-center text-muted">Sin préstamos</td></tr>';
  }

  // Actions
  el.formSocio.addEventListener('submit', (ev)=>{
    ev.preventDefault();
    const dni = el.socioDni.value.trim();
    const nombre = el.socioNombre.value.trim();
    const cert = el.socioCert.value;
    if(!dni || !nombre){
      alert('Completa DNI y Nombre.');
      return;
    }
    if(cert !== 'si'){
      alert('Para asociarse debe presentar certificado de alumno regular.');
      return;
    }
    db.addSocio({ dni, nombre, certificado: cert });
    el.formSocio.reset();
    renderSocios();
    alert('Socio registrado.');
  });

  el.formLibro.addEventListener('submit', (ev)=>{
    ev.preventDefault();
    const titulo = el.libroTitulo.value.trim();
    const autor = el.libroAutor.value.trim();
    const isbn = el.libroIsbn.value.trim();
    const buenos = Number(el.libroBuenos.value||0);
    const malos = Number(el.libroMalos.value||0);

    if(!titulo || !autor || !isbn){
      alert('Completa Título, Autor e ISBN.');
      return;
    }
    db.addLibro({ isbn, titulo, autor, buenos, malos });
    el.formLibro.reset();
    el.libroBuenos.value = 1;
    el.libroMalos.value = 0;
    renderLibros();
    alert('Libro registrado/actualizado.');
  });

  el.formPrestamo.addEventListener('submit', (ev)=>{
    ev.preventDefault();
    const socioId = Number(el.prestamoSocio.value);
    const isbn = el.prestamoLibro.value;
    const dias = Number(el.prestamoDias.value||7);

    const socio = db.getSocio(socioId);
    const libro = db.getLibro(isbn);

    if(!socio){ alert('Selecciona un socio válido.'); return; }
    if(!libro){ alert('Selecciona un libro válido.'); return; }

    // Validaciones de negocio
    if(!puedePedirPrestamo(socio)){
      let motivo = 'El socio no está habilitado: ';
      if(String(socio.certificado)!=='si') motivo += 'no tiene certificado. ';
      if(socioSuspendido(socio)) motivo += `está suspendido hasta ${formatDate(socio.suspendidoHasta)}. `;
      const vig = prestamosVigentesDe(socio.id).length;
      if(vig >= 3) motivo += 'ya tiene 3 préstamos vigentes. ';
      alert(motivo);
      return;
    }
    if(!libroDisponible(libro)){
      alert('No hay ejemplares en buen estado disponibles para este libro.');
      return;
    }

    // Registrar préstamo
    db.addPrestamo({ socioId, isbn, dias });
    libro.buenos = Math.max(0, Number(libro.buenos||0) - 1);
    db.updateLibro(libro);

    renderLibros();
    renderPrestamos();
    renderSocios();
    alert('Préstamo registrado.');
  });

  // Devolución (delegación)
  el.tablaPrestamos.addEventListener('click', (ev)=>{
    const btn = ev.target.closest('[data-action="devolver"]');
    if(!btn) return;
    const id = Number(btn.getAttribute('data-id'));
    const prestamo = db.listPrestamos().find(p=>p.id===id);
    if(!prestamo || prestamo.devuelto) return;

    // marcar devolución
    prestamo.devuelto = true;
    prestamo.fechaDevolucion = new Date().toISOString();
    db.updatePrestamo(prestamo);

    // devolver ejemplar bueno
    const libro = db.getLibro(prestamo.isbn);
    if(libro){ libro.buenos = Number(libro.buenos||0) + 1; db.updateLibro(libro); }

    // si vencido -> suspender 15 días
    const venc = fromISODate(prestamo.fechaVence);
    if(today() > venc){
      const socio = db.getSocio(prestamo.socioId);
      if(socio){
        const hasta = addDays(today(), 15);
        socio.suspendidoHasta = hasta.toISOString();
        db.updateSocio(socio);
        alert(`Préstamo devuelto con atraso. Socio suspendido 15 días (hasta ${formatDate(hasta)}).`);
      }
    } else {
      alert('Préstamo devuelto.');
    }

    renderPrestamos();
    renderLibros();
    renderSocios();
  });

  // Primera carga
  function init(){
    renderSocios();
    renderLibros();
    renderPrestamos();
  }

  document.addEventListener('DOMContentLoaded', init());
})();
