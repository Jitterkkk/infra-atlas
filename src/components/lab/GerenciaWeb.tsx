import { useState, type FormEvent, type ReactNode } from 'react';
import {
  configEstrangeira,
  emRebuild,
  entrarNoBmc,
  esperarHoras,
  estadoVolume,
  NOME_ESTADO_DISCO,
  NOME_ESTADO_VOLUME,
  piscarDisco,
  saudeArmazenamento,
  saudeEnergia,
  saudeGeral,
  servidorDoBmc,
  tamanho,
  verBmc,
  type Saude,
} from '../../lab/hardware';
import type { Chassi, Dispositivo, Rede, Resultado } from '../../lab/tipos';
import { hora } from '../../lab/zabbix';

/*
 * A página web da controladora de gerência (BMC) do servidor físico, de uma
 * marca fictícia ("Atlas RMC"). Mostra o que as de verdade mostram (iDRAC, iLO,
 * XClarity): saúde do hardware, discos e volumes RAID, fontes, log de eventos e
 * o console virtual, com os termos em inglês, como aparecem no dia a dia.
 */

type Secao = 'painel' | 'armazenamento' | 'energia' | 'logs' | 'console';

const MENU: { id: Secao; nome: string }[] = [
  { id: 'painel', nome: 'Dashboard' },
  { id: 'armazenamento', nome: 'Storage' },
  { id: 'energia', nome: 'Power' },
  { id: 'logs', nome: 'Logs' },
  { id: 'console', nome: 'Virtual Console' },
];

const telas = new Map<string, Secao>();

export interface PropsBmc {
  rede: Rede;
  bmcId: string;
  agir: (r: Resultado) => void;
  sessao: string | null;
  setSessao: (u: string | null) => void;
}

export function GerenciaWeb(props: PropsBmc) {
  const srv = servidorDoBmc(props.rede, props.bmcId);
  if (!srv?.chassi) return null;
  if (!props.sessao) return <LoginBmc {...props} srv={srv} />;
  return <PainelBmc {...props} srv={srv} />;
}

const ROTULO: Record<Saude, string> = { ok: 'Healthy', aviso: 'Warning', critico: 'Critical' };

function Icone({ s }: { s: Saude }) {
  return (
    <span className={`rmc-icone ${s}`} aria-label={ROTULO[s]}>
      {s === 'ok' ? '✓' : s === 'aviso' ? '!' : '✕'}
    </span>
  );
}

/* ============ Login ============ */

function LoginBmc({ rede, bmcId, agir, setSessao, srv }: PropsBmc & { srv: Dispositivo }) {
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState(false);
  const c = srv.chassi!;
  const entrar = (e: FormEvent) => {
    e.preventDefault();
    const res = entrarNoBmc(rede, bmcId, usuario, senha.length > 0);
    agir(res);
    if (res.ok) setSessao(usuario.trim().toLowerCase());
    else setErro(true);
  };
  return (
    <div className="rmc rmc-login">
      <form className="rmc-login-caixa" onSubmit={entrar}>
        <div className="rmc-marca grande">
          <span className="rmc-marca-a">ATLAS</span> RMC
        </div>
        <p className="rmc-login-srv">
          {c.marca} {c.modelo} · {srv.nome}
          <br />
          Service Tag {c.serviceTag}
        </p>
        <label>
          Username
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="admin" />
        </label>
        <label>
          Password
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="qualquer senha serve no laboratório" />
        </label>
        {erro && <div className="rmc-erro">Login failed. Check the user name and password.</div>}
        <button type="submit" className="rmc-btn">
          Log In
        </button>
        <p className="rmc-login-nota">A senha de fábrica vem na etiqueta puxável da frente do servidor. Troque no primeiro acesso e guarde no cofre de senhas.</p>
      </form>
    </div>
  );
}

/* ============ Painel ============ */

function PainelBmc({ rede, bmcId, agir, setSessao, sessao, srv }: PropsBmc & { srv: Dispositivo }) {
  const [secao, setSecao] = useState<Secao>(() => telas.get(bmcId) ?? 'painel');
  const c = srv.chassi!;
  const bmc = rede.dispositivos.find((x) => x.id === bmcId)!;
  const ir = (s: Secao) => {
    telas.set(bmcId, s);
    setSecao(s);
    agir(verBmc(rede, bmcId, s));
  };
  const geral = saudeGeral(c);
  return (
    <div className="rmc">
      <header className="rmc-topo">
        <div className="rmc-marca">
          <span className="rmc-marca-a">ATLAS</span> RMC
        </div>
        <div className="rmc-topo-srv">
          <Icone s={geral} /> {c.marca} {c.modelo} · {srv.nome}
        </div>
        <div className="rmc-topo-usuario">
          {sessao} ·{' '}
          <button type="button" onClick={() => setSessao(null)}>
            Log Out
          </button>
        </div>
      </header>
      <div className="rmc-corpo">
        <nav className="rmc-menu">
          {MENU.map((m) => (
            <button key={m.id} type="button" className={secao === m.id ? 'ativo' : undefined} onClick={() => ir(m.id)}>
              {m.nome}
            </button>
          ))}
        </nav>
        <main className="rmc-main">
          {secao === 'painel' && <Dashboard c={c} srv={srv} bmc={bmc} ir={ir} />}
          {secao === 'armazenamento' && <Armazenamento rede={rede} c={c} srv={srv} agir={agir} />}
          {secao === 'energia' && <Energia c={c} srv={srv} />}
          {secao === 'logs' && <Logs c={c} />}
          {secao === 'console' && <Console c={c} srv={srv} />}
        </main>
      </div>
    </div>
  );
}

