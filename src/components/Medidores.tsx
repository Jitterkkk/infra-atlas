import { useEffect, useRef, useState } from 'react';
import type { Medidor, Medidores as DadosMedidores } from '../lib/visuais';

/*
 * Mostradores (```medidores): um ponteiro por recurso (CPU, memória, disco, rede),
 * com faixa verde / amarela / vermelha. Cada aba é um cenário; ao trocar, os
 * ponteiros andam e os números contam até o valor novo.
 */

const R = 58;
const CX = 80;
const CY = 78;
const TROCA_MS = 3800;

const ponto = (f: number, r = R) => {
  const a = Math.PI * (1 - f);
  return `${(CX + r * Math.cos(a)).toFixed(2)} ${(CY - r * Math.sin(a)).toFixed(2)}`;
};
const arco = (f0: number, f1: number, r = R) => `M${ponto(f0, r)} A${r} ${r} 0 0 1 ${ponto(f1, r)}`;

type Estado = 'normal' | 'atencao' | 'critico';

function estadoDe(m: Medidor, v: number): Estado {
  if (m.critico !== undefined && v >= m.critico) return 'critico';
  if (m.atencao !== undefined && v >= m.atencao) return 'atencao';
  return 'normal';
}

const NOME_ESTADO: Record<Estado, string> = { normal: 'Normal', atencao: 'Atenção', critico: 'Crítico' };

/** Número que conta suavemente até o valor novo. */
function useContagem(alvo: number) {
  const [v, setV] = useState(alvo);
  const de = useRef(alvo);
  useEffect(() => {
    const inicio = performance.now();
    const origem = de.current;
    const reduzir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduzir) {
      de.current = alvo;
      setV(alvo);
      return;
    }
    let id = 0;
    const passo = (t: number) => {
      const p = Math.min(1, (t - inicio) / 700);
      const suave = 1 - Math.pow(1 - p, 3);
      const atual = origem + (alvo - origem) * suave;
      de.current = atual;
      setV(atual);
      if (p < 1) id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [alvo]);
  return v;
}

function Mostrador({ m, valor }: { m: Medidor; valor: number }) {
  const mostrado = useContagem(valor);
  const f = Math.max(0, Math.min(1, valor / m.max));
  const estado = estadoDe(m, valor);
  const fa = m.atencao !== undefined ? Math.min(1, m.atencao / m.max) : 1;
  const fc = m.critico !== undefined ? Math.min(1, m.critico / m.max) : 1;
  const casas = Math.abs(valor) < 10 && valor % 1 !== 0 ? 1 : 0;

  return (
    <figure className={`med med-${estado}`}>
      <svg viewBox="0 0 160 100" role="img" aria-label={`${m.nome}: ${valor} ${m.unidade}, ${NOME_ESTADO[estado]}`}>
        <path className="med-trilho" d={arco(0, 1)} />
        {/* faixas de referência, por fora do trilho */}
        <path className="med-faixa faixa-normal" d={arco(0, fa, R + 13)} />
        {fa < fc && <path className="med-faixa faixa-atencao" d={arco(fa, fc, R + 13)} />}
        {fc < 1 && <path className="med-faixa faixa-critico" d={arco(fc, 1, R + 13)} />}
        <path className="med-valor" d={arco(0, 1)} pathLength={100} style={{ strokeDashoffset: 100 - f * 100 }} />
        <g transform={`translate(${CX} ${CY})`}>
          <g className="med-agulha" style={{ transform: `rotate(${f * 180}deg)` }}>
            <path d={`M0 -3.5L${-(R - 6)} 0L0 3.5z`} />
          </g>
          <circle className="med-eixo" r={6} />
        </g>
      </svg>
      <div className="med-numero">
        {mostrado.toFixed(casas).replace('.', ',')}
        <small>{m.unidade}</small>
        {valor > m.max && <span className="med-estouro" title="Acima do fim da escala">▲</span>}
      </div>
      <figcaption>
        <strong>{m.nome}</strong>
        <span className={`med-estado est-${estado}`}>{NOME_ESTADO[estado]}</span>
      </figcaption>
    </figure>
  );
}

export function Medidores({ dados }: { dados: DadosMedidores }) {
  const [i, setI] = useState(0);
  const [tocando, setTocando] = useState(false);
  const c = dados.cenarios[i];

  useEffect(() => {
    if (!tocando) return;
    const t = window.setTimeout(() => {
      if (i >= dados.cenarios.length - 1) setTocando(false);
      else setI(i + 1);
    }, TROCA_MS);
    return () => window.clearTimeout(t);
  }, [tocando, i, dados.cenarios.length]);

  return (
    <div className="cena medidores">
      <div className="cena-topo">
        <span className="cena-selo">Painel do servidor</span>
        {dados.titulo && <strong className="cena-titulo" dangerouslySetInnerHTML={{ __html: dados.titulo }} />}
      </div>

      <div className="med-abas" role="tablist" aria-label="Cenários">
        {dados.cenarios.map((x, k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={k === i}
            className={`med-aba${k === i ? ' ativo' : ''}`}
            onClick={() => {
              setTocando(false);
              setI(k);
            }}
          >
            {x.nome}
          </button>
        ))}
        {dados.cenarios.length > 1 && (
          <button
            type="button"
            className="botao cena-botao med-tocar"
            onClick={() => {
              if (!tocando && i === dados.cenarios.length - 1) setI(0);
              setTocando((t) => !t);
            }}
          >
            {tocando ? '❚❚ Pausar' : '▶ Comparar'}
          </button>
        )}
      </div>

      <div className="med-grade">
        {dados.medidores.map((m, k) => (
          <Mostrador key={m.nome} m={m} valor={c.valores[k]} />
        ))}
      </div>

      {(c.html || c.nota) && (
        <div className="cena-painel">
          <div key={i} className="cena-texto med-nota" aria-live="polite">
            <span className="cena-contador">{c.nome}</span>
            <div dangerouslySetInnerHTML={{ __html: c.html ?? c.nota ?? '' }} />
          </div>
        </div>
      )}
    </div>
  );
}
