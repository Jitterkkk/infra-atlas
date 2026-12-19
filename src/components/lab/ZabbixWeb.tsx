import { useState, type FormEvent, type ReactNode } from 'react';
import { disp } from '../../lab/rede';
import type { Dispositivo, HostZabbix, ProblemaZabbix, Rede, Resultado, Severidade, Zabbix } from '../../lab/tipos';
import { acaoServico } from '../../lab/windows';
import {
  atualizarProblema,
  CAMINHO_CONF,
  coletorDe,
  disponibilidade,
  duracao,
  entrarNoZabbix,
  hora,
  itensDe,
  logAgente,
  NOME_SEVERIDADE,
  pingDoHost,
  podeFecharAMao,
  problemasVisiveis,
  removerHost,
  salvarConfAgente,
  salvarHost,
  SERVICO_AGENTE,
  SEVERIDADES,
  TEMPLATES,
  usaAgente,
  verZabbix,
} from '../../lab/zabbix';

/*
 * O frontend web do Zabbix 7.0 (tema claro), dentro do navegador do
 * laboratório: login, Dashboard, Problems (com Update/Acknowledge), Hosts,
 * Latest data, Maps e o cadastro em Data collection → Hosts. Os nomes dos
 * menus ficam em inglês, como no Zabbix instalado de fábrica.
 */

type Secao = 'dashboard' | 'problemas' | 'hosts' | 'latest' | 'mapa' | 'config';
type Modo = 'recentes' | 'abertos' | 'historico';

interface Tela {
  secao: Secao;
  grupo: string;
  modo: Modo;
  host: string;
  /** Host aberto no formulário (string vazia = novo). */
  editando: string | null;
  aviso: string | null;
}

/** A tela de cada Zabbix fica guardada ao trocar de equipamento e voltar. */
const telas = new Map<string, Tela>();
const TELA_INICIAL: Tela = {
  secao: 'dashboard',
  grupo: '',
  modo: 'recentes',
  host: '',
  editando: null,
  aviso: null,
};

const TITULO: Record<Secao, string> = {
  dashboard: 'Global view',
  problemas: 'Problems',
  hosts: 'Hosts',
  latest: 'Latest data',
  mapa: 'Maps',
  config: 'Hosts',
};

export interface PropsZabbix {
  rede: Rede;
  zbxId: string;
  agir: (r: Resultado) => void;
  sessao: string | null;
  setSessao: (u: string | null) => void;
}

export function ZabbixWeb(props: PropsZabbix) {
  if (!props.sessao) return <LoginZabbix {...props} />;
  return <PainelZabbix {...props} sessao={props.sessao} />;
}

/* ============ Login ============ */

function LoginZabbix({ rede, zbxId, agir, setSessao }: PropsZabbix) {
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState(false);
  const entrar = (e: FormEvent) => {
    e.preventDefault();
    const res = entrarNoZabbix(rede, zbxId, usuario);
    agir(res);
    if (res.ok && senha) setSessao(usuario.trim());
    else setErro(true);
  };
  return (
    <div className="zbx">
      <div className="zbx-app zbx-login">
        <form className="zbx-login-caixa" onSubmit={entrar}>
          <div className="zbx-logo grande">ZABBIX</div>
          <label>
            Username
            <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="analista" />
          </label>
          <label>
            Password
            <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="qualquer senha serve no laboratório" />
          </label>
          <label className="zbx-check">
            <input type="checkbox" defaultChecked /> Remember me for 30 days
          </label>
          {erro && <div className="zbx-erro-login">Incorrect user name or password or account is temporarily blocked.</div>}
          <button type="submit" className="zbx-btn">
            Sign in
          </button>
          <p className="zbx-rodape-login">Help • Support</p>
        </form>
      </div>
    </div>
  );
}

/* ============ Estrutura (menu à esquerda) ============ */

