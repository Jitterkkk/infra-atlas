import { useMemo, useSyncExternalStore } from 'react';

/* Rotas com hash (#/t/endereco-ip) funcionam em qualquer hospedagem estática, sem configurar servidor. */

function inscrever(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

export interface Rota {
  partes: string[];
  query: URLSearchParams;
}

export function useRota(): Rota {
  const hash = useSyncExternalStore(inscrever, () => window.location.hash);
  return useMemo(() => {
    const bruto = hash.replace(/^#/, '') || '/';
    const [caminho, qs = ''] = bruto.split('?');
    return {
      partes: caminho.split('/').filter(Boolean).map(decodeURIComponent),
      query: new URLSearchParams(qs),
    };
  }, [hash]);
}

export function ir(href: string) {
  window.location.hash = href.replace(/^#/, '');
}
