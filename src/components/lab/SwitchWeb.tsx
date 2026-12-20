import { useState, type FormEvent } from 'react';
import { configurarPorta, corVlan, criarVlan, entrarNoSwitch, estadoPorta, listaVlan, macCisco, naPorta, nomePorta, poeDaPorta, salvarSwitch, tabelaMac, verSwitch } from '../../lab/switch';
import type { Dispositivo, PortaSwitch, Rede, Resultado } from '../../lab/tipos';
import { FrenteSwitch, LegendaVlans, vlansDaPorta } from './SwitchFrente';

/*
 * Painel web do switch gerenciável (marca fictícia Atlas, no jeito dos switches
 * de pequena empresa): a frente desenhada no topo, portas, VLANs, tabela MAC e
 * o botão Salvar, que fica piscando enquanto há mudança não salva.
 */

type Aba = 'resumo' | 'portas' | 'vlans' | 'mac';
const abas = new Map<string, { aba: Aba; porta: number | null }>();

export interface PropsSwitchWeb {
  rede: Rede;
  swId: string;
  agir: (r: Resultado) => void;
  sessao: string | null;
  setSessao: (u: string | null) => void;
}

export function SwitchWeb(props: PropsSwitchWeb) {
  const d = props.rede.dispositivos.find((x) => x.id === props.swId);
  if (!d?.gerenciavel) return null;
  if (!props.sessao) return <LoginSwitch {...props} d={d} />;
  return <PainelSwitch {...props} d={d} />;
}

function LoginSwitch({ rede, swId, agir, setSessao, d }: PropsSwitchWeb & { d: Dispositivo }) {
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState(false);
  const g = d.gerenciavel!;
  const entrar = (e: FormEvent) => {
    e.preventDefault();
    const res = entrarNoSwitch(rede, swId, usuario, senha.length > 0);
    agir(res);
    if (res.ok) setSessao(usuario.trim());
    else setErro(true);
  };
  return (
    <div className="swweb swweb-login">
      <form className="swweb-login-caixa" onSubmit={entrar}>
        <div className="swweb-marca grande">
          ATLAS <span>{g.modelo}</span>
        </div>
        <p className="swweb-mudo">Switch gerenciável PoE · {d.nome}</p>
        <label>
          Usuário
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="admin" />
        </label>
        <label>
          Senha
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="qualquer senha serve no laboratório" />
        </label>
        {erro && <div className="swweb-erro">Usuário ou senha incorretos.</div>}
        <button type="submit" className="swweb-btn">
          Entrar
        </button>
      </form>
    </div>
  );
}

function PainelSwitch({ rede, swId, agir, setSessao, sessao, d }: PropsSwitchWeb & { d: Dispositivo }) {
  const g = d.gerenciavel!;
  const salvo = abas.get(swId) ?? { aba: 'resumo' as Aba, porta: null };
  const [aba, setAba] = useState<Aba>(salvo.aba);
  const [porta, setPorta] = useState<number | null>(salvo.porta);
  const ir = (a: Aba, p: number | null = null) => {
    abas.set(swId, { aba: a, porta: p });
    setAba(a);
    setPorta(p);
    if (a !== 'resumo') agir(verSwitch(rede, swId, a));
  };
  return (
    <div className="swweb">
      <header className="swweb-topo">
        <span className="swweb-marca">
          ATLAS <span>{g.modelo}</span>
        </span>
        <span className="swweb-host">
          {d.nome} · {d.ip?.ip}
        </span>
        <button type="button" className={`swweb-salvar${g.naoSalvo ? ' pendente' : ''}`} onClick={() => agir(salvarSwitch(rede, swId))} title="Grava a configuração em uso na memória do switch">
          {g.naoSalvo ? '● Salvar configuração' : '✓ Configuração salva'}
        </button>
        <span className="swweb-usuario">
          {sessao} ·{' '}
          <button type="button" onClick={() => setSessao(null)}>
            Sair
          </button>
        </span>
      </header>
      {g.naoSalvo && <div className="swweb-aviso">Há mudanças que ainda não foram salvas. Se o switch reiniciar (queda de energia), elas se perdem.</div>}
      <div className="swweb-frente">
        <FrenteSwitch rede={rede} d={d} selecionada={porta ?? undefined} onPorta={(n) => ir('portas', n)} />
        <LegendaVlans d={d} />
      </div>
      <nav className="swweb-abas">
        {(
          [
            ['resumo', 'Resumo'],
            ['portas', 'Portas'],
            ['vlans', 'VLANs'],
            ['mac', 'Tabela MAC'],
          ] as const
        ).map(([id, nome]) => (
          <button key={id} type="button" className={aba === id ? 'ativa' : ''} onClick={() => ir(id)}>
            {nome}
          </button>
        ))}
      </nav>
      <main className="swweb-corpo">
        {aba === 'resumo' && <Resumo rede={rede} d={d} />}
        {aba === 'portas' && <Portas rede={rede} d={d} agir={agir} porta={porta} setPorta={(n) => ir('portas', n)} />}
        {aba === 'vlans' && <Vlans rede={rede} d={d} agir={agir} />}
        {aba === 'mac' && <Mac rede={rede} d={d} />}
      </main>
    </div>
  );
}

