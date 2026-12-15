import { useEffect, useMemo, useRef, useState } from 'react';
import { categoriaDe, hrefDe, modulos, porId } from '../lib/content';
import { ir } from '../lib/router';
import { buscar } from '../lib/search';
import { recentes, useStore } from '../lib/storage';
import type { Entrada } from '../lib/types';
import { Icone } from './Icone';
import { SeloLocal, SeloTipo } from './Selos';

/** Busca rápida (Ctrl+K ou /): digite e aperte Enter. */
export function PaletaBusca({ fechar }: { fechar: () => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const listaRef = useRef<HTMLUListElement>(null);
  const vistos = useStore(recentes);

  const grupos = useMemo((): { titulo: string; itens: Entrada[] }[] => {
    if (q.trim()) return [{ titulo: 'Resultados', itens: buscar(q, 25) }];
    const rec = vistos.map((id) => porId.get(id)).filter((e): e is Entrada => !!e).slice(0, 5);
    return [
      ...(rec.length ? [{ titulo: 'Vistos recentemente', itens: rec }] : []),
      { titulo: 'Módulos', itens: modulos },
    ];
  }, [q, vistos]);

  const planos = grupos.flatMap((g) => g.itens);

  useEffect(() => setSel(0), [q]);

  useEffect(() => {
    listaRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  const abrir = (e: Entrada) => {
    ir(hrefDe(e));
    fechar();
  };

  const aoTeclar = (ev: React.KeyboardEvent) => {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      setSel((s) => Math.min(s + 1, planos.length - 1));
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      setSel((s) => Math.max(s - 1, 0));
    } else if (ev.key === 'Enter' && planos[sel]) {
      ev.preventDefault();
      abrir(planos[sel]);
    } else if (ev.key === 'Escape') {
      fechar();
    }
  };

  let indice = -1;
  return (
    <div className="paleta-fundo" onMouseDown={fechar}>
      <div className="paleta" role="dialog" aria-modal="true" aria-label="Buscar" onMouseDown={(e) => e.stopPropagation()}>
        <div className="paleta-entrada">
          <Icone nome="busca" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={aoTeclar}
            placeholder="Buscar termo, comando, procedimento… (ex.: gateway, winbox, zabbix)"
            aria-label="Buscar"
            role="combobox"
            aria-expanded="true"
            aria-controls="paleta-lista"
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="paleta-lista" id="paleta-lista" ref={listaRef} role="listbox">
          {grupos.map((g) => (
            <li key={g.titulo} role="presentation">
              <div className="paleta-grupo">{g.titulo}</div>
              <ul role="presentation">
                {g.itens.map((e) => {
                  indice++;
                  const i = indice;
                  return (
                    <li
                      key={e.id}
                      role="option"
                      aria-selected={i === sel}
                      className="paleta-item"
                      onMouseEnter={() => setSel(i)}
                      onClick={() => abrir(e)}
                    >
                      <span className="item-ponto" style={{ background: categoriaDe(e.categoria).cor }} />
                      <span className="item-texto">
                        <span className="item-titulo">
                          {e.titulo}
                          {e.tipo !== 'termo' && <SeloTipo tipo={e.tipo} />}
                          {e.local && <SeloLocal />}
                        </span>
                        <span className="item-resumo">{e.resumo}</span>
                      </span>
                      {i === sel && <Icone nome="direita" tamanho={16} />}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
          {q.trim() && planos.length === 0 && (
            <li className="paleta-vazio">
              Nada encontrado para “{q}”. Esse termo ainda não existe na base: que tal criar com{' '}
              <code>npm run novo -- termo {q.trim().toLowerCase().replace(/\s+/g, '-')} "{q.trim()}"</code>?
            </li>
          )}
        </ul>
        <div className="paleta-rodape">
          <span><kbd>↑</kbd><kbd>↓</kbd> navegar</span>
          <span><kbd>Enter</kbd> abrir</span>
          <span><kbd>Esc</kbd> fechar</span>
        </div>
      </div>
    </div>
  );
}
