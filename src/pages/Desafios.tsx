import { useRef, useState, type ChangeEvent } from 'react';
import { baixarBackup, importarBackup, lerBackup, temProgresso } from '../lib/backup';
import { desafios, desafiosDe } from '../lib/content';
import { NIVEIS, NOTA_MINIMA, QUESTOES_TREINO, type Desafio, type Nivel } from '../lib/desafios';
import { checklists, favoritos, labsFeitos, lidos, resultados, useStore, type ResultadoDesafio } from '../lib/storage';
import { LABORATORIOS } from '../lab';
import { Icone } from '../components/Icone';
import { SeloCategoria } from '../components/Selos';

/* ============ Regras de progresso ============ */

export type Resultados = Record<string, ResultadoDesafio>;

export const aprovado = (r: Resultados, id: string) => !!r[id]?.aprovadoEm;

export const desafiosDoNivel = (n: number) => desafios.filter((d) => d.nivel === n);

/** Só os níveis que têm desafio escrito. */
export const niveisComDesafio = () => NIVEIS.filter((n) => desafiosDoNivel(n.n).length > 0);

export const nivelDe = (n: number): Nivel => NIVEIS.find((x) => x.n === n) ?? NIVEIS[0];

/** Um nível destrava quando todos os desafios dos níveis anteriores foram aprovados. */
export function nivelLiberado(n: number, r: Resultados): boolean {
  for (let k = 1; k < n; k++) {
    if (!desafiosDoNivel(k).every((d) => aprovado(r, d.id))) return false;
  }
  return true;
}

export const nivelConcluido = (n: number, r: Resultados) => {
  const ds = desafiosDoNivel(n);
  return ds.length > 0 && ds.every((d) => aprovado(r, d.id));
};

/** O nível em que a pessoa está: o mais alto já destravado. */
export function nivelAtual(r: Resultados): Nivel {
  const niveis = niveisComDesafio();
  return [...niveis].reverse().find((n) => nivelLiberado(n.n, r)) ?? niveis[0] ?? NIVEIS[0];
}

/** Próximo desafio a fazer: o primeiro destravado e ainda não aprovado. */
export function proximoDesafio(r: Resultados, exceto?: string): Desafio | undefined {
  return desafios.find((d) => d.id !== exceto && nivelLiberado(d.nivel, r) && !aprovado(r, d.id));
}

export const dataBR = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');

const estiloNivel = (n: Nivel) => ({ '--n': n.cor }) as React.CSSProperties;

/* ============ Componentes ============ */

export function SeloNivel({ n }: { n: number }) {
  const nivel = nivelDe(n);
  return (
    <span className="selo selo-nivel" style={estiloNivel(nivel)}>
      Nível {nivel.n} · {nivel.nome}
    </span>
  );
}

/** Onde a pessoa está: escada dos níveis, contagem e o próximo passo. */
export function PainelNivel({ compacto = false }: { compacto?: boolean }) {
  const r = useStore(resultados);
  const niveis = niveisComDesafio();
  if (!niveis.length) return null;
  const atual = nivelAtual(r);
  const total = desafios.length;
  const feitos = desafios.filter((d) => aprovado(r, d.id)).length;
  const proximo = proximoDesafio(r);
  const tudo = feitos === total;

  return (
    <section className={`painel painel-nivel${compacto ? ' compacto' : ''}`} style={estiloNivel(atual)}>
      <div className="painel-nivel-texto">
        <span className="painel-nivel-rotulo">{tudo ? 'Todos os níveis concluídos' : 'Seu nível'}</span>
        <strong className="painel-nivel-nome">
          Nível {atual.n} · {atual.nome}
        </strong>
        <span className="painel-nivel-conta">
          {feitos} de {total} desafios aprovados
        </span>
      </div>

      <ol className="escada" aria-label="Níveis">
        {niveis.map((n) => {
          const concluido = nivelConcluido(n.n, r);
          const liberado = nivelLiberado(n.n, r);
          const estado = concluido ? 'concluido' : liberado ? 'liberado' : 'bloqueado';
          return (
            <li key={n.n} className={`degrau ${estado}`} style={estiloNivel(n)} title={`Nível ${n.n} · ${n.nome}`}>
              <span className="degrau-marca">
                {concluido ? <Icone nome="check" tamanho={14} /> : liberado ? n.n : <Icone nome="cadeado" tamanho={12} />}
              </span>
              <span className="degrau-nome">{n.nome}</span>
            </li>
          );
        })}
      </ol>

      <div className="painel-nivel-acoes">
        {proximo && (
          <a className="botao primario" href={`#/d/${proximo.id}`}>
            {feitos === 0 ? 'Começar' : 'Continuar'}: {proximo.titulo} <Icone nome="direita" tamanho={16} />
          </a>
        )}
        <a className="botao" href="#/d/treino" title={`${QUESTOES_TREINO} questões sorteadas dos níveis que você já destravou`}>
          <Icone nome="raio" tamanho={16} /> Treino rápido
        </a>
        {compacto && (
          <a className="botao discreto" href="#/d">
            Ver todos <Icone nome="direita" tamanho={14} />
          </a>
        )}
      </div>
    </section>
  );
}