function Resumo({ rede, d }: { rede: Rede; d: Dispositivo }) {
  const g = d.gerenciavel!;
  const ligadas = g.portas.filter((p) => estadoPorta(rede, d.id, p) === 'connected').length;
  const poe = g.portas.reduce((s, p) => s + poeDaPorta(rede, d.id, p), 0);
  return (
    <dl className="swweb-info">
      <dt>Modelo</dt>
      <dd>
        {g.marca} {g.modelo} · 8 portas Gigabit PoE + 2 SFP
      </dd>
      <dt>Firmware</dt>
      <dd>{g.firmware}</dd>
      <dt>Nome</dt>
      <dd>{d.nome}</dd>
      <dt>IP de gerência</dt>
      <dd>
        {d.ip?.ip}/{d.ip?.prefixo} na VLAN {g.gerencia} · gateway {d.ip?.gateway}
      </dd>
      <dt>MAC</dt>
      <dd>{d.mac.toUpperCase()}</dd>
      <dt>Portas com link</dt>
      <dd>
        {ligadas} de {g.portas.length}
      </dd>
      <dt>PoE em uso</dt>
      <dd>{poe.toFixed(1).replace('.', ',')} W de 65 W</dd>
      <dt>Tempo ligado</dt>
      <dd>41 dias, 3 horas</dd>
    </dl>
  );
}

