// Utilidades de almacenamiento en LocalStorage para la Biblioteca
(function(window){
  const KEY = 'biblioteca_app_v1';

  const today = () => new Date();
  const toISODate = (d) => new Date(d).toISOString();
  const fromISODate = (s) => (s ? new Date(s) : null);
  const addDays = (d, days) => {
    const nd = new Date(d);
    nd.setDate(nd.getDate() + days);
    return nd;
  };
  const formatDate = (d) => {
    if(!d) return '';
    const dd = new Date(d);
    const pad = (n)=> String(n).padStart(2,'0');
    return `${dd.getFullYear()}-${pad(dd.getMonth()+1)}-${pad(dd.getDate())}`;
  };

  function read(){
    const raw = localStorage.getItem(KEY);
    if(!raw) return { socios: [], libros: [], prestamos: [], counters: { socio: 1, prestamo: 1 } };
    try{ return JSON.parse(raw); }catch(e){
      // reset si está corrupto
      return { socios: [], libros: [], prestamos: [], counters: { socio: 1, prestamo: 1 } };
    }
  }
  function write(data){ localStorage.setItem(KEY, JSON.stringify(data)); }

  const db = {
    all(){ return read(); },
    reset(){ write({ socios: [], libros: [], prestamos: [], counters: { socio: 1, prestamo: 1 } }); },

    // Socios
    addSocio({dni, nombre, certificado}){
      const data = read();
      const id = data.counters.socio++;
      data.socios.push({ id, dni, nombre, certificado, suspendidoHasta: null });
      write(data);
      return id;
    },
    listSocios(){ return read().socios; },
    getSocio(id){ return read().socios.find(s=>s.id===id); },
    updateSocio(socio){
      const data = read();
      const i = data.socios.findIndex(s=>s.id===socio.id);
      if(i>=0){ data.socios[i]=socio; write(data);} 
    },

    // Libros (por ISBN, con cantidades)
    addLibro({isbn, titulo, autor, buenos=0, malos=0}){
      const data = read();
      const exists = data.libros.find(l=>l.isbn===isbn);
      if(exists){
        exists.buenos += Number(buenos)||0;
        exists.malos += Number(malos)||0;
      }else{
        data.libros.push({ isbn, titulo, autor, buenos: Number(buenos)||0, malos: Number(malos)||0 });
      }
      write(data);
    },
    listLibros(){ return read().libros; },
    getLibro(isbn){ return read().libros.find(l=>l.isbn===isbn); },
    updateLibro(libro){
      const data = read();
      const i = data.libros.findIndex(l=>l.isbn===libro.isbn);
      if(i>=0){ data.libros[i]=libro; write(data);} 
    },

    // Prestamos
    addPrestamo({socioId, isbn, dias}){
      const data = read();
      const id = data.counters.prestamo++;
      const fechaEntrega = today();
      const fechaVence = addDays(fechaEntrega, Number(dias)||7);
      data.prestamos.push({ id, socioId, isbn, fechaEntrega: toISODate(fechaEntrega), fechaVence: toISODate(fechaVence), devuelto: false, fechaDevolucion: null });
      write(data);
      return id;
    },
    listPrestamos(){ return read().prestamos; },
    updatePrestamo(p){
      const data = read();
      const i = data.prestamos.findIndex(x=>x.id===p.id);
      if(i>=0){ data.prestamos[i]=p; write(data);} 
    },
  };

  window.BiblioStore = { db, today, addDays, formatDate, fromISODate };
})(window);