function statusDesafio(d: Desafio, r: Resultados, liberado: boolean): { classe: string; texto: React.ReactNode } {
  const res = r[d.id];
  if (!liberado) return { classe: 'bloqueado', texto: <><Icone nome="cadeado" tamanho={13} /> Bloqueado</> };
  if (res?.aprovadoEm) {
    return {
      classe: 'aprovado',
      texto: <><Icone nome="check" tamanho={13} /> Aprovado em {dataBR(res.aprovadoEm)} · melhor nota {res.melhor}%</>,
    };
  }
  if (res) return { classe: 'tentado', texto: <>Melhor nota {res.melhor}% · {res.tentativas} tentativa{res.tentativas > 1 ? 's' : ''}</> };
  return { classe: 'novo', texto: 'Ainda não feito' };
}

export function CartaoDesafio({ d }: { d: Desafio }) {
  const r = useStore(resultados);
  const liberado = nivelLiberado(d.nivel, r);
  const s = statusDesafio(d, r, liberado);
  const corpo = (
    <>
      <span className="cartao-faixa" />
      <span className="cartao-topo">
        <SeloCategoria id={d.categoria} />
        <span className="cartao-contagem">{d.questoes.length} questões</span>
      </span>
      <strong>{d.titulo}</strong>
      <span className="cartao-resumo">{d.resumo}</span>
      <span className={`cartao-status ${s.classe}`}>{s.texto}</span>
    </>
  );
  const estilo = estiloNivel(nivelDe(d.nivel));
  if (!liberado) {
    return (
      <div className="cartao-modulo cartao-desafio bloqueado" style={estilo} aria-disabled="true">
        {corpo}
      </div>
    );
  }
  return (
    <a className={`cartao-modulo cartao-desafio ${s.classe}`} style={estilo} href={`#/d/${d.id}`}>
      {corpo}
    </a>
  );
}