function Portas({ rede, d, agir, porta, setPorta }: { rede: Rede; d: Dispositivo; agir: (r: Resultado) => void; porta: number | null; setPorta: (n: number | null) => void }) {
  const g = d.gerenciavel!;
  const p = porta !== null ? g.portas.find((x) => x.n === porta) : undefined;
  return (
    <>
      <div className="swweb-rolagem">
        <table className="swweb-tabela">
          <thead>
            <tr>
              <th>Porta</th>
              <th>Descrição</th>
              <th>Link</th>
              <th>Modo</th>
              <th>VLAN</th>
              <th>Permitidas (trunk)</th>
              <th>PoE</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {g.portas.map((x) => {
              const st = estadoPorta(rede, d.id, x);
              const poe = poeDaPorta(rede, d.id, x);
              return (
                <tr key={x.n} className={porta === x.n ? 'sel' : ''}>
                  <td>{nomePorta(x.n)}</td>
                  <td>{x.descricao ?? ''}</td>
                  <td>
                    <span className={`swweb-bola ${st === 'connected' ? 'ok' : st === 'disabled' ? 'off' : ''}`} /> {st === 'connected' ? '1000M' : st === 'disabled' ? 'desligada' : '—'}
                  </td>
                  <td>{x.modo === 'trunk' ? 'Trunk' : 'Access'}</td>
                  <td>
                    <span className="swf-chip" style={{ background: corVlan(x.modo === 'trunk' ? x.nativa : x.acesso) }} /> {x.modo === 'trunk' ? `${x.nativa} (nativa)` : x.acesso}
                  </td>
                  <td>{x.modo === 'trunk' ? listaVlan(x.permitidas) : '—'}</td>
                  <td>{poe ? `${poe.toFixed(1).replace('.', ',')} W` : '—'}</td>
                  <td>
                    <button type="button" className="swweb-btn mini" onClick={() => setPorta(x.n)}>
                      Editar
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {p && <EditarPorta key={`${p.n}-${JSON.stringify(p)}`} rede={rede} d={d} p={p} agir={agir} fechar={() => setPorta(null)} />}
    </>
  );
}

function EditarPorta({ rede, d, p, agir, fechar }: { rede: Rede; d: Dispositivo; p: PortaSwitch; agir: (r: Resultado) => void; fechar: () => void }) {
  const g = d.gerenciavel!;
  const [modo, setModo] = useState<'access' | 'trunk'>(p.modo === 'trunk' ? 'trunk' : 'access');
  const [acesso, setAcesso] = useState(p.acesso);
  const [nativa, setNativa] = useState(p.nativa);
  const [todas, setTodas] = useState(p.permitidas === null);
  const [marcadas, setMarcadas] = useState<number[]>(p.permitidas ?? g.vlans.map((v) => v.id));
  const [descricao, setDescricao] = useState(p.descricao ?? '');
  const [ligada, setLigada] = useState(!p.desligada);
  const quem = naPorta(rede, d.id, p.n);
  const tiradas = p.modo === 'trunk' && !todas ? vlansDaPorta(d, p).filter((v) => !marcadas.includes(v)) : [];
  const aplicar = (e: FormEvent) => {
    e.preventDefault();
    agir(
      configurarPorta(rede, d.id, p.n, {
        modo,
        acesso,
        nativa,
        permitidas: todas ? null : [...marcadas].sort((a, b) => a - b),
        descricao: descricao.trim() || undefined,
        desligada: !ligada,
      }),
    );
  };
  return (
    <form className="swweb-editar" onSubmit={aplicar}>
      <h3>
        Configurar {nomePorta(p.n)} {quem?.cabo.conectado ? <span className="swweb-mudo">· ligado em {quem.outro.nome}</span> : null}
      </h3>
      <label>
        Descrição
        <input value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={32} placeholder="ex.: CAM-ENTRADA" />
      </label>
      <fieldset>
        <legend>Modo</legend>
        <label className="swweb-radio">
          <input type="radio" checked={modo === 'access'} onChange={() => setModo('access')} /> Access (um aparelho, uma VLAN, sem tag)
        </label>
        <label className="swweb-radio">
          <input type="radio" checked={modo === 'trunk'} onChange={() => setModo('trunk')} /> Trunk (várias VLANs com tag 802.1Q: uplink para roteador ou outro switch)
        </label>
      </fieldset>
      {modo === 'access' ? (
        <label>
          VLAN da porta
          <select value={acesso} onChange={(e) => setAcesso(Number(e.target.value))}>
            {g.vlans.map((v) => (
              <option key={v.id} value={v.id}>
                {v.id} · {v.nome}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          <label>
            VLAN nativa (passa sem tag)
            <select value={nativa} onChange={(e) => setNativa(Number(e.target.value))}>
              {g.vlans.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id} · {v.nome}
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>VLANs permitidas no trunk</legend>
            <label className="swweb-radio">
              <input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} /> Todas
            </label>
            {!todas &&
              g.vlans.map((v) => (
                <label key={v.id} className="swweb-radio">
                  <input type="checkbox" checked={marcadas.includes(v.id)} onChange={(e) => setMarcadas((m) => (e.target.checked ? [...m, v.id] : m.filter((x) => x !== v.id)))} />
                  <span className="swf-chip" style={{ background: corVlan(v.id) }} /> {v.id} · {v.nome}
                </label>
              ))}
          </fieldset>
          {tiradas.length > 0 && <p className="swweb-alerta">Atenção: desmarcar a VLAN {tiradas.join(', ')} corta essa VLAN para tudo que depende deste trunk.</p>}
        </>
      )}
      <label className="swweb-radio">
        <input type="checkbox" checked={ligada} onChange={(e) => setLigada(e.target.checked)} /> Porta habilitada
      </label>
      <div className="swweb-botoes">
        <button type="submit" className="swweb-btn">
          Aplicar
        </button>
        <button type="button" className="swweb-btn sec" onClick={fechar}>
          Fechar
        </button>
      </div>
      <p className="swweb-mudo">&ldquo;Aplicar&rdquo; muda na hora (running-config). Para não perder no próximo reinício, clique em Salvar configuração lá em cima.</p>
    </form>
  );
}

function Vlans({ rede, d, agir }: { rede: Rede; d: Dispositivo; agir: (r: Resultado) => void }) {
  const g = d.gerenciavel!;
  const [id, setId] = useState('');
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const criar = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(id);
    if (!Number.isInteger(n) || n < 2 || n > 4094) return setErro('O ID da VLAN vai de 2 a 4094 (a 1 é a padrão e já existe).');
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(nome)) return setErro('Nome sem espaço nem acento, até 32 caracteres (ex.: IMPRESSORAS).');
    setErro('');
    agir(criarVlan(rede, d.id, n, nome.toUpperCase()));
    setId('');
    setNome('');
  };
  const marca = (p: PortaSwitch, v: number) => {
    if (p.modo !== 'trunk') return p.acesso === v ? 'U' : '';
    if (!vlansDaPorta(d, p).includes(v)) return '';
    return p.nativa === v ? 'U' : 'T';
  };
  return (
    <>
      <p className="swweb-mudo">
        Cada linha é uma VLAN; cada coluna, uma porta. <strong>U</strong> = sai sem tag (access, ou a nativa do trunk). <strong>T</strong> = sai com tag 802.1Q (trunk).
      </p>
      <div className="swweb-rolagem">
        <table className="swweb-tabela swweb-matriz">
          <thead>
            <tr>
              <th>VLAN</th>
              <th>Nome</th>
              {g.portas.map((p) => (
                <th key={p.n}>{p.n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {g.vlans.map((v) => (
              <tr key={v.id}>
                <td>
                  <span className="swf-chip" style={{ background: corVlan(v.id) }} /> {v.id}
                </td>
                <td>{v.nome}</td>
                {g.portas.map((p) => {
                  const m = marca(p, v.id);
                  return (
                    <td key={p.n} className={`m-${m || 'nada'}`}>
                      {m || '·'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form className="swweb-nova" onSubmit={criar}>
        <strong>Criar VLAN</strong>
        <label>
          ID
          <input value={id} onChange={(e) => setId(e.target.value)} inputMode="numeric" placeholder="40" />
        </label>
        <label>
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="IMPRESSORAS" />
        </label>
        <button type="submit" className="swweb-btn">
          Criar
        </button>
        {erro && <span className="swweb-erro">{erro}</span>}
      </form>
    </>
  );
}

function Mac({ rede, d }: { rede: Rede; d: Dispositivo }) {
  const [busca, setBusca] = useState('');
  const limpo = busca.replace(/[^0-9a-f]/gi, '').toLowerCase();
  const lista = tabelaMac(rede, d.id).filter((m) => !limpo || m.mac.replace(/[^0-9a-f]/gi, '').toLowerCase().includes(limpo));
  return (
    <>
      <label className="swweb-busca">
        Procurar MAC
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="ex.: o MAC do adesivo da câmera" spellCheck={false} />
      </label>
      <div className="swweb-rolagem">
        <table className="swweb-tabela">
          <thead>
            <tr>
              <th>VLAN</th>
              <th>MAC</th>
              <th>Tipo</th>
              <th>Porta</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((m) => (
              <tr key={`${m.vlan}-${m.mac}-${m.porta}`}>
                <td>
                  <span className="swf-chip" style={{ background: corVlan(m.vlan) }} /> {m.vlan}
                </td>
                <td className="swweb-mono">
                  {m.mac.toUpperCase().replace(/:/g, '-')} <span className="swweb-mudo">({macCisco(m.mac)})</span>
                </td>
                <td>Dinâmico</td>
                <td>{nomePorta(m.porta)}</td>
              </tr>
            ))}
            {!lista.length && (
              <tr>
                <td colSpan={4} className="swweb-mudo">
                  Nenhum MAC encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