function Caixa({ titulo, children, extra }: { titulo: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <section className="rmc-caixa">
      <header>
        <h2>{titulo}</h2>
        {extra}
      </header>
      {children}
    </section>
  );
}

function Dashboard({ c, srv, bmc, ir }: { c: Chassi; srv: Dispositivo; bmc: Dispositivo; ir: (s: Secao) => void }) {
  const arm = saudeArmazenamento(c);
  const ene = saudeEnergia(c);
  const saude: { nome: string; s: Saude; ir?: Secao }[] = [
    { nome: 'Storage', s: arm, ir: 'armazenamento' },
    { nome: 'Power Supplies', s: ene, ir: 'energia' },
    { nome: 'Temperatures', s: 'ok' },
    { nome: 'Fans', s: 'ok' },
    { nome: 'Memory', s: 'ok' },
    { nome: 'Processors', s: 'ok' },
  ];
  const ligado = srv.ligado;
  return (
    <>
      <h1 className="rmc-titulo">Dashboard</h1>
      <div className="rmc-grade">
        <Caixa titulo="System Health" extra={<span className={`rmc-selo ${saudeGeral(c)}`}>{ROTULO[saudeGeral(c)]}</span>}>
          <ul className="rmc-saude">
            {saude.map((x) => (
              <li key={x.nome}>
                <Icone s={x.s} />
                {x.ir && x.s !== 'ok' ? (
                  <button type="button" className="rmc-link" onClick={() => ir(x.ir!)}>
                    {x.nome}
                  </button>
                ) : (
                  <span>{x.nome}</span>
                )}
              </li>
            ))}
          </ul>
        </Caixa>
        <Caixa titulo="System Information">
          <dl className="rmc-info">
            <dt>Power State</dt>
            <dd className={ligado ? 'rmc-ok' : 'rmc-ruim'}>{ligado ? 'ON' : 'OFF'}</dd>
            <dt>Model</dt>
            <dd>
              {c.marca} {c.modelo}
            </dd>
            <dt>Host Name</dt>
            <dd>{srv.nome}</dd>
            <dt>Operating System</dt>
            <dd>Windows Server 2022 Standard</dd>
            <dt>Service Tag</dt>
            <dd className="rmc-mono">{c.serviceTag}</dd>
            <dt>RMC IP Address</dt>
            <dd className="rmc-mono">{bmc.ip?.ip}</dd>
            <dt>RMC Firmware</dt>
            <dd>{bmc.bmc?.firmware}</dd>
          </dl>
        </Caixa>
        <Caixa titulo="Recent Logs" extra={<button type="button" className="rmc-link" onClick={() => ir('logs')}>View all</button>}>
          <TabelaLog c={c} max={5} />
        </Caixa>
      </div>
    </>
  );
}

