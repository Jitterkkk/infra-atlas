import { useState } from 'react';
import { caboFonte, colocarDisco, emRebuild, estadoVolume, guardarDisco, NOME_ESTADO_DISCO, NOME_ESTADO_VOLUME, saudeGeral, tamanho, tirarDisco, volumeDaBaia } from '../../lab/hardware';
import type { Chassi, DiscoFisico } from '../../lab/tipos';
import type { PropsTela } from './TelasWindows';

/*
 * O servidor físico na bancada: a frente com as 8 gavetas de disco (clique para
 * puxar ou colocar um disco) e a traseira com as duas fontes (clique no cabo de
 * energia). Os LEDs seguem o estado da controladora: verde piscando = atividade,
 * âmbar piscando = falha, verde rápido = rebuild, azul = identificação.
 */

const RITMO = [0.9, 1.3, 0.7, 1.7, 1.1, 0.8, 1.5, 1.2];

type Pergunta = { tipo: 'tirar'; baia: number; texto: string } | { tipo: 'fonte'; fonte: number; texto: string };

function ledEstado(d: DiscoFisico, identificando: boolean): string {
  if (identificando) return 'led-identifica';
  if (d.estado === 'falha') return 'led-falha';
  if (d.estado === 'rebuild') return 'led-rebuild';
  if (d.estado === 'estrangeiro') return 'led-falha';
  return 'led-ok';
}

function Frente({ c, ligado, escolher }: { c: Chassi; ligado: boolean; escolher: (baia: number) => void }) {
  const s = saudeGeral(c);
  return (
    <svg viewBox="0 0 800 160" className="hw-svg sf-svg" role="group" aria-label="Frente do servidor">
      <rect className="hw-chassi" x={20} y={10} width={760} height={140} rx={6} />
      <rect className="hw-orelha" x={20} y={10} width={46} height={140} rx={6} />
      <rect className="hw-orelha" x={734} y={10} width={46} height={140} rx={6} />
      {[
        [43, 22],
        [43, 138],
        [757, 22],
        [757, 138],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} className="hw-parafuso" cx={cx} cy={cy} r={4} />
      ))}
      <g aria-hidden="true">
        <rect className={`hw-lcd${s !== 'ok' && ligado ? ' falha' : ''}`} x={30} y={40} width={26} height={22} rx={2} />
        <text className="hw-lcd-texto" x={43} y={55}>
          {!ligado ? '' : s === 'ok' ? 'OK' : '!'}
        </text>
        <circle className={`hw-led ${!ligado ? 'led-apagado' : s === 'ok' ? 'led-ok' : 'led-falha'}`} cx={36} cy={74} r={3.5} />
        <circle className={`hw-led ${ligado ? 'led-ok' : 'led-apagado'}`} cx={50} cy={74} r={3.5} />
        <circle className={`hw-led ${c.piscando !== undefined ? 'led-identifica' : 'led-apagado'}`} cx={43} cy={88} r={3} />
        <circle className="hw-botao" cx={43} cy={119} r={10} />
        <path className="hw-botao-simbolo" d="M43 113v6M39.2 115.2a6 6 0 1 0 7.6 0" />
      </g>
      {c.baias.map((d, n) => {
        const x = 78 + (n % 4) * 130;
        const y = 17 + Math.floor(n / 4) * 64;
        const vol = volumeDaBaia(c, n);
        const rotulo = d ? `Gaveta ${n}: disco ${NOME_ESTADO_DISCO[d.estado]}${vol ? ` do ${vol.id}` : ''}. Clique para puxar.` : `Gaveta ${n} vazia. Clique para colocar um disco.`;
        const identificando = c.piscando === n;
        return (
          <g
            key={n}
            className={`hw-peca sf-baia${d ? '' : ' vazia'}${d?.estado === 'falha' ? ' falha' : ''}${identificando ? ' identifica' : ''}`}
            role="button"
            tabIndex={0}
            aria-label={rotulo}
            onClick={() => escolher(n)}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault();
                escolher(n);
              }
            }}
          >
            <title>{rotulo}</title>
            {d ? (
              <g className={`hw-baia${d.estado === 'falha' ? ' falha' : ''}`}>
                <rect className="hw-baia-corpo" x={x} y={y} width={126} height={60} rx={3} />
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <path key={i} className="hw-grade" d={`M${x + 26 + i * 12} ${y + 10}v40`} />
                ))}
                <rect className="hw-alca" x={x + 6} y={y + 8} width={12} height={44} rx={3} />
                <text className="hw-baia-num" x={x + 12} y={y + 34}>
                  {n}
                </text>
                <circle
                  className={`hw-led ${ligado && (d.estado === 'online' || d.estado === 'rebuild') ? 'led-atividade' : 'led-apagado'}`}
                  cx={x + 112}
                  cy={y + 18}
                  r={3.5}
                  style={{ animationDuration: `${d.estado === 'rebuild' ? 0.35 : RITMO[n]}s`, animationDelay: `${n * 0.17}s` }}
                />
                <circle className={`hw-led ${ligado ? ledEstado(d, identificando) : 'led-apagado'}`} cx={x + 112} cy={y + 34} r={3.5} />
                <text className="sf-baia-tam" x={x + 112} y={y + 52}>
                  {tamanho(d.tamanhoGB)}
                </text>
              </g>
            ) : (
              <g>
                <rect className="sf-vazia" x={x} y={y} width={126} height={60} rx={3} />
                <text className="sf-vazia-texto" x={x + 63} y={y + 34}>
                  gaveta {n} vazia
                </text>
              </g>
            )}
            <rect className="hw-alvo" x={x - 2} y={y - 2} width={130} height={64} rx={5} />
          </g>
        );
      })}
      <rect className="hw-placa" x={608} y={22} width={118} height={76} rx={4} />
      <text className="hw-legenda" x={667} y={52}>
        vídeo · USB
      </text>
      <rect className="hw-etiqueta" x={610} y={112} width={114} height={24} rx={3} />
      <text className="hw-etiqueta-texto" x={667} y={128}>
        {c.serviceTag}
      </text>
    </svg>
  );
}

