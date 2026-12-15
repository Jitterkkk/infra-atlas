import { categoriaDe, hrefDe, ROTULO_TIPO } from '../lib/content';
import type { Entrada, Tipo } from '../lib/types';
import { Icone } from './Icone';

export function SeloCategoria({ id, link = false }: { id: string; link?: boolean }) {
  const c = categoriaDe(id);
  const estilo = { '--c': c.cor } as React.CSSProperties;
  if (link) {
    return (
      <a className="selo selo-cat" style={estilo} href={`#/glossario?cat=${c.id}`}>
        <span className="ponto" />
        {c.nome}
      </a>
    );
  }
  return (
    <span className="selo selo-cat" style={estilo}>
      <span className="ponto" />
      {c.nome}
    </span>
  );
}

export function SeloTipo({ tipo }: { tipo: Tipo }) {
  return <span className={`selo selo-tipo tipo-${tipo}`}>{ROTULO_TIPO[tipo]}</span>;
}

export function SeloLocal() {
  return (
    <span className="selo selo-local" title="Arquivo em content/_local: fica só na sua máquina, não vai pro GitHub">
      <Icone nome="cadeado" tamanho={12} /> Local
    </span>
  );
}

/** Linha de lista com título, selos e resumo. */
export function ItemEntrada({ e, moduloId, extra }: { e: Entrada; moduloId?: string; extra?: React.ReactNode }) {
  return (
    <a className="item-entrada" href={hrefDe(e, moduloId)}>
      <span className="item-ponto" style={{ background: categoriaDe(e.categoria).cor }} />
      <span className="item-texto">
        <span className="item-titulo">
          {e.titulo}
          {e.tipo !== 'termo' && <SeloTipo tipo={e.tipo} />}
          {e.local && <SeloLocal />}
        </span>
        {e.resumo && <span className="item-resumo">{e.resumo}</span>}
      </span>
      {extra}
    </a>
  );
}
