import { useEffect, useState } from 'react';
import { categoriaDe, citadoEm, hrefDe, modulosDe, porId, vizinhos } from '../lib/content';
import { linkEdicao, linkHistorico } from '../config';
import { renderizar } from '../lib/markdown';
import { ir } from '../lib/router';
import { alternar, checklists, favoritos, lidos, registrarVisita, useStore } from '../lib/storage';
import type { Entrada } from '../lib/types';
import { Conteudo } from '../components/Conteudo';
import { Grafo } from '../components/Grafo';
import { Icone } from '../components/Icone';
import { ItemEntrada, SeloCategoria, SeloLocal, SeloTipo } from '../components/Selos';
import { NaoEncontrado } from './NaoEncontrado';
import { PaginaModulo } from './Modulos';
import { TesteSe } from './Desafios';
import { PratiqueNoLab } from './Labs';

const NIVEL: Record<string, string> = { basico: 'Básico', intermediario: 'Intermediário', avancado: 'Avançado' };

function resolver(ids: string[]): Entrada[] {
  return ids.map((id) => porId.get(id)).filter((e): e is Entrada => !!e);
}

export function PaginaEntrada({ id, moduloId }: { id: string; moduloId: string | null }) {
  const e = porId.get(id);
  const favs = useStore(favoritos);
  const feitos = useStore(lidos);
  const todasChecklists = useStore(checklists);
  const [ativa, setAtiva] = useState<string | null>(null);

  useEffect(() => {
    if (e) registrarVisita(e.id);
  }, [e]);

  const r = e && e.tipo !== 'modulo' ? renderizar(e.id, e.corpo) : null;

  // destaca na trilha lateral a seção que está na tela
  useEffect(() => {
    if (!r?.secoes.length) return;
    const obs = new IntersectionObserver(
      (vis) => {
        const v = vis.filter((x) => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (v) setAtiva(v.target.id.replace(/^secao-/, ''));
      },
      { rootMargin: '-80px 0px -55% 0px' },
    );
    document.querySelectorAll('.secao').forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [r]);

  if (!e) return <NaoEncontrado id={id} />;
  if (e.tipo === 'modulo') return <PaginaModulo id={id} />;

  const cat = categoriaDe(e.categoria);
  const favorito = favs.includes(e.id);
  const lido = feitos.includes(e.id);
  const relacionados = resolver(e.relacionados);
  const citado = resolver((citadoEm.get(e.id) ?? []).filter((x) => !e.relacionados.includes(x)));
  const mods = resolver(modulosDe.get(e.id) ?? []);
  const modulo = moduloId ? porId.get(moduloId) : undefined;
  const posicao = modulo ? modulo.itens.indexOf(e.id) : -1;
  const anterior = modulo && posicao > 0 ? porId.get(modulo.itens[posicao - 1]) : undefined;
  const proximo = modulo && posicao >= 0 ? porId.get(modulo.itens[posicao + 1]) : undefined;

  // mapa lateral: primeiro os "relacionados" declarados, depois os mais conectados
  const peso = (id: string) => (e.relacionados.includes(id) ? 1000 : 0) + (vizinhos.get(id)?.size ?? 0);
  const viz = [...(vizinhos.get(e.id) ?? [])].sort((a, b) => peso(b) - peso(a)).slice(0, 8);
  const temChecklist = Object.keys(todasChecklists).some((k) => k.startsWith(`${e.id}#`) && todasChecklists[k].length > 0);

  const irPara = (secaoId: string) => {
    document.getElementById(`secao-${secaoId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const limparChecklist = () =>
    checklists.set((todos) => Object.fromEntries(Object.entries(todos).filter(([k]) => !k.startsWith(`${e.id}#`))));

  return (
    <article className="pagina-entrada" style={{ '--c': cat.cor } as React.CSSProperties}>
      <nav className="migalhas" aria-label="Caminho">
        {modulo ? (
          <>
            <a href="#/m">Módulos</a> <span>/</span> <a href={hrefDe(modulo)}>{modulo.titulo}</a> <span>/</span>{' '}
            <span>Passo {posicao + 1} de {modulo.itens.length}</span>
          </>
        ) : (
          <>
            <a href="#/glossario">Glossário</a> <span>/</span> <a href={`#/glossario?cat=${cat.id}`}>{cat.nome}</a> <span>/</span>{' '}
            <span>{e.titulo}</span>
          </>
        )}
      </nav>

      <header className="cabecalho-entrada">
        <div className="selos">
          <SeloTipo tipo={e.tipo} />
          <SeloCategoria id={e.categoria} link />
          {e.nivel && <span className="selo">{NIVEL[e.nivel] ?? e.nivel}</span>}
          {e.local && <SeloLocal />}
        </div>
        <h1>{e.titulo}</h1>
        {e.sinonimos.length > 0 && (
          <p className="sinonimos">Também chamado de: {e.sinonimos.join(' · ')}</p>
        )}
        {e.resumo && <p className="lead">{e.resumo}</p>}
        <div className="acoes">
          <button type="button" className={`botao${favorito ? ' ativo' : ''}`} onClick={() => alternar(favoritos, e.id)} aria-pressed={favorito}>
            <Icone nome="estrela" tamanho={16} preenchido={favorito} /> {favorito ? 'Favorito' : 'Favoritar'}
          </button>
          <button type="button" className={`botao${lido ? ' ativo' : ''}`} onClick={() => alternar(lidos, e.id)} aria-pressed={lido}>
            <Icone nome="check" tamanho={16} /> {lido ? 'Estudado' : 'Marcar como estudado'}
          </button>
          <a className="botao" href={`#/grafo?foco=${e.id}`}>
            <Icone nome="grafo" tamanho={16} /> Ver no mapa
          </a>
          {temChecklist && (
            <button type="button" className="botao" onClick={limparChecklist}>
              Limpar checklist
            </button>
          )}
          {!e.local && (
            <>
              <a className="botao discreto" href={linkEdicao(e.caminho)} target="_blank" rel="noopener noreferrer">
                <Icone nome="editar" tamanho={16} /> Editar
              </a>
              <a className="botao discreto" href={linkHistorico(e.caminho)} target="_blank" rel="noopener noreferrer">
                <Icone nome="historico" tamanho={16} /> Histórico
              </a>
            </>
          )}
        </div>
      </header>

      <div className="entrada-grade">
        {r && r.secoes.length > 1 && (
          <nav className="trilha-secoes" aria-label="Seções">
            <div className="rotulo-lateral">{e.tipo === 'procedimento' ? 'Roteiro' : 'Trilha do termo'}</div>
            <ol>
              {r.secoes.map((s, i) => (
                <li key={s.id} className={ativa === s.id ? 'ativa' : ''}>
                  <button type="button" onClick={() => irPara(s.id)}>
                    <span className="passo-num">{i + 1}</span>
                    <span>{s.titulo}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <div className="entrada-conteudo">
          {r?.intro && (
            <div className="intro">
              <Conteudo html={r.intro} chave={`${e.id}#intro`} />
            </div>
          )}
          {r?.secoes.map((s, i) => (
            <section key={s.id} id={`secao-${s.id}`} className="secao">
              <h2>
                <span className="passo-num">{i + 1}</span>
                <span dangerouslySetInnerHTML={{ __html: s.tituloHtml }} />
              </h2>
              <Conteudo html={s.html} chave={`${e.id}#${s.id}`} />
            </section>
          ))}

          {modulo && posicao >= 0 && (
            <nav className="nav-modulo" aria-label="Navegação do módulo">
              {anterior ? (
                <a href={hrefDe(anterior, modulo.id)} className="nav-modulo-link">
                  <span className="nav-modulo-rotulo"><Icone nome="esquerda" tamanho={14} /> Anterior</span>
                  <strong>{anterior.titulo}</strong>
                </a>
              ) : (
                <span />
              )}
              {proximo ? (
                <a
                  href={hrefDe(proximo, modulo.id)}
                  className="nav-modulo-link direita"
                  onClick={() => {
                    if (!lido) alternar(lidos, e.id);
                  }}
                >
                  <span className="nav-modulo-rotulo">Próximo <Icone nome="direita" tamanho={14} /></span>
                  <strong>{proximo.titulo}</strong>
                </a>
              ) : (
                <a
                  href={hrefDe(modulo)}
                  className="nav-modulo-link direita"
                  onClick={() => {
                    if (!lido) alternar(lidos, e.id);
                  }}
                >
                  <span className="nav-modulo-rotulo">Fim do módulo <Icone nome="check" tamanho={14} /></span>
                  <strong>Voltar para {modulo.titulo}</strong>
                </a>
              )}
            </nav>
          )}
        </div>

        <aside className="entrada-lateral">
          {viz.length > 0 && (
            <section className="painel">
              <h3>Mapa de ligações</h3>
              <Grafo ids={[e.id, ...viz]} foco={e.id} altura={280} compacto onSelecionar={(alvo) => alvo !== e.id && ir(`/t/${alvo}`)} />
            </section>
          )}
          {relacionados.length > 0 && (
            <section className="painel">
              <h3>Se liga com</h3>
              <div className="lista compacta">{relacionados.map((x) => <ItemEntrada key={x.id} e={x} />)}</div>
            </section>
          )}
          {citado.length > 0 && (
            <section className="painel">
              <h3>Citado em</h3>
              <div className="lista compacta">{citado.map((x) => <ItemEntrada key={x.id} e={x} />)}</div>
            </section>
          )}
          {mods.length > 0 && (
            <section className="painel">
              <h3>Faz parte dos módulos</h3>
              <div className="lista compacta">{mods.map((x) => <ItemEntrada key={x.id} e={x} />)}</div>
            </section>
          )}
          <PratiqueNoLab id={e.id} />
          <TesteSe id={e.id} />
          {e.tags.length > 0 && (
            <section className="painel">
              <h3>Tags</h3>
              <div className="tags">
                {e.tags.map((t) => (
                  <a key={t} className="tag" href={`#/glossario?q=${encodeURIComponent(t)}`}>#{t}</a>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </article>
  );
}
