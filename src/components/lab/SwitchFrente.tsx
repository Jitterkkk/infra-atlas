import { useState } from 'react';
import { corVlan, estadoPorta, listaVlan, naPorta, nomePorta, poeDaPorta } from '../../lab/switch';
import type { Dispositivo, PortaSwitch, Rede } from '../../lab/tipos';
import type { PropsTela } from './TelasWindows';

/*
 * A frente do switch gerenciável (marca fictícia Atlas): cada porta com os LEDs
 * de link e PoE, a faixa da cor da VLAN e o cabo pintado da mesma cor. Trunk é
 * a faixa listrada com as cores de todas as VLANs que passam nele.
 */

const X0 = 205;
const PASSO = 62;
const xDaPorta = (p: PortaSwitch) => (p.sfp ? X0 + 8 * PASSO + (p.n - 9) * 50 + 4 : X0 + (p.n - 1) * PASSO);

export function vlansDaPorta(d: Dispositivo, p: PortaSwitch): number[] {
  const g = d.gerenciavel!;
  if (p.modo !== 'trunk') return [p.acesso];
  return g.vlans.map((v) => v.id).filter((v) => p.permitidas === null || p.permitidas.includes(v));
}

export function FrenteSwitch({ rede, d, selecionada, onPorta }: { rede: Rede; d: Dispositivo; selecionada?: number; onPorta?: (n: number) => void }) {
  const g = d.gerenciavel!;
  const poeTotal = g.portas.reduce((s, p) => s + poeDaPorta(rede, d.id, p), 0);
  return (
    <svg className="swf" viewBox="0 0 850 170" role="group" aria-label={`Frente do ${d.nome}`}>
      <rect x="6" y="14" width="838" height="112" rx="6" className="swf-chassi" />
      <rect x="18" y="22" width="814" height="96" rx="4" className="swf-face" />
      {/* marca, LEDs e console */}
      <text x="32" y="52" className="swf-marca">
        ATLAS
      </text>
      <text x="32" y="68" className="swf-modelo">
        {g.modelo}
      </text>
      {[
        ['PWR', true],
        ['SYS', true],
        ['PoE', poeTotal > 0],
      ].map(([nome, aceso], i) => (
        <g key={String(nome)} transform={`translate(${36 + i * 30} 88)`}>
          <circle r="4" className={aceso ? (nome === 'PoE' ? 'swf-led poe' : 'swf-led ok') : 'swf-led'} />
          <text y="16" className="swf-rotulo">
            {nome}
          </text>
        </g>
      ))}
      <g transform="translate(140 52)">
        <rect width="40" height="32" rx="3" className="swf-console" />
        <rect x="9" y="8" width="22" height="16" rx="1" className="swf-buraco" />
        <text x="20" y="48" className="swf-rotulo">
          CONSOLE
        </text>
      </g>
      {g.portas.map((p) => {
        const x = xDaPorta(p);
        const st = estadoPorta(rede, d.id, p);
        const lig = st === 'connected';
        const quem = naPorta(rede, d.id, p.n);
        const vlans = vlansDaPorta(d, p);
        const larg = p.sfp ? 40 : 46;
        const cor = p.modo === 'trunk' ? '#0f766e' : corVlan(p.acesso);
        const titulo = `${nomePorta(p.n)} · ${p.modo === 'trunk' ? `trunk (VLANs ${listaVlan(p.permitidas)})` : `access VLAN ${p.acesso}`}${quem?.cabo.conectado ? ` · ${quem.outro.nome}` : ''}${p.desligada ? ' · desligada (shutdown)' : ''}`;
        return (
          <g
            key={p.n}
            className={`swf-porta${selecionada === p.n ? ' sel' : ''}${onPorta ? ' clicavel' : ''}`}
            transform={`translate(${x} 0)`}
            role={onPorta ? 'button' : undefined}
            tabIndex={onPorta ? 0 : undefined}
            aria-label={titulo}
            onClick={() => onPorta?.(p.n)}
            onKeyDown={(e) => {
              if (onPorta && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onPorta(p.n);
              }
            }}
          >
            <title>{titulo}</title>
            {/* LEDs: link/atividade (verde) e PoE (âmbar) */}
            <circle cx={10} cy={38} r={3.5} className={`swf-led${lig ? ' ok pisca' : ''}`} />
            {!p.sfp && <circle cx={larg - 10} cy={38} r={3.5} className={`swf-led${poeDaPorta(rede, d.id, p) > 0 ? ' poe' : ''}`} />}
            <rect x={0} y={46} width={larg} height={36} rx={3} className={p.sfp ? 'swf-sfp' : 'swf-rj45'} />
            {!p.sfp && <path d={`M8 52h${larg - 16}v18h-8v6h-${larg - 32}v-6h-8z`} className="swf-buraco" />}
            {p.sfp && <rect x={6} y={54} width={larg - 12} height={20} rx={2} className="swf-buraco" />}
            {quem?.cabo.conectado && !p.sfp && (
              <g className="swf-cabo">
                <rect x={10} y={54} width={larg - 20} height={20} rx={2} style={{ fill: cor }} />
                <path d={`M${larg / 2} 76 V 168`} style={{ stroke: cor }} className={`swf-fio${p.modo === 'trunk' ? ' trunk' : ''}`} />
              </g>
            )}
            {/* faixa da VLAN embaixo da porta */}
            <g transform={`translate(0 ${p.sfp ? 86 : 86})`}>
              {vlans.length ? (
                vlans.map((v, i) => <rect key={v} x={(larg / vlans.length) * i} y={0} width={larg / vlans.length} height={6} style={{ fill: corVlan(v) }} />)
              ) : (
                <rect width={larg} height={6} className="swf-sem-vlan" />
              )}
            </g>
            <text x={larg / 2} y={108} className="swf-num">
              {p.sfp ? `${p.n} SFP` : p.n}
            </text>
            {p.desligada && <path d={`M4 50 L${larg - 4} 78 M${larg - 4} 50 L4 78`} className="swf-x" />}
            {selecionada === p.n && <rect x={-4} y={30} width={larg + 8} height={84} rx={5} className="swf-sel" />}
          </g>
        );
      })}
    </svg>
  );
}

