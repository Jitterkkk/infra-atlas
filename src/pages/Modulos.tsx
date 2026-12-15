import { categoriaDe, hrefDe, modulos, porId } from '../lib/content';
import { renderizar } from '../lib/markdown';
import { lidos, useStore } from '../lib/storage';
import type { Entrada } from '../lib/types';
import { Conteudo } from '../components/Conteudo';
import { Icone } from '../components/Icone';
import { SeloCategoria, SeloLocal, SeloTipo } from '../components/Selos';
import { NaoEncontrado } from './NaoEncontrado';

function progresso(m: Entrada, feitos: string[]) {
  const total = m.itens.filter((id) => porId.has(id)).length;
  const ok = m.itens.filter((id) => feitos.includes(id)).length;
  return { total, ok, pct: total ? Math.round((ok / total) * 100) : 0 };
}

export function CartaoModulo({ m }: { m: Entrada }) {
  const feitos = useStore(lidos);
  const p = progresso(m, feitos);
  return (
    <a className="cartao-modulo" href={hrefDe(m)} style={{ '--c': categoriaDe(m.categoria).cor } as React.CSSProperties}>
      <span className="cartao-faixa" />
      <span className="cartao-topo">
        <SeloCategoria id={m.categoria} />
        <span className="cartao-contagem">{p.total} passos</span>
      </span>
      <strong>{m.titulo}</strong>
      <span className="cartao-resumo">{m.resumo}</span>
      <span className="progresso" aria-label={`${p.pct}% concluído`}>
        <span style={{ width: `${p.pct}%` }} />
      </span>
      <span className="cartao-rodape">{p.ok === 0 ? 'Não iniciado' : p.ok === p.total ? 'Concluído' : `${p.ok} de ${p.total} estudados`}</span>
    </a>
  );
}

export function PaginaModulos() {
  return (
    <div>
      <header className="cabecalho-pagina">
        <h1>Módulos</h1>
        <p>Trilhas com começo, meio e fim. Cada módulo junta termos e procedimentos na ordem certa para dominar um assunto.</p>
      </header>
      <div className="grade-cartoes">
        {modulos.map((m) => (
          <CartaoModulo key={m.id} m={m} />
        ))}
      </div>
    </div>
  );
}

export function PaginaModulo({ id }: { id: string }) {
  const feitos = useStore(lidos);
  const m = porId.get(id);
  if (!m || m.tipo !== 'modulo') return <NaoEncontrado id={id} />;
  const p = progresso(m, feitos);
  const itens = m.itens.map((i) => ({ id: i, e: porId.get(i) }));
  const proximo = itens.find((x) => x.e && !feitos.includes(x.id))?.e;
  const r = renderizar(m.id, m.corpo);
  const corpoHtml = [r.intro, ...r.secoes.map((s) => `<h2>${s.tituloHtml}</h2>${s.html}`)].join('');

  return (
    <div className="pagina-modulo" style={{ '--c': categoriaDe(m.categoria).cor } as React.CSSProperties}>
      <nav className="migalhas" aria-label="Caminho">
        <a href="#/m">Módulos</a> <span>/</span> <span>{m.titulo}</span>
      </nav>
      <header className="cabecalho-modulo">
        <div className="selos">
          <SeloTipo tipo="modulo" />
          <SeloCategoria id={m.categoria} link />
        </div>
        <h1>{m.titulo}</h1>
        <p className="lead">{m.resumo}</p>
        <div className="modulo-progresso">
          <span className="progresso grande">
            <span style={{ width: `${p.pct}%` }} />
          </span>
          <span>{p.ok} de {p.total} estudados</span>
          {proximo && (
            <a className="botao primario" href={hrefDe(proximo, m.id)}>
              {p.ok === 0 ? 'Começar' : 'Continuar'} <Icone nome="direita" tamanho={16} />
            </a>
          )}
        </div>
      </header>

      <div className="modulo-grade">
        <ol className="trilha">
          {itens.map(({ id: itemId, e }, i) => {
            const feito = feitos.includes(itemId);
            if (!e) {
              return (
                <li key={itemId} className="trilha-item quebrado">
                  <span className="trilha-num">{i + 1}</span>
                  <span className="trilha-corpo">
                    <strong>{itemId}</strong>
                    <span className="item-resumo">Página ainda não criada.</span>
                  </span>
                </li>
              );
            }
            return (
              <li key={itemId} className={`trilha-item${feito ? ' feito' : ''}`}>
                <span className="trilha-num">{feito ? <Icone nome="check" tamanho={14} /> : i + 1}</span>
                <a className="trilha-corpo" href={hrefDe(e, m.id)}>
                  <span className="item-titulo">
                    {e.titulo}
                    <SeloTipo tipo={e.tipo} />
                    {e.local && <SeloLocal />}
                  </span>
                  <span className="item-resumo">{e.resumo}</span>
                </a>
              </li>
            );
          })}
        </ol>
        {m.corpo && (
          <aside className="painel modulo-sobre">
            <Conteudo html={corpoHtml} chave={`${m.id}#sobre`} />
          </aside>
        )}
      </div>
    </div>
  );
}
