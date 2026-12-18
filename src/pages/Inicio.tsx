import { arestas, categorias, entradas, modulos, porId } from '../lib/content';
import { favoritos, lidos, recentes, useStore } from '../lib/storage';
import type { Entrada } from '../lib/types';
import { Icone } from '../components/Icone';
import { ItemEntrada } from '../components/Selos';
import { CartaoModulo } from './Modulos';
import { PainelNivel } from './Desafios';
import { desafios } from '../lib/content';
import { LABORATORIOS } from '../lab';
import { CartaoLab } from './Labs';

export function Inicio({ abrirBusca }: { abrirBusca: () => void }) {
  const favs = useStore(favoritos);
  const vistos = useStore(recentes);
  useStore(lidos);

  const termos = entradas.filter((e) => e.tipo === 'termo');
  const procedimentos = entradas.filter((e) => e.tipo === 'procedimento');
  const clientes = entradas.filter((e) => e.tipo === 'cliente');
  const resolver = (ids: string[]) => ids.map((id) => porId.get(id)).filter((e): e is Entrada => !!e);
  const contagem = (cat: string) => entradas.filter((e) => e.categoria === cat && e.tipo !== 'modulo').length;

  return (
    <div className="inicio">
      <section className="hero">
        <p className="hero-sobre">Base de conhecimento de infraestrutura de TI</p>
        <h1>O que você precisa resolver hoje?</h1>
        <p className="hero-sub">
          Termos ligados entre si, do “o que é” até “como configurar no equipamento”, mais os procedimentos do dia a dia.
        </p>
        <button type="button" className="hero-busca" onClick={abrirBusca}>
          <Icone nome="busca" />
          <span>Buscar termo, comando ou procedimento…</span>
          <kbd>Ctrl K</kbd>
        </button>
        <dl className="numeros">
          <div><dt>Termos</dt><dd>{termos.length}</dd></div>
          <div><dt>Procedimentos</dt><dd>{procedimentos.length}</dd></div>
          <div><dt>Módulos</dt><dd>{modulos.length}</dd></div>
          <div><dt>Ligações</dt><dd>{arestas.length}</dd></div>
          {desafios.length > 0 && <div><dt>Desafios</dt><dd>{desafios.length}</dd></div>}
          <div><dt>Laboratórios</dt><dd>{LABORATORIOS.length}</dd></div>
          {clientes.length > 0 && <div><dt>Clientes</dt><dd>{clientes.length}</dd></div>}
        </dl>
      </section>

      <section>
        <div className="cabecalho-secao">
          <h2>Módulos</h2>
          <a href="#/m" className="link-mais">Ver todos <Icone nome="direita" tamanho={14} /></a>
        </div>
        <div className="grade-cartoes">
          {modulos.map((m) => (
            <CartaoModulo key={m.id} m={m} />
          ))}
        </div>
      </section>

      <section>
        <div className="cabecalho-secao">
          <h2>Laboratório</h2>
          <a href="#/lab" className="link-mais">Ver todos <Icone nome="direita" tamanho={14} /></a>
        </div>
        <div className="grade-cartoes">
          {LABORATORIOS.slice(0, 3).map((l) => (
            <CartaoLab key={l.id} lab={l} />
          ))}
        </div>
      </section>

      {desafios.length > 0 && (
        <section>
          <div className="cabecalho-secao">
            <h2>Desafios</h2>
            <a href="#/d" className="link-mais">Ver todos <Icone nome="direita" tamanho={14} /></a>
          </div>
          <PainelNivel compacto />
        </section>
      )}

      <div className="duas-colunas">
        <section className="painel">
          <h2><Icone nome="estrela" tamanho={16} /> Favoritos</h2>
          {favs.length ? (
            <div className="lista">{resolver(favs).map((e) => <ItemEntrada key={e.id} e={e} />)}</div>
          ) : (
            <p className="vazio">Marque a estrela numa página para ela aparecer aqui. Bom para o que você consulta toda hora.</p>
          )}
        </section>
        <section className="painel">
          <h2><Icone nome="relogio" tamanho={16} /> Vistos recentemente</h2>
          {vistos.length ? (
            <div className="lista">{resolver(vistos.slice(0, 6)).map((e) => <ItemEntrada key={e.id} e={e} />)}</div>
          ) : (
            <p className="vazio">As páginas que você abrir aparecem aqui.</p>
          )}
        </section>
      </div>

      <div className="duas-colunas">
        <section className="painel">
          <h2><Icone nome="passos" tamanho={16} /> Procedimentos</h2>
          <div className="lista">{procedimentos.map((e) => <ItemEntrada key={e.id} e={e} />)}</div>
        </section>
        <section className="painel">
          <h2><Icone nome="livro" tamanho={16} /> Categorias</h2>
          <div className="lista-categorias">
            {categorias
              .filter((c) => contagem(c.id) > 0)
              .map((c) => (
                <a key={c.id} className="categoria" href={`#/glossario?cat=${c.id}`} style={{ '--c': c.cor } as React.CSSProperties}>
                  <span className="categoria-nome"><span className="ponto" />{c.nome}<span className="categoria-num">{contagem(c.id)}</span></span>
                  <span className="categoria-desc">{c.descricao}</span>
                </a>
              ))}
          </div>
        </section>
      </div>
    </div>
  );
}