function Armazenamento({ rede, c, srv, agir }: { rede: Rede; c: Chassi; srv: Dispositivo; agir: (r: Resultado) => void }) {
  const estrangeiros = c.baias.some((d) => d?.estado === 'estrangeiro');
  const rebuild = c.volumes.map((v) => emRebuild(c, v)).find(Boolean);
  return (
    <>
      <h1 className="rmc-titulo">Storage</h1>
      <Caixa titulo="Controller" extra={<span className={`rmc-selo ${saudeArmazenamento(c)}`}>{ROTULO[saudeArmazenamento(c)]}</span>}>
        <dl className="rmc-info linha">
          <dt>Name</dt>
          <dd>Integrated RAID Controller 1 ({c.marca} RC340 Mini)</dd>
          <dt>Battery</dt>
          <dd className="rmc-ok">Ready</dd>
          <dt>Auto rebuild</dt>
          <dd>Enabled (replace the disk in the same bay)</dd>
          <dt>Hot spare</dt>
          <dd>None</dd>
        </dl>
      </Caixa>
      {estrangeiros && (
        <div className="rmc-aviso">
          <strong>Foreign configuration found.</strong> A disk with RAID data from a virtual disk was inserted. Import it to bring the virtual disk back, or clear it to use the disk as a new one (erases its RAID data).
          <div className="rmc-aviso-botoes">
            <button type="button" className="rmc-btn" onClick={() => agir(configEstrangeira(rede, srv.id, 'importar'))}>
              Import
            </button>
            <button type="button" className="rmc-btn sec" onClick={() => agir(configEstrangeira(rede, srv.id, 'limpar'))}>
              Clear
            </button>
          </div>
        </div>
      )}
      <Caixa titulo="Virtual Disks">
        <div className="rmc-rolagem">
          <table className="rmc-tabela">
            <thead>
              <tr>
                <th>Status</th>
                <th>Name</th>
                <th>State</th>
                <th>Layout</th>
                <th>Size</th>
                <th>Disks (bays)</th>
                <th>Windows</th>
              </tr>
            </thead>
            <tbody>
              {c.volumes.map((v) => {
                const e = estadoVolume(c, v);
                const rb = emRebuild(c, v);
                return (
                  <tr key={v.id}>
                    <td>
                      <Icone s={e === 'online' ? 'ok' : e === 'degradado' ? 'aviso' : 'critico'} />
                    </td>
                    <td>
                      {v.id} <span className="rmc-mudo">({v.nome})</span>
                    </td>
                    <td className={e === 'online' ? 'rmc-ok' : 'rmc-ruim'}>
                      {NOME_ESTADO_VOLUME[e]}
                      {rb && <span className="rmc-mudo"> · rebuilding {rb.disco.progresso ?? 0}%</span>}
                    </td>
                    <td>{v.nivel}</td>
                    <td>{tamanho(v.tamanhoGB)}</td>
                    <td className="rmc-mono">{v.baias.join(', ')}</td>
                    <td>{e === 'offline' ? <span className="rmc-ruim">{v.letra}: missing</span> : `${v.letra}:`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Caixa>
      <Caixa titulo="Physical Disks">
        <div className="rmc-rolagem">
          <table className="rmc-tabela">
            <thead>
              <tr>
                <th>Status</th>
                <th>Name</th>
                <th>State</th>
                <th>Virtual Disk</th>
                <th>Size</th>
                <th>Model</th>
                <th>Serial</th>
                <th>Identify</th>
              </tr>
            </thead>
            <tbody>
              {c.baias.map((d, baia) => {
                if (!d) return null;
                const s: Saude = d.estado === 'falha' ? 'critico' : d.estado === 'online' || d.estado === 'pronto' ? 'ok' : 'aviso';
                const piscando = c.piscando === baia;
                return (
                  <tr key={baia} className={piscando ? 'rmc-piscando' : undefined}>
                    <td>
                      <Icone s={s} />
                    </td>
                    <td>
                      Disk {baia} in Bay {baia}
                    </td>
                    <td className={d.estado === 'falha' ? 'rmc-ruim' : d.estado === 'online' ? 'rmc-ok' : undefined}>
                      {NOME_ESTADO_DISCO[d.estado]}
                      {d.estado === 'rebuild' && (
                        <span className="rmc-barra" aria-label={`${d.progresso ?? 0}%`}>
                          <i style={{ width: `${d.progresso ?? 0}%` }} />
                        </span>
                      )}
                      {d.estado === 'rebuild' && <span className="rmc-mudo"> {d.progresso ?? 0}%</span>}
                    </td>
                    <td>{d.volume ?? '—'}</td>
                    <td>{tamanho(d.tamanhoGB)}</td>
                    <td className="rmc-pequeno">{d.modelo}</td>
                    <td className="rmc-mono rmc-pequeno">{d.serie}</td>
                    <td>
                      <button type="button" className={`rmc-btn mini${piscando ? ' sec' : ''}`} onClick={() => agir(piscarDisco(rede, srv.id, piscando ? null : baia))}>
                        {piscando ? 'Unblink' : 'Blink'}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {c.baias.every((d) => d) ? null : (
                <tr>
                  <td colSpan={8} className="rmc-mudo">
                    Empty bays: {c.baias.map((d, i) => (d ? null : i)).filter((x) => x !== null).join(', ')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Caixa>
      {rebuild && (
        <div className="lab-tempo">
          <span>
            ⏳ Rebuild de {tamanho(rebuild.disco.tamanhoGB)} em andamento: {rebuild.disco.progresso ?? 0}%. Na vida real leva horas; o servidor fica um pouco mais lento até terminar.
          </span>
          <button type="button" className="botao" onClick={() => agir(esperarHoras(rede, srv.id, 1))}>
            Voltar daqui a 1 hora
          </button>
        </div>
      )}
    </>
  );
}

function Energia({ c, srv }: { c: Chassi; srv: Dispositivo }) {
  const redundante = c.fontes.every((f) => f.cabo);
  const consumo = srv.ligado ? 212 : 0;
  return (
    <>
      <h1 className="rmc-titulo">Power</h1>
      <Caixa titulo="Power Supplies" extra={<span className={`rmc-selo ${saudeEnergia(c)}`}>{redundante ? 'Redundancy: Full' : 'Redundancy: Lost'}</span>}>
        <div className="rmc-rolagem">
          <table className="rmc-tabela">
            <thead>
              <tr>
                <th>Status</th>
                <th>Name</th>
                <th>Input</th>
                <th>Capacity</th>
                <th>Output</th>
              </tr>
            </thead>
            <tbody>
              {c.fontes.map((f, i) => (
                <tr key={i}>
                  <td>
                    <Icone s={f.cabo ? 'ok' : 'aviso'} />
                  </td>
                  <td>PSU {i + 1}</td>
                  <td className={f.cabo ? 'rmc-ok' : 'rmc-ruim'}>{f.cabo ? 'AC OK (220 V)' : 'No AC input'}</td>
                  <td>{f.watts} W</td>
                  <td>{f.cabo && srv.ligado ? `${Math.round(consumo / c.fontes.filter((x) => x.cabo).length)} W` : '0 W'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="rmc-nota">
          Redundancy policy: <strong>Redundant (1+1)</strong>. With one PSU, the server keeps running, but the next power failure on the other side turns it off.
        </p>
      </Caixa>
      <Caixa titulo="Power Consumption">
        <dl className="rmc-info linha">
          <dt>Current</dt>
          <dd>{consumo} W</dd>
          <dt>Peak (last 24 h)</dt>
          <dd>298 W</dd>
        </dl>
      </Caixa>
    </>
  );
}

function TabelaLog({ c, max }: { c: Chassi; max?: number }) {
  const linhas = max ? c.log.slice(0, max) : c.log;
  return (
    <div className="rmc-rolagem">
      <table className="rmc-tabela compacta">
        <thead>
          <tr>
            <th>Severity</th>
            <th>Date and Time</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={`${l.hora}-${i}`}>
              <td>
                <Icone s={l.sev === 'critico' ? 'critico' : l.sev === 'aviso' ? 'aviso' : 'ok'} />
              </td>
              <td className="rmc-mono rmc-pequeno">
                {l.dia} {hora(l.hora)}
              </td>
              <td>{l.msg}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Logs({ c }: { c: Chassi }) {
  return (
    <>
      <h1 className="rmc-titulo">Logs</h1>
      <Caixa titulo="System Event Log">
        <TabelaLog c={c} />
      </Caixa>
    </>
  );
}

function Console({ c, srv }: { c: Chassi; srv: Dispositivo }) {
  const h = hora(c.relogio).slice(0, 5);
  return (
    <>
      <h1 className="rmc-titulo">Virtual Console</h1>
      <div className="rmc-console">
        <div className="rmc-console-barra">
          <span>
            {srv.nome} · Virtual Console (HTML5) · 1024×768
          </span>
          <span>Keyboard · Macros · Power</span>
        </div>
        {srv.ligado ? (
          <div className="rmc-tela-win">
            <div className="rmc-tela-hora">{h}</div>
            <div className="rmc-tela-data">terça-feira, 15 de dezembro</div>
            <div className="rmc-tela-ctrl">Pressione Ctrl+Alt+Delete para desbloquear.</div>
          </div>
        ) : (
          <div className="rmc-tela-win desligado">No Signal</div>
        )}
      </div>
      <p className="rmc-nota">O console virtual mostra a tela do servidor mesmo com o Windows travado ou sem rede: é o "monitor e teclado" a distância.</p>
    </>
  );
}

/** A controladora no desenho da rede: o que ela é e como abrir. */
export function CartaoBmc({ rede, d }: { rede: Rede; d: Dispositivo }) {
  const srv = servidorDoBmc(rede, d.id);
  return (
    <div className="rmc-cartao">
      <p>
        Esta é a <strong>controladora de gerência</strong> (BMC) do <strong>{srv?.nome}</strong>: um computadorzinho dentro do servidor, com a porta <strong>RMC</strong> na traseira e
        IP próprio, <code>{d.ip?.ip}</code>, numa rede só da TI ({d.ip?.ip?.split('.').slice(0, 3).join('.')}.0/24). Ela funciona enquanto o servidor estiver na tomada, mesmo com o
        Windows travado ou desligado.
      </p>
      <p>
        Para usar, abra <code>https://{d.ip?.ip}</code> no navegador do seu notebook.
      </p>
      <p className={d.ligado ? 'rmc-ok' : 'rmc-ruim'}>{d.ligado ? '● Com energia (standby)' : '● Sem energia: as duas fontes estão sem cabo'}</p>
    </div>
  );
}