/* ============ Guardar o progresso num arquivo ============ */

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`;
}

function PainelBackup() {
  const r = useStore(resultados);
  // assina as outras listas para o botão Exportar acordar quando algo for marcado
  useStore(lidos);
  useStore(favoritos);
  useStore(checklists);
  const labs = useStore(labsFeitos);
  const entrada = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const temResultado = Object.keys(r).length > 0;

  const exportar = () => {
    const aprovados = desafios.filter((d) => aprovado(r, d.id));
    const nivel = nivelAtual(r);
    baixarBackup({
      nivel: `Nível ${nivel.n} · ${nivel.nome}`,
      desafiosAprovados: `${aprovados.length} de ${desafios.length}`,
      laboratorios: `${Object.keys(labs).length} de ${LABORATORIOS.length}`,
    });
    setAviso({ tipo: 'ok', texto: 'Arquivo baixado. Guarde num lugar seguro (OneDrive, Google Drive, pendrive) para não depender deste navegador.' });
  };

  const importar = async (ev: ChangeEvent<HTMLInputElement>) => {
    const arquivo = ev.target.files?.[0];
    ev.target.value = ''; // deixa escolher o mesmo arquivo de novo
    if (!arquivo) return;
    try {
      const backup = lerBackup(await arquivo.text());
      const res = importarBackup(backup);
      const partes = [
        `${plural(res.aprovados, 'desafio aprovado', 'desafios aprovados')}${res.novosAprovados ? ` (${res.novosAprovados} novo${res.novosAprovados === 1 ? '' : 's'} aqui)` : ''}`,
        res.notasMelhores ? plural(res.notasMelhores, 'nota melhorada', 'notas melhoradas') : '',
        res.lidos ? plural(res.lidos, 'página lida', 'páginas lidas') : '',
        res.favoritos ? plural(res.favoritos, 'favorito', 'favoritos') : '',
        res.novosLabs ? plural(res.novosLabs, 'laboratório terminado', 'laboratórios terminados') : '',
      ].filter(Boolean);
      const nivel = nivelAtual(resultados.get());
      const de = res.exportadoEm ? ` de ${dataBR(res.exportadoEm)}` : '';
      if (!res.mudou) {
        setAviso({ tipo: 'ok', texto: `O arquivo${de} não trouxe nada novo: tudo o que ele tem já estava neste navegador.` });
        return;
      }
      setAviso({
        tipo: 'ok',
        texto: `Progresso${de} importado: ${partes.join(', ')}. Seu nível agora é ${nivel.n} · ${nivel.nome}.`,
      });
    } catch (e) {
      setAviso({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Não consegui ler esse arquivo.' });
    }
  };

  const zerar = () => {
    if (window.confirm('Apagar todos os seus resultados dos desafios? Os níveis voltam a ficar bloqueados. Se não exportou um arquivo antes, não tem como desfazer.')) {
      resultados.set({});
      setAviso(null);
    }
  };

  return (
    <section className="painel painel-backup">
      <div className="backup-texto">
        <h2>Seu progresso</h2>
        <p>
          Fica salvo neste navegador. Exporte um arquivo para guardar a prova das suas aprovações ou levar tudo para outro
          computador. Vão junto as páginas lidas, os favoritos e as checklists. Importar não apaga nada: o Atlas junta com o
          que já está aqui e fica com a melhor nota de cada desafio.
        </p>
      </div>
      <div className="backup-acoes">
        <button type="button" className="botao" onClick={exportar} disabled={!temProgresso()}>
          <Icone nome="baixar" tamanho={15} /> Exportar progresso
        </button>
        <button type="button" className="botao" onClick={() => entrada.current?.click()}>
          <Icone nome="enviar" tamanho={15} /> Importar arquivo
        </button>
        <input ref={entrada} type="file" accept=".json,application/json" hidden onChange={importar} />
        {temResultado && (
          <button type="button" className="botao discreto" onClick={zerar}>
            Zerar resultados
          </button>
        )}
      </div>
      {aviso && (
        <p className={`backup-aviso ${aviso.tipo}`} role={aviso.tipo === 'erro' ? 'alert' : 'status'}>
          <Icone nome={aviso.tipo === 'ok' ? 'check' : 'fechar'} tamanho={14} /> {aviso.texto}
        </p>
      )}
    </section>
  );
}

export function PaginaDesafios() {
  const r = useStore(resultados);
  const niveis = niveisComDesafio();

  return (
    <div className="pagina-desafios">
      <header className="cabecalho-pagina">
        <h1>Desafios</h1>
        <p>
          Prove o que aprendeu. Cada desafio é uma prova curta com questões de escolha, ordem, associação e resposta digitada,
          muitas a partir de saídas de comando reais. Passe com {NOTA_MINIMA}% ou mais em todos os desafios de um nível para
          destravar o próximo.
        </p>
      </header>

      {niveis.length === 0 ? (
        <p className="vazio">Ainda não há desafios. Crie o primeiro com <code>npm run novo -- desafio &lt;id&gt; "Título"</code>.</p>
      ) : (
        <>
          <PainelNivel />
          {niveis.map((n) => {
            const ds = desafiosDoNivel(n.n);
            const liberado = nivelLiberado(n.n, r);
            const feitos = ds.filter((d) => aprovado(r, d.id)).length;
            const anterior = niveis.filter((x) => x.n < n.n).pop();
            return (
              <section key={n.n} className={`nivel${liberado ? '' : ' bloqueado'}`} style={estiloNivel(n)}>
                <header className="nivel-cabecalho">
                  <span className="nivel-num">{n.n}</span>
                  <div className="nivel-texto">
                    <h2>{n.nome}</h2>
                    <p>{n.descricao}</p>
                  </div>
                  <span className="nivel-status">
                    {liberado ? (
                      <>
                        {feitos} de {ds.length} aprovados
                      </>
                    ) : (
                      <>
                        <Icone nome="cadeado" tamanho={14} /> Passe no Nível {anterior?.n} para destravar
                      </>
                    )}
                  </span>
                </header>
                <div className="grade-cartoes">
                  {ds.map((d) => (
                    <CartaoDesafio key={d.id} d={d} />
                  ))}
                </div>
              </section>
            );
          })}
          <PainelBackup />
        </>
      )}
    </div>
  );
}

/** Na lateral de um termo: os desafios que cobram aquele assunto. */
export function TesteSe({ id }: { id: string }) {
  const r = useStore(resultados);
  const lista = desafiosDe.get(id) ?? [];
  if (!lista.length) return null;
  return (
    <section className="painel">
      <h3>Teste-se</h3>
      <div className="lista compacta">
        {lista.map((d) => {
          const liberado = nivelLiberado(d.nivel, r);
          const nivel = nivelDe(d.nivel);
          return (
            <a key={d.id} className="item-entrada" href={liberado ? `#/d/${d.id}` : '#/d'}>
              <span className="item-ponto" style={{ background: nivel.cor }} />
              <span className="item-texto">
                <span className="item-titulo">
                  {d.titulo}
                  {aprovado(r, d.id) && <Icone nome="check" tamanho={14} />}
                  {!liberado && <Icone nome="cadeado" tamanho={13} />}
                </span>
                <span className="item-resumo">
                  Nível {nivel.n} · {nivel.nome} · {d.questoes.length} questões
                </span>
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