export function LegendaVlans({ d }: { d: Dispositivo }) {
  const g = d.gerenciavel!;
  return (
    <ul className="swf-legenda" aria-label="Cores das VLANs">
      {g.vlans.map((v) => (
        <li key={v.id}>
          <span className="swf-chip" style={{ background: corVlan(v.id) }} />
          VLAN {v.id} · {v.nome}
        </li>
      ))}
      <li>
        <span className="swf-chip trunk" />
        trunk (várias VLANs com tag)
      </li>
    </ul>
  );
}

/** Aba "Portas" do switch gerenciável: a frente desenhada e o detalhe da porta clicada. */
export function TelaSwitchGerenciavel({ rede, d }: PropsTela) {
  const g = d.gerenciavel!;
  const [sel, setSel] = useState<number>(() => g.portas.find((p) => p.modo !== 'trunk' && p.acesso === 1 && naPorta(rede, d.id, p.n)?.cabo.conectado)?.n ?? 1);
  const p = g.portas.find((x) => x.n === sel)!;
  const quem = naPorta(rede, d.id, sel);
  const st = estadoPorta(rede, d.id, p);
  const nomeVlan = (v: number) => g.vlans.find((x) => x.id === v)?.nome ?? 'não existe';
  return (
    <div className="swf-tela">
      <div className="swf-moldura">
        <FrenteSwitch rede={rede} d={d} selecionada={sel} onPorta={setSel} />
      </div>
      <LegendaVlans d={d} />
      <div className="swf-detalhe">
        <h3>
          {nomePorta(sel)} <span className="swf-mudo">(GigabitEthernet0/{sel})</span>
        </h3>
        <dl>
          <dt>Ligado em</dt>
          <dd>{quem ? `${quem.outro.nome}${quem.cabo.conectado ? '' : ' (cabo solto)'}` : p.sfp ? 'sem módulo SFP' : 'nada'}</dd>
          <dt>Status</dt>
          <dd className={st === 'connected' ? 'ok' : ''}>{st === 'connected' ? 'link ok' : st === 'disabled' ? 'desligada (shutdown)' : 'sem link'}</dd>
          <dt>Modo</dt>
          <dd>{p.modo === 'trunk' ? 'trunk (802.1Q)' : p.modo === 'access' ? 'access' : 'padrão de fábrica (funciona como access)'}</dd>
          {p.modo === 'trunk' ? (
            <>
              <dt>VLAN nativa</dt>
              <dd>{p.nativa}</dd>
              <dt>VLANs permitidas</dt>
              <dd>
                <code>{listaVlan(p.permitidas)}</code>
              </dd>
            </>
          ) : (
            <>
              <dt>VLAN</dt>
              <dd>
                <span className="swf-chip" style={{ background: corVlan(p.acesso) }} /> {p.acesso} · {nomeVlan(p.acesso)}
                {p.acesso === 1 && ' (padrão: porta que ninguém configurou)'}
              </dd>
            </>
          )}
          {quem?.cabo.conectado && (
            <>
              <dt>MAC aprendido</dt>
              <dd>
                <code>{quem.outro.mac}</code>
              </dd>
            </>
          )}
          {poeDaPorta(rede, d.id, p) > 0 && (
            <>
              <dt>PoE</dt>
              <dd>{poeDaPorta(rede, d.id, p).toFixed(1).replace('.', ',')} W (o aparelho é alimentado pelo cabo)</dd>
            </>
          )}
        </dl>
      </div>
      <p className="win-exemplo">
        A cor embaixo de cada porta é a VLAN dela. Porta access entrega uma VLAN só, sem tag; trunk carrega várias com tag 802.1Q (a faixa listrada). Para mudar, use a aba Console ou o painel web pelo
        navegador do notebook.
      </p>
    </div>
  );
}
