import { useEffect, useState } from 'react';
import { reportes } from '../api/services.js';

export default function useCategorias() {
  const [categorias, setCategorias] = useState([]);
  const [error, setError] = useState(null);
  useEffect(() => {
    let activo = true;
    reportes.categorias()
      .then(lista => activo && setCategorias(lista))
      .catch(e => activo && setError(e.message));
    return () => { activo = false; };
  }, []);
  return { categorias, error };
}