function Traseira({ c, ligado, mexer }: { c: Chassi; ligado: boolean; mexer: (fonte: number) => void }) {
  return (
    <svg viewBox="0 0 800 196" className="hw-svg sf-svg" role="group" aria-label="Traseira do servidor">
      <rect className="hw-chassi" x={20} y={10} width={760} height={140} rx={6} />
      {[0, 1, 2].map((i) => (
        <rect key={i} className="hw-slot" x={34} y={20 + i * 21} width={266} height={17} rx={2} />
      ))}
      <g aria-hidden="true">
        <rect className="hw-moldura-gerencia" x={137} y={99} width={32} height={30} rx={3} />
        <rect className="hw-porta" x={141} y={104} width={24} height={20} rx={2} />
        <rect className={`hw-led ${ligado ? 'led-link' : 'led-apagado'}`} x={143} y={106} width={5} height={3} rx={1} />
        <text className="hw-legenda gerencia" x={153} y={140}>
          RMC
        </text>
        <path className="sf-cabo-rede gerencia" d="M153 124 C153 168 150 176 150 196" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect className="hw-porta" x={184 + i * 30} y={104} width={24} height={20} rx={2} />
            <rect className={`hw-led ${ligado && i === 0 ? 'led-link' : 'led-apagado'}`} x={186 + i * 30} y={106} width={5} height={3} rx={1} />
          </g>
        ))}
        <path className="sf-cabo-rede" d="M196 124 C196 168 200 176 200 196" />
        <text className="hw-legenda" x={242} y={140}>
          rede 1 · 2 · 3 · 4
        </text>
        {Array.from({ length: 6 }, (_, l) =>
          Array.from({ length: 13 }, (_, k) => <circle key={`${l}-${k}`} className="hw-furo" cx={326 + k * 15 + (l % 2) * 7} cy={30 + l * 19} r={4.5} />),
        )}
      </g>
      {c.fontes.map((f, i) => {
        const x = i === 0 ? 532 : 656;
        const energia = f.cabo;
        const rotulo = `Fonte ${i + 1}: ${energia ? 'cabo de energia ligado' : 'sem cabo de energia'}. Clique para ${energia ? 'desligar' : 'ligar'} o cabo.`;
        return (
          <g
            key={i}
            className={`hw-peca hw-fonte${energia ? '' : ' falha'}`}
            role="button"
            tabIndex={0}
            aria-label={rotulo}
            onClick={() => mexer(i)}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault();
                mexer(i);
              }
            }}
          >
            <title>{rotulo}</title>
            <rect className="hw-fonte-corpo" x={x} y={22} width={116} height={116} rx={4} />
            <circle className="hw-ventoinha-aro" cx={x + 50} cy={62} r={30} />
            <g className={`hw-ventoinha${energia && ligado ? '' : ' parada'}`} style={{ transformOrigin: `${x + 50}px 62px` }}>
              {[0, 72, 144, 216, 288].map((a) => (
                <path key={a} className="hw-pa" d={`M${x + 50} 62q10 -6 4 -24q-10 2 -4 24`} transform={`rotate(${a} ${x + 50} 62)`} />
              ))}
              <circle className="hw-cubo" cx={x + 50} cy={62} r={6} />
            </g>
            <rect className="hw-tomada" x={x + 12} y={104} width={30} height={22} rx={3} />
            {[0, 1, 2].map((k) => (
              <rect key={k} className="hw-pino-tomada" x={x + 18 + k * 7} y={111} width={3} height={8} rx={1} />
            ))}
            <path className="hw-alca-fonte" d={`M${x + 100} 32v92`} />
            <circle className={`hw-led ${energia ? 'led-ok' : ligado ? 'led-falha' : 'led-apagado'}`} cx={x + 70} cy={116} r={4} />
            <text className="hw-legenda" x={x + 70} y={133}>
              fonte {i + 1}
            </text>
            {energia ? (
              <g className="sf-cabo-energia">
                <rect x={x + 10} y={100} width={34} height={30} rx={4} className="sf-plugue" />
                <path d={`M${x + 27} 130 C${x + 27} 160 ${x + 30} 176 ${x + 30} 196`} className="sf-fio" />
              </g>
            ) : (
              <g className="sf-cabo-energia solto">
                <path d={`M${x + 64} 196 C${x + 64} 182 ${x + 50} 176 ${x + 34} 172`} className="sf-fio" />
                <rect x={x + 12} y={160} width={30} height={22} rx={4} className="sf-plugue" transform={`rotate(-14 ${x + 27} 171)`} />
              </g>
            )}
            <rect className="hw-alvo" x={x - 2} y={20} width={120} height={174} rx={6} />
          </g>
        );
      })}
    </svg>
  );
}

