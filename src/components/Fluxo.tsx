import { useMemo, useState } from 'react';
import type { Fluxo as DadosFluxo, OpcaoFluxo, TipoFim } from '../lib/visuais';
import { ICONES } from './Cena';

/*
 * Árvore de decisão (```fluxo): uma pergunta por vez, com as respostas em botões.
 * O caminho já respondido fica numa trilha em cima (dá para voltar clicando nela)
 * e o fim mostra a conclusão colorida: resolvido, atenção, erro ou informação.
 */

const ROTULO_FIM: Record<TipoFim, string> = {
  ok: 'Resolvido',
  alerta: 'Atenção',
  erro: 'Problema sério',
  info: 'Conclusão',
};

const SIMBOLO_FIM: Record<TipoFim, string> = { ok: '✓', alerta: '!', erro: '✕', info: 'i' };

interface Etapa {
  no: string;
  /** HTML da resposta escolhida nesta etapa (vazio enquanto é a atual) */
  resposta?: string;
}

export function Fluxo({ dados }: { dados: DadosFluxo }) {
  const porId = useMemo(() => new Map(dados.nos.map((n) => [n.id, n])), [dados]);
  const [caminho, setCaminho] = useState<Etapa[]>([{ no: dados.inicio }]);

  const atual = porId.get(caminho[caminho.length - 1].no)!;
  const anteriores = caminho.slice(0, -1);
  const perguntasFeitas = caminho.filter((e) => porId.get(e.no)?.pergunta).length;

  const responder = (o: OpcaoFluxo) =>
    setCaminho((c) => [...c.slice(0, -1), { no: c[c.length - 1].no, resposta: o.html ?? o.texto }, { no: o.vai }]);
  const voltarPara = (k: number) => setCaminho((c) => [...c.slice(0, k), { no: c[k].no }]);
  const recomecar = () => setCaminho([{ no: dados.inicio }]);

  return (
    <div className="cena fluxo">
      <div className="cena-topo">
        <span className="cena-selo">Decida passo a passo</span>
        {dados.titulo && <strong className="cena-titulo" dangerouslySetInnerHTML={{ __html: dados.titulo }} />}
      </div>

      <div className="fluxo-corpo">
        {anteriores.length > 0 && (
          <ol className="fluxo-trilha" aria-label="Respostas até aqui">
            {anteriores.map((e, k) => {
              const n = porId.get(e.no)!;
              return (
                <li key={k}>
                  <button type="button" className="fluxo-trilha-item" onClick={() => voltarPara(k)} title="Voltar para esta pergunta">
                    <span className="fluxo-trilha-p" dangerouslySetInnerHTML={{ __html: n.html?.pergunta ?? n.pergunta ?? '' }} />
                    <span className="fluxo-trilha-r" dangerouslySetInnerHTML={{ __html: e.resposta ?? '' }} />
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        {atual.pergunta ? (
          <div key={caminho.length} className="fluxo-cartao" aria-live="polite">
            <div className="fluxo-cabeca">
              <span className="fluxo-icone" aria-hidden="true">
                {atual.icone ? (
                  <svg viewBox="0 0 24 24">{ICONES[atual.icone]}</svg>
                ) : (
                  <span className="fluxo-numero">{perguntasFeitas}</span>
                )}
              </span>
              <div>
                <span className="fluxo-contador">Pergunta {perguntasFeitas}</span>
                <p className="fluxo-pergunta" dangerouslySetInnerHTML={{ __html: atual.html?.pergunta ?? atual.pergunta }} />
              </div>
            </div>
            {atual.dica && <div className="fluxo-dica" dangerouslySetInnerHTML={{ __html: atual.html?.dica ?? atual.dica }} />}
            <div className="fluxo-opcoes">
              {atual.opcoes.map((o) => (
                <button key={o.vai + o.texto} type="button" className="fluxo-opcao" onClick={() => responder(o)}>
                  <span dangerouslySetInnerHTML={{ __html: o.html ?? o.texto }} />
                  <span className="fluxo-seta" aria-hidden="true">
                    →
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div key={caminho.length} className={`fluxo-cartao fluxo-fim fim-${atual.tipo}`} aria-live="polite">
            <div className="fluxo-cabeca">
              <span className="fluxo-icone fluxo-icone-fim" aria-hidden="true">
                {atual.icone ? <svg viewBox="0 0 24 24">{ICONES[atual.icone]}</svg> : SIMBOLO_FIM[atual.tipo]}
              </span>
              <span className="fluxo-fim-rotulo">{ROTULO_FIM[atual.tipo]}</span>
            </div>
            <div className="fluxo-fim-texto" dangerouslySetInnerHTML={{ __html: atual.html?.fim ?? atual.fim ?? '' }} />
          </div>
        )}
      </div>

      <div className="cena-controles">
        <button type="button" className="botao cena-botao" onClick={() => voltarPara(caminho.length - 2)} disabled={caminho.length < 2}>
          ← Voltar
        </button>
        <span className="cena-espaco" />
        <button type="button" className="botao cena-botao" onClick={recomecar} disabled={caminho.length < 2}>
          ↺ Recomeçar
        </button>
      </div>
    </div>
  );
}