function PainelZabbix({ rede, zbxId, agir, sessao, setSessao }: PropsZabbix & { sessao: string }) {
  const z = disp(rede, zbxId).zabbix!;
  const [tela, setTelaEstado] = useState<Tela>(() => telas.get(zbxId) ?? TELA_INICIAL);
  const [atualizando, setAtualizando] = useState<number | null>(null);
  const setTela = (t: Tela) => {
    telas.set(zbxId, t);
    setTelaEstado(t);
  };
  const ir = (secao: Secao, extra: Partial<Tela> = {}) => {
    const t = { ...tela, aviso: null, editando: null, ...extra, secao };
    setTela(t);
    agir(verZabbix(rede, zbxId, secao, secao === 'latest' ? t.host : t.grupo));
  };
  const Item = ({ s, children }: { s: Secao; children: ReactNode }) => (
    <li>
      <button type="button" className={tela.secao === s ? 'ativo' : ''} onClick={() => ir(s)}>
        {children}
      </button>
    </li>
  );

  let corpo: ReactNode;
  switch (tela.secao) {
    case 'dashboard':
      corpo = <Dashboard rede={rede} z={z} ir={ir} />;
      break;
    case 'problemas':
      corpo = <Problemas z={z} tela={tela} setTela={setTela} ir={ir} agir={agir} rede={rede} zbxId={zbxId} onUpdate={setAtualizando} />;
      break;
    case 'hosts':
      corpo = <HostsMonitor rede={rede} z={z} tela={tela} setTela={setTela} ir={ir} />;
      break;
    case 'latest':
      corpo = <Latest rede={rede} z={z} tela={tela} ir={ir} />;
      break;
    case 'mapa':
      corpo = <MapaZabbix rede={rede} z={z} grupo={tela.grupo || 'Clientes/Loja Centro'} />;
      break;
    case 'config':
      corpo =
        tela.editando !== null ? (
          <FormHost
            key={tela.editando}
            rede={rede}
            z={z}
            zbxId={zbxId}
            agir={agir}
            original={tela.editando || undefined}
            fechar={(aviso) => setTela({ ...tela, editando: null, aviso })}
          />
        ) : (
          <HostsConfig rede={rede} z={z} tela={tela} setTela={setTela} />
        );
      break;
  }
  const problema = atualizando !== null ? z.problemas.find((p) => p.id === atualizando) : undefined;

  return (
    <div className="zbx">
      <div className="zbx-app">
        <aside className="zbx-lado">
          <div className="zbx-logo">ZABBIX</div>
          <div className="zbx-busca" aria-hidden="true">
            Search…
          </div>
          <ul className="zbx-menu">
            <Item s="dashboard">Dashboards</Item>
            <li className="zbx-menu-grupo">Monitoring</li>
            <Item s="problemas">Problems</Item>
            <Item s="hosts">Hosts</Item>
            <Item s="latest">Latest data</Item>
            <Item s="mapa">Maps</Item>
            <li className="zbx-menu-grupo">Data collection</li>
            <Item s="config">
              <span className="zbx-prefixo">Data collection › </span>Hosts
            </Item>
            <li className="zbx-menu-grupo apagado" title="Não usado neste laboratório">
              Alerts · Users · Administration
            </li>
          </ul>
          <div className="zbx-lado-pe">
            <span>{sessao}</span>
            <button type="button" onClick={() => setSessao(null)}>
              Sign out
            </button>
          </div>
        </aside>
        <main className="zbx-main">
          <header className="zbx-cab">
            <h1>{TITULO[tela.secao]}</h1>
            {tela.secao === 'config' && tela.editando === null && (
              <button type="button" className="zbx-btn" onClick={() => setTela({ ...tela, editando: '', aviso: null })}>
                Create host
              </button>
            )}
          </header>
          {tela.aviso && <div className="zbx-msg ok">{tela.aviso}</div>}
          {corpo}
          <footer className="zbx-pe">Zabbix 7.0.6. © 2001–2026, Zabbix SIA</footer>
        </main>
      </div>
      {problema && <ModalUpdate rede={rede} z={z} zbxId={zbxId} problema={problema} agir={agir} usuario={sessao} fechar={() => setAtualizando(null)} />}
    </div>
  );
}

/* ============ Pedacinhos ============ */

const nomeHost = (z: Zabbix, id: string) => z.hosts.find((h) => h.id === id)?.nome ?? id;

/** O ícone ZBX/SNMP do host: verde, vermelho ou cinza (com o erro ao clicar). */
function Disponivel({ rede, z, h }: { rede: Rede; z: Zabbix; h: HostZabbix }) {
  const [aberto, setAberto] = useState(false);
  const d = disponibilidade(rede, z, h);
  const tipo = h.interface.tipo === 'agent' ? 'ZBX' : 'SNMP';
  const classe = d.estado === 'ok' ? 'ok' : d.estado === 'erro' ? 'erro' : '';
  return (
    <span className="zbx-disp-caixa">
      <button
        type="button"
        className={`zbx-disp ${classe}`}
        title={d.erro ?? (d.estado === 'ok' ? 'Available' : 'Unknown')}
        aria-label={`${tipo}: ${d.estado === 'ok' ? 'disponível' : d.estado === 'erro' ? 'indisponível' : 'desconhecido'}`}
        onClick={() => setAberto(!aberto)}
      >
        {tipo}
      </button>
      {aberto && d.erro && <span className="zbx-disp-erro">{d.erro}</span>}
      {aberto && !d.erro && (
        <span className="zbx-disp-erro neutro">
          {d.estado === 'ok' ? `Available · ${h.interface.ip}:${h.interface.porta}` : 'Sem itens desta interface: o Zabbix não pergunta nada por ela.'}
        </span>
      )}
    </span>
  );
}

function SeletorGrupo({ z, valor, onChange }: { z: Zabbix; valor: string; onChange: (g: string) => void }) {
  return (
    <label className="zbx-filtro-campo">
      Host groups
      <select value={valor} onChange={(e) => onChange(e.target.value)}>
        <option value="">(todos)</option>
        {z.grupos.map((g) => (
          <option key={g}>{g}</option>
        ))}
      </select>
    </label>
  );
}

function ContagemProblemas({ z, host }: { z: Zabbix; host: string }) {
  const abertos = z.problemas.filter((p) => p.host === host && p.fim === undefined);
  if (!abertos.length) return <span className="zbx-mudo">—</span>;
  const por = SEVERIDADES.map((s) => ({
    s: s.id,
    n: abertos.filter((p) => p.severidade === s.id).length,
  })).filter((x) => x.n);
  return (
    <span className="zbx-contagens">
      {por.reverse().map((x) => (
        <span key={x.s} className={`zbx-sev ${x.s}`} title={NOME_SEVERIDADE[x.s]}>
          {x.n}
        </span>
      ))}
    </span>
  );
}

/* ============ Dashboard ============ */