function CartaoDisco({ d, titulo, ativo, onClick, extra }: { d: DiscoFisico; titulo: string; ativo: boolean; onClick: () => void; extra?: React.ReactNode }) {
  return (
    <div className="sf-cartao-caixa">
      <button type="button" className={`sf-cartao${ativo ? ' ativo' : ''}${d.estado === 'falha' ? ' falha' : ''}`} onClick={onClick} aria-pressed={ativo}>
        <span className="sf-cartao-titulo">{titulo}</span>
        <strong>
          {tamanho(d.tamanhoGB)} · {d.modelo}
        </strong>
        <span className="sf-mono">S/N {d.serie}</span>
        <span className={`sf-estado ${d.estado}`}>{d.estado === 'falha' ? 'com defeito' : d.volume ? `dados do ${d.volume}` : 'novo, sem dados'}</span>
      </button>
      {extra}
    </div>
  );
}

export function ServidorFisico({ rede, d, agir }: PropsTela) {
  const c = d.chassi!;
  const [origem, setOrigem] = useState<'auto' | 'mao' | 'caixa'>('auto');
  const [pergunta, setPergunta] = useState<Pergunta | null>(null);
  // sem escolha: volta o disco bom que saiu; se o da mão é o com defeito, entra o novo da caixa
  const fonteEscolhida: 'mao' | 'caixa' | null =
    origem === 'mao' && c.naMao
      ? 'mao'
      : origem === 'caixa' && c.caixa.length
        ? 'caixa'
        : c.naMao && c.naMao.estado !== 'falha'
          ? 'mao'
          : c.caixa.length
            ? 'caixa'
            : c.naMao
              ? 'mao'
              : null;

  const escolherBaia = (baia: number) => {
    const disco = c.baias[baia];
    if (!disco) {
      if (fonteEscolhida) agir(colocarDisco(rede, d.id, baia, fonteEscolhida));
      setOrigem('auto');
      return;
    }
    if (c.naMao) {
      setPergunta(null);
      agir(tirarDisco(rede, d.id, baia));
      return;
    }
    const v = volumeDaBaia(c, baia);
    if (disco.estado === 'online' || disco.estado === 'rebuild') {
      const e = v ? estadoVolume(c, v) : 'online';
      const texto =
        e === 'degradado'
          ? `O disco da gaveta ${baia} está funcionando (LED verde) e o ${v!.id} já está sem redundância. Tirar este disco agora derruba o volume ${v!.letra}: no Windows. Tem certeza?`
          : `O disco da gaveta ${baia} está funcionando (LED verde). Tirar ele deixa o ${v?.id ?? 'volume'} degradado e a controladora vai reconstruir quando ele voltar. Tem certeza?`;
      setPergunta({ tipo: 'tirar', baia, texto });
      return;
    }
    setPergunta(null);
    agir(tirarDisco(rede, d.id, baia));
  };

  const mexerFonte = (fonte: number) => {
    const f = c.fontes[fonte];
    const outra = c.fontes.some((x, i) => i !== fonte && x.cabo);
    if (f.cabo && !outra) {
      setPergunta({ tipo: 'fonte', fonte, texto: `A fonte ${fonte + 1} é a única com energia. Desligar o cabo dela desliga o servidor na hora, sem desligar o Windows. Tem certeza?` });
      return;
    }
    setPergunta(null);
    agir(caboFonte(rede, d.id, fonte));
  };

  const confirmar = () => {
    if (!pergunta) return;
    agir(pergunta.tipo === 'tirar' ? tirarDisco(rede, d.id, pergunta.baia) : caboFonte(rede, d.id, pergunta.fonte));
    setPergunta(null);
  };

  return (
    <div className="sf">
      <div className="sf-vista">
        <span className="hw-vista-nome">Frente · gavetas de disco</span>
        <Frente c={c} ligado={d.ligado} escolher={escolherBaia} />
      </div>

      {pergunta && (
        <div className="sf-pergunta" role="alertdialog" aria-label="Confirmação">
          <p>⚠ {pergunta.texto}</p>
          <div className="sf-pergunta-botoes">
            <button type="button" className="botao" onClick={() => setPergunta(null)}>
              Cancelar
            </button>
            <button type="button" className="botao perigo" onClick={confirmar}>
              {pergunta.tipo === 'tirar' ? 'Puxar mesmo assim' : 'Desligar o cabo'}
            </button>
          </div>
        </div>
      )}

      <div className="sf-bancada">
        <span className="sf-bancada-titulo">Na bancada</span>
        {c.naMao ? (
          <CartaoDisco
            d={c.naMao}
            titulo="Na sua mão (saiu da gaveta)"
            ativo={fonteEscolhida === 'mao'}
            onClick={() => setOrigem('mao')}
            extra={
              <button type="button" className="botao sf-guardar" onClick={() => agir(guardarDisco(rede, d.id))}>
                {c.naMao.estado === 'falha' ? 'Separar para devolver na garantia' : 'Deixar na bancada'}
              </button>
            }
          />
        ) : (
          <span className="sf-vazio">Mão livre: clique numa gaveta para puxar o disco.</span>
        )}
        {c.caixa.length > 0 ? (
          <CartaoDisco d={c.caixa[0]} titulo={`Caixa da garantia (${c.caixa.length} disco${c.caixa.length > 1 ? 's' : ''} novo${c.caixa.length > 1 ? 's' : ''})`} ativo={fonteEscolhida === 'caixa'} onClick={() => setOrigem('caixa')} />
        ) : (
          <span className="sf-vazio">Caixa da garantia vazia.</span>
        )}
        {(c.devolucao?.length ?? 0) > 0 && (
          <span className="sf-vazio">
            Para devolver: {c.devolucao!.map((x) => `S/N ${x.serie}`).join(', ')}
          </span>
        )}
        {fonteEscolhida && c.baias.some((x) => !x) && (
          <span className="sf-dica">Clique numa gaveta vazia para colocar o disco {fonteEscolhida === 'mao' ? 'da sua mão' : 'novo'}.</span>
        )}
      </div>

      <div className="sf-vista">
        <span className="hw-vista-nome">Traseira · fontes e rede</span>
        <Traseira c={c} ligado={d.ligado} mexer={mexerFonte} />
      </div>

      <ul className="sf-volumes">
        {c.volumes.map((v) => {
          const e = estadoVolume(c, v);
          const rb = emRebuild(c, v);
          return (
            <li key={v.id} className={e}>
              <strong>
                {v.id} · {v.nivel} · {v.letra}:
              </strong>{' '}
              ({v.nome}, gavetas {v.baias.join(', ')}): {NOME_ESTADO_VOLUME[e]}
              {rb ? ` · rebuild ${rb.disco.progresso ?? 0}% no disco da gaveta ${rb.baia}` : ''}
            </li>
          );
        })}
        <li className={c.fontes.every((f) => f.cabo) ? 'online' : 'degradado'}>
          <strong>Fontes</strong>: {c.fontes.map((f, i) => `fonte ${i + 1} ${f.cabo ? 'com energia' : 'sem energia'}`).join(' · ')}
        </li>
      </ul>

      <div className="hw-legenda-leds" aria-hidden="true">
        <span>
          <i className="pt verde piscando" /> atividade
        </span>
        <span>
          <i className="pt verde" /> disco ok
        </span>
        <span>
          <i className="pt ambar piscando" /> falha
        </span>
        <span>
          <i className="pt verde rapido" /> rebuild
        </span>
        <span>
          <i className="pt azul piscando" /> identificação (Blink)
        </span>
      </div>
    </div>
  );
}
