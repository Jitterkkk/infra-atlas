import { useMemo, useState } from 'react';
import { categorias, categoriaDe, entradas, ROTULO_TIPO } from '../lib/content';
import { ir } from '../lib/router';
import { buscar, normalizar } from '../lib/search';
import type { Entrada, Tipo } from '../lib/types';
import { ItemEntrada } from '../components/Selos';

export function PaginaGlossario({ cat, tipo, q: qInicial }: { cat: string | null; tipo: string | null; q: string | null }) {
  const [q, setQ] = useState(qInicial ?? '');

  const atualizar = (novo: { cat?: string | null; tipo?: string | null }) => {
    const p = new URLSearchParams();
    const c = novo.cat !== undefined ? novo.cat : cat;
    const t = novo.tipo !== undefined ? novo.tipo : tipo;
    if (c) p.set('cat', c);
    if (t) p.set('tipo', t);
    ir(`/glossario${p.size ? `?${p}` : ''}`);
  };

  const tiposPresentes = (['termo', 'procedimento', 'cliente'] as Tipo[]).filter((t) => entradas.some((e) => e.tipo === t));

  const filtradas = useMemo(() => {
    const base = q.trim() ? new Set(buscar(q, 500).map((e) => e.id)) : null;
    return entradas.filter(
      (e) =>
        e.tipo !== 'modulo' &&
        (!cat || e.categoria === cat) &&
        (!tipo || e.tipo === tipo) &&
        (!base || base.has(e.id)),
    );
  }, [q, cat, tipo]);

  const porLetra = useMemo(() => {
    const m = new Map<string, Entrada[]>();
    for (const e of filtradas) {
      const l = normalizar(e.titulo[0] ?? '#').toUpperCase();
      const letra = /[A-Z]/.test(l) ? l : '#';
      if (!m.has(letra)) m.set(letra, []);
      m.get(letra)!.push(e);
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [filtradas]);

  const categoriaAtual = cat ? categoriaDe(cat) : null;

  return (
    <div>
      <header className="cabecalho-pagina">
        <h1>{categoriaAtual ? categoriaAtual.nome : 'Glossário'}</h1>
        <p>{categoriaAtual ? categoriaAtual.descricao : 'Todos os termos e procedimentos da base, de A a Z.'}</p>
      </header>

      <div className="filtros">
        <input
          className="filtro-texto"
          type="search"
          value={q}
          onChange={(ev) => setQ(ev.target.value)}
          placeholder="Filtrar…"
          aria-label="Filtrar glossário"
        />
        <div className="chips" role="group" aria-label="Tipo">
          <button type="button" className={!tipo ? 'chip ativo' : 'chip'} onClick={() => atualizar({ tipo: null })}>
            Tudo
          </button>
          {tiposPresentes.map((t) => (
            <button key={t} type="button" className={tipo === t ? 'chip ativo' : 'chip'} onClick={() => atualizar({ tipo: t })}>
              {ROTULO_TIPO[t]}s
            </button>
          ))}
        </div>
        <div className="chips" role="group" aria-label="Categoria">
          <button type="button" className={!cat ? 'chip ativo' : 'chip'} onClick={() => atualizar({ cat: null })}>
            Todas
          </button>
          {categorias
            .filter((c) => entradas.some((e) => e.categoria === c.id && e.tipo !== 'modulo'))
            .map((c) => (
              <button
                key={c.id}
                type="button"
                className={cat === c.id ? 'chip ativo' : 'chip'}
                style={{ '--c': c.cor } as React.CSSProperties}
                onClick={() => atualizar({ cat: cat === c.id ? null : c.id })}
              >
                <span className="ponto" />
                {c.nome}
              </button>
            ))}
        </div>
      </div>

      <p className="contagem">{filtradas.length} {filtradas.length === 1 ? 'resultado' : 'resultados'}</p>

      {porLetra.map(([letra, lista]) => (
        <section key={letra} className="grupo-letra">
          <h2>{letra}</h2>
          <div className="lista grade-lista">
            {lista.map((e) => (
              <ItemEntrada key={e.id} e={e} />
            ))}
          </div>
        </section>
      ))}
      {filtradas.length === 0 && <p className="vazio">Nada por aqui com esses filtros.</p>}
    </div>
  );
}