function Dashboard({ rede, z, ir }: { rede: Rede; z: Zabbix; ir: (s: Secao, e?: Partial<Tela>) => void }) {
  const abertos = z.problemas.filter((p) => p.fim === undefined && z.hosts.some((h) => h.id === p.host));
  const agentes = z.hosts.filter((h) => h.ativo && usaAgente(h) && h.interface.tipo === 'agent');
  const estados = agentes.map((h) => disponibilidade(rede, z, h).estado);
  const recentes = problemasVisiveis(z, 'abertos', '').slice(0, 6);
  return (
    <div className="zbx-dash">
      <section className="zbx-widget largo">
        <h2>Problems by severity</h2>
        <div className="zbx-sevs">
          {[...SEVERIDADES].reverse().map((s) => {
            const n = abertos.filter((p) => p.severidade === s.id).length;
            return (
              <button key={s.id} type="button" className={`zbx-sev-bloco ${n ? s.id : 'zero'}`} onClick={() => ir('problemas', { modo: 'abertos', grupo: '' })}>
                <strong>{n}</strong>
                <span>{s.nome}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="zbx-widget">
        <h2>Host availability</h2>
        <div className="zbx-dispon">
          <div className="ok">
            <strong>{estados.filter((e) => e === 'ok').length}</strong>Available
          </div>
          <div className="erro">
            <strong>{estados.filter((e) => e === 'erro').length}</strong>Not available
          </div>
          <div>
            <strong>{estados.filter((e) => e === 'desconhecido').length}</strong>
            Unknown
          </div>
          <div>
            <strong>{agentes.length}</strong>Total
          </div>
        </div>
      </section>
      <section className="zbx-widget">
        <h2>Problems</h2>
        <table className="zbx-tabela compacta">
          <thead>
            <tr>
              <th>Time</th>
              <th>Host</th>
              <th>Problem • Severity</th>
              <th>Duration</th>
            </tr>
          </thead>
          <tbody>
            {recentes.map((p) => (
              <tr key={p.id}>
                <td>{hora(p.inicio)}</td>
                <td>{nomeHost(z, p.host)}</td>
                <td className={`zbx-sev-celula ${p.severidade}`}>{p.trigger}</td>
                <td>{duracao(z.agora - p.inicio)}</td>
              </tr>
            ))}
            {!recentes.length && (
              <tr>
                <td colSpan={4} className="zbx-vazio">
                  No data found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}

/* ============ Problems ============ */

interface PropsProblemas {
  rede: Rede;
  z: Zabbix;
  zbxId: string;
  tela: Tela;
  setTela: (t: Tela) => void;
  ir: (s: Secao, e?: Partial<Tela>) => void;
  agir: (r: Resultado) => void;
  onUpdate: (id: number) => void;
}

function Problemas({ rede, z, zbxId, tela, setTela, ir, agir, onUpdate }: PropsProblemas) {
  const lista = problemasVisiveis(z, tela.modo, tela.grupo);
  const filtrar = (t: Partial<Tela>) => {
    const novo = { ...tela, ...t };
    setTela(novo);
    agir(verZabbix(rede, zbxId, 'problemas', novo.grupo));
  };
  return (
    <>
      <div className="zbx-filtro">
        <div className="zbx-filtro-campo">
          Show
          <div className="zbx-segmentado" role="radiogroup" aria-label="Show">
            {(
              [
                ['recentes', 'Recent problems'],
                ['abertos', 'Problems'],
                ['historico', 'History'],
              ] as [Modo, string][]
            ).map(([m, t]) => (
              <button key={m} type="button" role="radio" aria-checked={tela.modo === m} className={tela.modo === m ? 'ativo' : ''} onClick={() => filtrar({ modo: m })}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <SeletorGrupo z={z} valor={tela.grupo} onChange={(g) => filtrar({ grupo: g })} />
      </div>
      <div className="zbx-rolagem">
        <table className="zbx-tabela">
          <thead>
            <tr>
              <th>Time ▼</th>
              <th>Severity</th>
              <th>Recovery time</th>
              <th>Status</th>
              <th>Host</th>
              <th>Problem</th>
              <th>Duration</th>
              <th>Update</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((p) => (
              <LinhaProblema key={p.id} z={z} p={p} onUpdate={() => onUpdate(p.id)} onHost={() => ir('latest', { host: p.host })} />
            ))}
            {!lista.length && (
              <tr>
                <td colSpan={8} className="zbx-vazio">
                  No data found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="zbx-legenda">
        Displaying {lista.length} of {lista.length} found
      </p>
    </>
  );
}

function LinhaProblema({ z, p, onUpdate, onHost }: { z: Zabbix; p: ProblemaZabbix; onUpdate: () => void; onHost: () => void }) {
  const resolvido = p.fim !== undefined;
  return (
    <tr className={resolvido ? 'resolvido' : ''}>
      <td>{hora(p.inicio)}</td>
      <td className={`zbx-sev-celula ${resolvido ? '' : p.severidade}`}>{NOME_SEVERIDADE[p.severidade]}</td>
      <td>{resolvido ? hora(p.fim!) : ''}</td>
      <td className={resolvido ? 'zbx-resolvido' : 'zbx-problema'}>{resolvido ? 'RESOLVED' : 'PROBLEM'}</td>
      <td>
        <button type="button" className="zbx-link" onClick={onHost}>
          {nomeHost(z, p.host)}
        </button>
      </td>
      <td>
        {p.trigger}
        {p.fechadoAMao && (
          <span className="zbx-tag aviso" title="Fechado à mão: a causa continua">
            closed manually
          </span>
        )}
      </td>
      <td>{duracao((p.fim ?? z.agora) - p.inicio)}</td>
      <td className="zbx-update">
        <button type="button" className="zbx-link" onClick={onUpdate}>
          Update
        </button>
        {p.ack && (
          <span className="zbx-ack" title="Acknowledged" aria-label="Reconhecido">
            ✓
          </span>
        )}
        {p.atualizacoes.some((a) => a.texto) && (
          <span className="zbx-msgs" title="Mensagens">
            {p.atualizacoes.filter((a) => a.texto).length}
          </span>
        )}
      </td>
    </tr>
  );
}

function ModalUpdate({
  rede,
  z,
  zbxId,
  problema,
  agir,
  usuario,
  fechar,
}: {
  rede: Rede;
  z: Zabbix;
  zbxId: string;
  problema: ProblemaZabbix;
  agir: (r: Resultado) => void;
  usuario: string;
  fechar: () => void;
}) {
  const [mensagem, setMensagem] = useState('');
  const [ack, setAck] = useState(false);
  const [fecharProblema, setFechar] = useState(false);
  const [mudarSev, setMudarSev] = useState(false);
  const [sev, setSev] = useState<Severidade>(problema.severidade);
  const [erro, setErro] = useState<string | null>(null);
  const podeFechar = podeFecharAMao(problema.trigger) && problema.fim === undefined;
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const res = atualizarProblema(
      rede,
      zbxId,
      problema.id,
      {
        mensagem,
        ack,
        fechar: fecharProblema,
        severidade: mudarSev ? sev : undefined,
      },
      usuario,
    );
    agir(res);
    if (res.erro) setErro(res.erro);
    else fechar();
  };
  return (
    <div className="zbx-fundo" role="dialog" aria-modal="true" aria-label="Update problem">
      <form className="zbx-modal" onSubmit={enviar}>
        <div className="zbx-modal-cab">
          <h2>Update problem</h2>
          <button type="button" aria-label="Fechar" onClick={fechar}>
            ×
          </button>
        </div>
        {erro && <div className="zbx-msg erro">{erro}</div>}
        <div className="zbx-form-linha">
          <span>Problem</span>
          <strong>
            {nomeHost(z, problema.host)}: {problema.trigger}
          </strong>
        </div>
        <label className="zbx-form-linha">
          <span>Message</span>
          <textarea value={mensagem} onChange={(e) => setMensagem(e.target.value)} rows={3} maxLength={2048} placeholder="Verificando – seu nome" />
        </label>
        {problema.atualizacoes.length > 0 && (
          <div className="zbx-form-linha">
            <span>History</span>
            <table className="zbx-tabela compacta">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>User</th>
                  <th>User action</th>
                  <th>Message</th>
                </tr>
              </thead>
              <tbody>
                {[...problema.atualizacoes].reverse().map((a, i) => (
                  <tr key={i}>
                    <td>{hora(a.hora)}</td>
                    <td>{a.usuario}</td>
                    <td>{[a.ack && '✓ ack', a.fechou && 'close'].filter(Boolean).join(' · ') || '✉'}</td>
                    <td>{a.texto}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="zbx-form-linha">
          <span>Scope</span>
          <label className="zbx-check">
            <input type="radio" checked readOnly /> Only selected problem
          </label>
        </div>
        <div className="zbx-form-linha">
          <span>Change severity</span>
          <div>
            <label className="zbx-check">
              <input type="checkbox" checked={mudarSev} onChange={(e) => setMudarSev(e.target.checked)} />
            </label>
            {mudarSev && (
              <div className="zbx-segmentado sev">
                {SEVERIDADES.map((s) => (
                  <button key={s.id} type="button" className={sev === s.id ? `ativo ${s.id}` : ''} onClick={() => setSev(s.id)}>
                    {s.nome}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="zbx-form-linha">
          <span>Acknowledge</span>
          <label className="zbx-check">
            <input type="checkbox" checked={problema.ack || ack} disabled={problema.ack} onChange={(e) => setAck(e.target.checked)} />
            {problema.ack && <small>já reconhecido</small>}
          </label>
        </div>
        <div className="zbx-form-linha">
          <span>Close problem</span>
          <label className="zbx-check" title={podeFechar ? '' : 'O trigger não permite fechar à mão'}>
            <input type="checkbox" checked={fecharProblema} disabled={!podeFechar} onChange={(e) => setFechar(e.target.checked)} />
            {!podeFecharAMao(problema.trigger) && <small>o trigger não permite fechar à mão</small>}
          </label>
        </div>
        <div className="zbx-modal-pe">
          <button type="submit" className="zbx-btn">
            Update
          </button>
          <button type="button" className="zbx-btn sec" onClick={fechar}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============ Monitoring → Hosts ============ */

function HostsMonitor({ rede, z, tela, setTela, ir }: { rede: Rede; z: Zabbix; tela: Tela; setTela: (t: Tela) => void; ir: (s: Secao, e?: Partial<Tela>) => void }) {
  const lista = z.hosts.filter((h) => !tela.grupo || h.grupo === tela.grupo);
  return (
    <>
      <div className="zbx-filtro">
        <SeletorGrupo z={z} valor={tela.grupo} onChange={(g) => setTela({ ...tela, grupo: g })} />
      </div>
      <div className="zbx-rolagem">
        <table className="zbx-tabela">
          <thead>
            <tr>
              <th>Name ▲</th>
              <th>Interface</th>
              <th>Availability</th>
              <th>Status</th>
              <th>Latest data</th>
              <th>Problems</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((h) => (
              <tr key={h.id}>
                <td>{h.nome}</td>
                <td className="zbx-mono">
                  {h.interface.ip}:{h.interface.porta}
                </td>
                <td>
                  <Disponivel rede={rede} z={z} h={h} />
                </td>
                <td className={h.ativo ? 'zbx-resolvido' : 'zbx-problema'}>{h.ativo ? 'Enabled' : 'Disabled'}</td>
                <td>
                  <button type="button" className="zbx-link" onClick={() => ir('latest', { host: h.id })}>
                    Latest data
                  </button>
                </td>
                <td>
                  <ContagemProblemas z={z} host={h.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="zbx-legenda">Clique no ícone ZBX para ver o erro que o Zabbix recebeu.</p>
    </>
  );
}

/* ============ Latest data ============ */

function Latest({ rede, z, tela, ir }: { rede: Rede; z: Zabbix; tela: Tela; ir: (s: Secao, e?: Partial<Tela>) => void }) {
  const hosts = z.hosts.filter((h) => (!tela.grupo || h.grupo === tela.grupo) && (!tela.host || h.id === tela.host));
  return (
    <>
      <div className="zbx-filtro">
        <SeletorGrupo z={z} valor={tela.grupo} onChange={(g) => ir('latest', { grupo: g, host: '' })} />
        <label className="zbx-filtro-campo">
          Hosts
          <select value={tela.host} onChange={(e) => ir('latest', { host: e.target.value })}>
            <option value="">(todos)</option>
            {z.hosts
              .filter((h) => !tela.grupo || h.grupo === tela.grupo)
              .map((h) => (
                <option key={h.id} value={h.id}>
                  {h.nome}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className="zbx-rolagem">
        <table className="zbx-tabela">
          <thead>
            <tr>
              <th>Host</th>
              <th>Name ▲</th>
              <th>Last check</th>
              <th>Last value</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {hosts.flatMap((h) =>
              itensDe(rede, z, h).map((it) => (
                <tr key={`${h.id}-${it.nome}`} className={it.parado ? 'parado' : ''}>
                  <td>{h.nome}</td>
                  <td>
                    {it.nome}
                    {it.parado && (
                      <span className="zbx-info" title="O valor é antigo: o agente parou de responder">
                        i
                      </span>
                    )}
                  </td>
                  <td>{duracao(it.idade)}</td>
                  <td className={/Down|not available/.test(it.valor) ? 'zbx-problema' : ''}>{it.valor}</td>
                  <td>{it.mudanca ?? ''}</td>
                </tr>
              )),
            )}
            {!hosts.length && (
              <tr>
                <td colSpan={5} className="zbx-vazio">
                  No data found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ============ Maps ============ */

const ICONE_MAPA: Record<string, string> = {
  servidor: 'M-11-9h22v6h-22zM-11-1h22v6h-22zM-11 7h22v4h-22z',
  impressora: 'M-8-11h16v7h-16zM-12-4h24v10h-24zM-8 3h16v9h-16z',
  roteador: 'M-12-3h24v9h-24zM-6-3l-4-8M6-3l4-8',
};

/** Mapa do cliente: o server, o proxy e cada host com a cor do pior problema aberto. */
export function MapaZabbix({ rede, z, grupo }: { rede: Rede; z: Zabbix; grupo: string }) {
  const hosts = z.hosts.filter((h) => h.grupo === grupo);
  const proxy = hosts.find((h) => h.proxy)?.proxy;
  const W = 640;
  const passo = W / Math.max(hosts.length, 1);
  const pior = (h: HostZabbix) =>
    z.problemas
      .filter((p) => p.host === h.id && p.fim === undefined)
      .sort((a, b) => SEVERIDADES.findIndex((s) => s.id === b.severidade) - SEVERIDADES.findIndex((s) => s.id === a.severidade))[0];
  return (
    <div className="zbx-mapa">
      <div className="zbx-mapa-titulo">
        Map: <strong>{grupo.replace('Clientes/', '')}</strong>
      </div>
      <svg viewBox={`0 0 ${W} 300`} role="img" aria-label={`Mapa do cliente ${grupo}`}>
        <line x1={W / 2} y1={46} x2={W / 2} y2={112} className="zbx-mapa-link" />
        {hosts.map((h, i) => {
          const x = passo * i + passo / 2;
          const p = pior(h);
          return <line key={h.id} x1={W / 2} y1={140} x2={x} y2={214} className={`zbx-mapa-link ${p ? p.severidade : 'ok'}`} />;
        })}
        <g transform={`translate(${W / 2} 30)`}>
          <ellipse rx={58} ry={20} className="zbx-mapa-nuvem" />
          <text y={5} className="zbx-mapa-nome centro">
            Zabbix server
          </text>
        </g>
        <g transform={`translate(${W / 2} 126)`}>
          <rect x={-58} y={-16} width={116} height={32} rx={4} className="zbx-mapa-proxy" />
          <text y={5} className="zbx-mapa-nome centro claro">
            {proxy ?? 'sem proxy'}
          </text>
        </g>
        {hosts.map((h, i) => {
          const x = passo * i + passo / 2;
          const p = pior(h);
          const d = h.disp ? rede.dispositivos.find((k) => k.id === h.disp) : undefined;
          const icone = d?.tipo === 'impressora' ? 'impressora' : d?.roteador ? 'roteador' : 'servidor';
          return (
            <g key={h.id} transform={`translate(${x} 236)`}>
              <circle r={24} className={`zbx-mapa-host ${p ? p.severidade : 'ok'}`} />
              <path d={ICONE_MAPA[icone]} className="zbx-mapa-icone" />
              <text y={42} className="zbx-mapa-nome centro">
                {h.nome}
              </text>
              <text y={58} className={`zbx-mapa-estado centro ${p ? 'problema' : 'ok'}`}>
                {p ? (p.trigger.length > 26 ? `${p.trigger.slice(0, 25)}…` : p.trigger) : 'OK'}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ============ Data collection → Hosts ============ */

const CONTAGEM: Record<string, [number, number]> = {
  'Windows by Zabbix agent': [57, 21],
  'Linux by Zabbix agent': [64, 23],
  'ICMP Ping': [3, 3],
  'Generic by SNMP': [7, 3],
  'Mikrotik by SNMP': [70, 20],
};

function HostsConfig({ rede, z, tela, setTela }: { rede: Rede; z: Zabbix; tela: Tela; setTela: (t: Tela) => void }) {
  const lista = z.hosts.filter((h) => !tela.grupo || h.grupo === tela.grupo);
  return (
    <>
      <div className="zbx-filtro">
        <SeletorGrupo z={z} valor={tela.grupo} onChange={(g) => setTela({ ...tela, grupo: g })} />
      </div>
      <div className="zbx-rolagem">
        <table className="zbx-tabela">
          <thead>
            <tr>
              <th>Name ▲</th>
              <th>Items</th>
              <th>Triggers</th>
              <th>Interface</th>
              <th>Proxy</th>
              <th>Templates</th>
              <th>Status</th>
              <th>Availability</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((h) => {
              const [itens, gatilhos] = h.templates.reduce(([a, b], t) => [a + (CONTAGEM[t]?.[0] ?? 0), b + (CONTAGEM[t]?.[1] ?? 0)], [0, 0]);
              return (
                <tr key={h.id}>
                  <td>
                    <button type="button" className="zbx-link" onClick={() => setTela({ ...tela, editando: h.id, aviso: null })}>
                      {h.nome}
                    </button>
                  </td>
                  <td>Items {itens}</td>
                  <td>Triggers {gatilhos}</td>
                  <td className="zbx-mono">
                    {h.interface.ip}:{h.interface.porta}
                  </td>
                  <td>{h.proxy ?? ''}</td>
                  <td className="zbx-pequeno">{h.templates.join(', ')}</td>
                  <td className={h.ativo ? 'zbx-resolvido' : 'zbx-problema'}>{h.ativo ? 'Enabled' : 'Disabled'}</td>
                  <td>
                    <Disponivel rede={rede} z={z} h={h} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Fichas({ itens, remover }: { itens: string[]; remover: (x: string) => void }) {
  return (
    <span className="zbx-fichas">
      {itens.map((x) => (
        <span key={x} className="zbx-ficha">
          {x}
          <button type="button" aria-label={`Remover ${x}`} onClick={() => remover(x)}>
            ×
          </button>
        </span>
      ))}
    </span>
  );
}

function FormHost({
  rede,
  z,
  zbxId,
  agir,
  original,
  fechar,
}: {
  rede: Rede;
  z: Zabbix;
  zbxId: string;
  agir: (r: Resultado) => void;
  original?: string;
  fechar: (aviso: string | null) => void;
}) {
  const base = original ? z.hosts.find((h) => h.id === original) : undefined;
  const [nome, setNome] = useState(base?.nome ?? '');
  const [templates, setTemplates] = useState<string[]>(base?.templates ?? []);
  const [grupo, setGrupo] = useState(base?.grupo ?? '');
  const [iface, setIface] = useState<{
    tipo: 'agent' | 'snmp';
    ip: string;
    porta: string;
  } | null>(
    base
      ? {
          tipo: base.interface.tipo,
          ip: base.interface.ip,
          porta: String(base.interface.porta),
        }
      : null,
  );
  const [monitorado, setMonitorado] = useState<'server' | 'proxy'>(base?.proxy ? 'proxy' : 'server');
  const [proxy, setProxy] = useState(base?.proxy ?? '');
  const [ativo, setAtivo] = useState(base?.ativo ?? true);
  const [erros, setErros] = useState<string[] | null>(null);

  const salvar = (e: FormEvent) => {
    e.preventDefault();
    const h: HostZabbix = {
      id: original ?? '',
      nome,
      grupo,
      templates,
      interface: iface ? { tipo: iface.tipo, ip: iface.ip, porta: Number(iface.porta) } : { tipo: 'agent', ip: '', porta: 10050 },
      proxy: monitorado === 'proxy' ? proxy : undefined,
      ativo,
    };
    const res = salvarHost(rede, zbxId, h, original);
    agir(res);
    // sem interface, o Zabbix reclama do item que precisaria dela
    const semInterface = `Cannot find host interface on "${nome.trim()}" for item key "${usaAgente(h) ? 'agent.ping' : 'icmpping'}".`;
    if (res.erros) setErros(iface ? res.erros : [...res.erros.filter((x) => !x.startsWith('Incorrect interface')), semInterface]);
    else fechar(original ? 'Host updated' : 'Host added');
  };
  const apagar = () => {
    if (!original || !window.confirm('Delete selected host?')) return;
    agir(removerHost(rede, zbxId, original));
    fechar('Host deleted');
  };
  const novaInterface = (tipo: 'agent' | 'snmp') => setIface({ tipo, ip: '', porta: tipo === 'agent' ? '10050' : '161' });

  return (
    <form className="zbx-form" onSubmit={salvar}>
      {erros && (
        <div className="zbx-msg erro">
          <strong>{original ? 'Cannot update host' : 'Cannot add host'}</strong>
          <ul>
            {erros.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="zbx-abas" role="tablist">
        {['Host', 'IPMI', 'Tags', 'Macros', 'Inventory', 'Encryption', 'Value mapping'].map((a, i) => (
          <span key={a} role="tab" aria-selected={i === 0} className={i === 0 ? 'ativo' : ''} title={i ? 'Não usado neste laboratório' : undefined}>
            {a}
          </span>
        ))}
      </div>
      <label className="zbx-form-linha">
        <span>
          <b className="zbx-obrig">*</b> Host name
        </span>
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={128} spellCheck={false} />
      </label>
      <div className="zbx-form-linha">
        <span>Templates</span>
        <div>
          <Fichas itens={templates} remover={(x) => setTemplates(templates.filter((t) => t !== x))} />
          <select aria-label="Adicionar template" value="" onChange={(e) => e.target.value && setTemplates([...templates, e.target.value])}>
            <option value="">type here to search…</option>
            {TEMPLATES.filter((t) => !templates.includes(t)).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="zbx-form-linha">
        <span>
          <b className="zbx-obrig">*</b> Host groups
        </span>
        <div>
          <Fichas itens={grupo ? [grupo] : []} remover={() => setGrupo('')} />
          <select aria-label="Escolher grupo" value="" onChange={(e) => e.target.value && setGrupo(e.target.value)}>
            <option value="">type here to search…</option>
            {z.grupos
              .filter((g) => g !== grupo)
              .map((g) => (
                <option key={g}>{g}</option>
              ))}
          </select>
        </div>
      </div>
      <div className="zbx-form-linha">
        <span>Interfaces</span>
        <div>
          {iface ? (
            <table className="zbx-tabela compacta zbx-ifaces">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>IP address</th>
                  <th>Connect to</th>
                  <th>Port</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{iface.tipo === 'agent' ? 'Agent' : 'SNMP'}</td>
                  <td>
                    <input aria-label="IP address" value={iface.ip} onChange={(e) => setIface({ ...iface, ip: e.target.value })} className="zbx-mono" spellCheck={false} />
                  </td>
                  <td>
                    <span className="zbx-segmentado mini">
                      <button type="button" className="ativo">
                        IP
                      </button>
                      <button type="button" disabled>
                        DNS
                      </button>
                    </span>
                  </td>
                  <td>
                    <input aria-label="Port" value={iface.porta} onChange={(e) => setIface({ ...iface, porta: e.target.value })} className="zbx-mono curto" inputMode="numeric" />
                  </td>
                  <td>
                    <button type="button" className="zbx-link" onClick={() => setIface(null)}>
                      Remove
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          ) : (
            <span className="zbx-add">
              Add:
              <button type="button" className="zbx-link" onClick={() => novaInterface('agent')}>
                Agent
              </button>
              <button type="button" className="zbx-link" onClick={() => novaInterface('snmp')}>
                SNMP
              </button>
              <span className="zbx-mudo">No interfaces are defined.</span>
            </span>
          )}
        </div>
      </div>
      <div className="zbx-form-linha">
        <span>Monitored by</span>
        <div>
          <span className="zbx-segmentado">
            <button type="button" className={monitorado === 'server' ? 'ativo' : ''} onClick={() => setMonitorado('server')}>
              Server
            </button>
            <button type="button" className={monitorado === 'proxy' ? 'ativo' : ''} onClick={() => setMonitorado('proxy')}>
              Proxy
            </button>
            <button type="button" disabled title="Não usado neste laboratório">
              Proxy group
            </button>
          </span>
          {monitorado === 'proxy' && (
            <select aria-label="Proxy" value={proxy} onChange={(e) => setProxy(e.target.value)} className="zbx-proxy-sel">
              <option value="">type here to search…</option>
              {z.proxies.map((p) => (
                <option key={p.nome}>{p.nome}</option>
              ))}
            </select>
          )}
        </div>
      </div>
      <label className="zbx-form-linha">
        <span>Enabled</span>
        <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
      </label>
      <div className="zbx-form-botoes">
        <button type="submit" className="zbx-btn">
          {original ? 'Update' : 'Add'}
        </button>
        {original && (
          <button type="button" className="zbx-btn sec" onClick={apagar}>
            Delete
          </button>
        )}
        <button type="button" className="zbx-btn sec" onClick={() => fechar(null)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/* ============ No servidor: o arquivo do agente (Bloco de Notas) ============ */

export function TelaAgente({ rede, d, agir }: { rede: Rede; d: Dispositivo; agir: (r: Resultado) => void }) {
  const a = d.agente!;
  const [conf, setConf] = useState(a.arquivo);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const srv = d.servidor?.servicos.find((s) => s.nome === SERVICO_AGENTE);
  const mudou = conf.server !== a.arquivo.server || conf.serverActive !== a.arquivo.serverActive || conf.hostname !== a.arquivo.hostname;
  const diferenteDoServico = a.arquivo.server !== a.emUso.server || a.arquivo.serverActive !== a.emUso.serverActive || a.arquivo.hostname !== a.emUso.hostname;
  const salvar = (e?: FormEvent) => {
    e?.preventDefault();
    const res = salvarConfAgente(rede, d.id, conf);
    agir(res);
    setMsg(
      res.erro
        ? { ok: false, texto: res.erro }
        : {
            ok: true,
            texto: 'Arquivo salvo. O agente só lê este arquivo quando o serviço inicia: reinicie o serviço Zabbix Agent 2.',
          },
    );
  };
  const campo = (k: keyof typeof conf, rotulo: string) => (
    <div className="np-linha">
      {rotulo}=
      <input aria-label={rotulo} value={conf[k]} onChange={(e) => setConf({ ...conf, [k]: e.target.value })} spellCheck={false} size={Math.max(conf[k].length + 2, 14)} />
    </div>
  );
  const log = logAgente(rede, d).slice(-6);
  return (
    <div className="np">
      <form
        className="np-janela"
        onSubmit={salvar}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
            e.preventDefault();
            salvar();
          }
        }}
      >
        <div className="np-titulo">
          <span>{mudou ? '*' : ''}zabbix_agent2.conf - Bloco de Notas</span>
          <span className="np-botoes-janela" aria-hidden="true">
            ─ ☐ ✕
          </span>
        </div>
        <div className="np-menu" aria-hidden="true">
          <span>Arquivo</span>
          <span>Editar</span>
          <span>Formatar</span>
          <span>Exibir</span>
          <span>Ajuda</span>
        </div>
        <div className="np-texto">
          <div className="np-com"># This is a configuration file for Zabbix agent 2 (Windows)</div>
          <div className="np-com">### Option: Server</div>
          <div className="np-com"># Incoming connections will be accepted only from the hosts listed here.</div>
          {campo('server', 'Server')}
          <div className="np-com">### Option: ServerActive</div>
          <div className="np-com"># Zabbix server/proxy address to get active checks from.</div>
          {campo('serverActive', 'ServerActive')}
          <div className="np-com">### Option: Hostname</div>
          <div className="np-com"># Must match hostnames as configured on the server.</div>
          {campo('hostname', 'Hostname')}
        </div>
        <div className="np-status">
          <span>{CAMINHO_CONF}</span>
          <span>Windows (CRLF) · UTF-8</span>
          <button type="submit" className="np-salvar" disabled={!mudou}>
            Salvar (Ctrl+S)
          </button>
        </div>
      </form>
      {msg && <p className={`np-msg ${msg.ok ? 'ok' : 'erro'}`}>{msg.texto}</p>}
      <div className="np-servico">
        <span className={`lab-bolinha ${srv?.rodando ? 'ok' : 'erro'}`} />
        <span>
          Serviço <strong>{SERVICO_AGENTE}</strong>: {srv?.rodando ? 'em execução' : 'parado'}
          {srv?.rodando && diferenteDoServico && <em> · rodando com a configuração antiga (Server={a.emUso.server})</em>}
        </span>
        <span className="np-servico-botoes">
          {!srv?.rodando && (
            <button type="button" className="botao" onClick={() => agir(acaoServico(rede, d.id, SERVICO_AGENTE, 'iniciar'))}>
              Iniciar
            </button>
          )}
          {srv?.rodando && (
            <button type="button" className="botao" onClick={() => agir(acaoServico(rede, d.id, SERVICO_AGENTE, 'reiniciar'))}>
              Reiniciar
            </button>
          )}
        </span>
      </div>
      <div className="np-log">
        <div className="np-log-titulo">zabbix_agent2.log (últimas linhas)</div>
        {log.map((l, i) => (
          <div key={i} className={/rejected|fail/.test(l) ? 'erro' : /stopped/.test(l) ? 'aviso' : ''}>
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============ O servidor Zabbix no desenho ============ */

export function TelaMonitor({ rede, d }: { rede: Rede; d: Dispositivo }) {
  const z = d.zabbix!;
  const proxies = z.proxies.map((p) => {
    const disp_ = p.disp ? rede.dispositivos.find((x) => x.id === p.disp) : undefined;
    const hosts = z.hosts.filter((h) => h.proxy === p.nome);
    const vivo = !p.disp || (!!disp_ && hosts.every((h) => !h.disp || coletorDe(rede, z, h)));
    return { ...p, hosts: hosts.length, vivo };
  });
  const loja = z.hosts.filter((h) => h.grupo === 'Clientes/Loja Centro');
  return (
    <div className="zbx zbx-srv">
      <p className="zbx-srv-intro">
        Este é o <strong>Zabbix server</strong> da empresa de suporte, na nuvem. O frontend web fica em <code>https://{z.url}</code>: abra no navegador do PC do analista. O server
        não enxerga a rede interna do cliente: quem pergunta aos hosts é o <strong>proxy</strong> que fica lá dentro e manda os dados para cá pela porta 10051.
      </p>
      <div className="zbx">
        <div className="zbx-main sozinho">
          <MapaZabbix rede={rede} z={z} grupo="Clientes/Loja Centro" />
          <table className="zbx-tabela compacta">
            <thead>
              <tr>
                <th>Proxy</th>
                <th>Mode</th>
                <th>Last seen (age)</th>
                <th>Hosts</th>
              </tr>
            </thead>
            <tbody>
              {proxies.map((p) => (
                <tr key={p.nome}>
                  <td>{p.nome}</td>
                  <td>Active</td>
                  <td className={p.vivo ? '' : 'zbx-problema'}>{p.vivo ? '1s' : '—'}</td>
                  <td>{p.hosts}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="zbx-srv-lista">
            {loja.map((h) => {
              const ok = usaAgente(h) ? disponibilidade(rede, z, h).estado === 'ok' : pingDoHost(rede, z, h).ok;
              return (
                <li key={h.id}>
                  <span className={`lab-bolinha ${ok ? 'ok' : 'erro'}`} /> {h.nome} <small>{h.templates.join(', ')}</small>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
