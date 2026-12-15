import { useMemo, useState } from 'react';
import { categorias, categoriaDe, entradas, hrefDe, porId, vizinhos } from '../lib/content';
import { buscar } from '../lib/search';
import type { Entrada } from '../lib/types';
import { Grafo } from '../components/Grafo';
import { Icone } from '../components/Icone';
import { SeloCategoria, SeloTipo } from '../components/Selos';

export function PaginaMapa({ foco }: { foco: string | null }) {
  const [ocultas, setOcultas] = useState<Set<string>>(new Set());
  const [procedimentos, setProcedimentos] = useState(true);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(foco && porId.has(foco) ? foco : null);

  const presentes = categorias.filter((c) => entradas.some((e) => e.categoria === c.id && e.tipo !== 'modulo'));

  const ids = useMemo(
    () =>
      entradas
        .filter((e) => e.tipo !== 'modulo' && !ocultas.has(e.categoria) && (procedimentos || e.tipo === 'termo'))
        .map((e) => e.id),
    [ocultas, procedimentos],
  );

  const destaque = useMemo(() => (q.trim() ? new Set(buscar(q, 30).map((e) => e.id)) : undefined), [q]);

  const alternarCategoria = (id: string) =>
    setOcultas((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });

  const selecionado = sel ? porId.get(sel) : undefined;
  const vizSel = selecionado
    ? [...(vizinhos.get(selecionado.id) ?? [])].map((id) => porId.get(id)).filter((e): e is Entrada => !!e)
    : [];

  return (
    <div className="pagina-mapa">
      <header className="cabecalho-pagina">
        <h1>Mapa de conhecimento</h1>
        <p>Cada ponto é um termo (círculo) ou procedimento (quadrado). As linhas são as ligações entre eles. Arraste, dê zoom e clique para explorar.</p>
      </header>

      <div className="filtros">
        <input
          className="filtro-texto"
          type="search"
          value={q}
          onChange={(ev) => setQ(ev.target.value)}
          placeholder="Destacar no mapa…"
          aria-label="Destacar no mapa"
        />
        <div className="chips" role="group" aria-label="Categorias visíveis">
          {presentes.map((c) => (
            <button
              key={c.id}
              type="button"
              className={ocultas.has(c.id) ? 'chip desligado' : 'chip ativo-cor'}
              style={{ '--c': c.cor } as React.CSSProperties}
              onClick={() => alternarCategoria(c.id)}
              aria-pressed={!ocultas.has(c.id)}
            >
              <span className="ponto" />
              {c.nome}
            </button>
          ))}
          <label className="chip">
            <input type="checkbox" checked={procedimentos} onChange={(ev) => setProcedimentos(ev.target.checked)} /> Procedimentos
          </label>
        </div>
      </div>

      <div className="mapa-grade">
        <Grafo ids={ids} altura={640} selecionado={sel} destaque={destaque} onSelecionar={setSel} />
        <aside className="painel mapa-detalhe">
          {selecionado ? (
            <>
              <div className="selos">
                <SeloCategoria id={selecionado.categoria} />
                <SeloTipo tipo={selecionado.tipo} />
              </div>
              <h2>{selecionado.titulo}</h2>
              <p>{selecionado.resumo}</p>
              <a className="botao primario" href={hrefDe(selecionado)}>
                Abrir página <Icone nome="direita" tamanho={16} />
              </a>
              {vizSel.length > 0 && (
                <>
                  <h3>{vizSel.length} ligações</h3>
                  <ul className="mapa-vizinhos">
                    {vizSel.map((v) => (
                      <li key={v.id}>
                        <button type="button" onClick={() => setSel(v.id)}>
                          <span className="ponto" style={{ background: categoriaDe(v.categoria).cor }} />
                          {v.titulo}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          ) : (
            <div className="vazio">
              <p><strong>Clique num ponto</strong> para ver o resumo e as ligações dele.</p>
              <p>Passe o mouse para acender só os vizinhos. Os pontos maiores são os assuntos mais conectados: bons pontos de partida.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
