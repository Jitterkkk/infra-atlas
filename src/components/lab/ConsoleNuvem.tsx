import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  abertoAoMundo,
  acaoVM,
  contaDe,
  criarChave,
  criarVM,
  custoMes,
  entrarNoConsole,
  IMAGENS,
  meuIpPublico,
  PORTA_DO_TIPO,
  regra,
  salvarRegras,
  TAMANHOS,
  vmsDa,
  type ErroLogin,
} from '../../lab/nuvem';
import { disp } from '../../lab/rede';
import type { Dispositivo, GrupoSeguranca, MaquinaVirtual, Rede, RegraSG, Resultado, TipoRegra } from '../../lab/tipos';

/*
 * Console web do provedor de nuvem fictício "Atlas Cloud". Segue o desenho
 * comum dos provedores (lista de VMs, assistente de criação, grupos de
 * segurança, VPC e IAM), com a nossa própria cara.
 */

const real = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;

/* ============ Ícones ============ */

const I = {
  nuvem: 'M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18Z',
  painel: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  vm: 'M4 5h16v10H4zM9 19h6M12 15v4',
  chave: 'M14 7a4 4 0 1 1-3.5 6L4 19.5V16h2.5v-2.5H9L10.5 12A4 4 0 0 1 14 7Zm1.5 3h.01',
  escudo: 'M12 3 5 6v5c0 4.4 3 8.3 7 10 4-1.7 7-5.6 7-10V6z',
  rede: 'M12 4v5M6 15v-3h12v3M4 15h4v5H4zM10 15h4v5h-4zM16 15h4v5h-4zM9 4h6v5H9z',
  pessoa: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
};

function Ic({ d, t = 18 }: { d: string; t?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={t} height={t} aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Marca() {
  return (
    <span className="nv-marca">
      <span className="nv-marca-logo">
        <Ic d={I.nuvem} t={20} />
      </span>
      <span>
        <strong>atlas</strong> cloud
      </span>
    </span>
  );
}

/* ============ Login ============ */

const ERRO_LOGIN: Record<ErroLogin, string> = {
  'sem-senha': 'Digite a senha.',
  usuario: 'Usuário ou senha incorretos. Confira o nome do usuário do IAM e a conta.',
  'precisa-mfa': '',
  mfa: 'Código MFA inválido. Use o código que está aparecendo agora no app autenticador.',
};

/**
 * Onde o login parou (tipo, usuário e etapa, nunca a senha): a pessoa sai do PC para ver o
 * código no celular e, ao voltar, a tela do MFA continua lá, como num navegador de verdade.
 */
const rascunhos = new Map<string, { tipo: 'root' | 'iam'; usuario: string; etapa: 'senha' | 'mfa' }>();

function Login({ rede, nuvemId, agir, entrar }: { rede: Rede; nuvemId: string; agir: (r: Resultado) => void; entrar: (u: string) => void }) {
  const conta = contaDe(rede, nuvemId);
  const antes = rascunhos.get(nuvemId);
  const [tipo, setTipo] = useState<'root' | 'iam'>(antes?.tipo ?? 'iam');
  const [contaDigitada, setConta] = useState(conta.conta);
  const [usuario, setUsuario] = useState(antes?.usuario ?? '');
  const [senha, setSenha] = useState('');
  const [etapa, setEtapaEstado] = useState<'senha' | 'mfa'>(antes?.etapa ?? 'senha');
  const setEtapa = (e: 'senha' | 'mfa') => {
    if (e === 'mfa') rascunhos.set(nuvemId, { tipo, usuario, etapa: e });
    else rascunhos.delete(nuvemId);
    setEtapaEstado(e);
  };
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState('');

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (tipo === 'iam' && contaDigitada.trim().toLowerCase() !== conta.conta) return setErro(`A conta "${contaDigitada}" não existe. Use o apelido da conta do cliente: ${conta.conta}.`);
    const res = entrarNoConsole(rede, nuvemId, { tipo, usuario, temSenha: etapa === 'mfa' || !!senha, codigo: etapa === 'mfa' ? codigo : undefined, agora: Date.now() });
    if (res.erro === 'precisa-mfa') {
      setEtapa('mfa');
      setErro('');
      return;
    }
    agir(res);
    if (!res.ok) return setErro(ERRO_LOGIN[res.erro!]);
    setSenha('');
    rascunhos.delete(nuvemId);
    entrar(tipo === 'root' ? 'root' : usuario.trim().toLowerCase());
  };

  return (
    <div className="nv-login">
      <form className="nv-login-cartao" onSubmit={enviar}>
        <Marca />
        {etapa === 'senha' ? (
          <>
            <h3>Entrar no console</h3>
            <div className="nv-radio-linha" role="radiogroup" aria-label="Tipo de usuário">
              <label className={tipo === 'root' ? 'ativo' : ''}>
                <input type="radio" checked={tipo === 'root'} onChange={() => setTipo('root')} />
                <span>
                  <strong>Usuário raiz (root)</strong>
                  <small>Dono da conta. Para faturamento e emergências.</small>
                </span>
              </label>
              <label className={tipo === 'iam' ? 'ativo' : ''}>
                <input type="radio" checked={tipo === 'iam'} onChange={() => setTipo('iam')} />
                <span>
                  <strong>Usuário do IAM</strong>
                  <small>Cada pessoa com o seu login e só as permissões que precisa.</small>
                </span>
              </label>
            </div>
            {tipo === 'root' ? (
              <label className="nv-campo">
                E-mail da conta root
                <input value="ti@cliente.example" readOnly />
              </label>
            ) : (
              <>
                <label className="nv-campo">
                  ID ou apelido da conta
                  <input value={contaDigitada} onChange={(e) => setConta(e.target.value)} spellCheck={false} autoCapitalize="off" />
                </label>
                <label className="nv-campo">
                  Nome do usuário do IAM
                  <input value={usuario} onChange={(e) => setUsuario(e.target.value)} spellCheck={false} autoCapitalize="off" autoComplete="off" />
                </label>
              </>
            )}
            <label className="nv-campo">
              Senha
              <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="off" placeholder="qualquer senha serve no laboratório" />
            </label>
          </>
        ) : (
          <>
            <h3>Autenticação multifator (MFA)</h3>
            <p className="nv-mfa-ajuda">
              <span className="nv-mfa-cel" aria-hidden="true">
                <span>
                  <b />
                  <b />
                  <b />
                </span>
              </span>
              <span>
                Abra o <strong>app autenticador</strong> no seu celular e digite o código de 6 dígitos da conta <strong>{conta.conta}</strong>. Ele muda a cada 30 segundos.
              </span>
            </p>
            <label className="nv-campo">
              Código MFA
              <input className="nv-codigo" value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/[^\d ]/g, '').slice(0, 7))} inputMode="numeric" autoComplete="one-time-code" placeholder="000 000" autoFocus />
            </label>
          </>
        )}
        {erro && <p className="nv-erro">{erro}</p>}
        <button type="submit" className="nv-botao primario largo">
          {etapa === 'mfa' ? 'Enviar código' : 'Entrar'}
        </button>
        {etapa === 'mfa' && (
          <button type="button" className="nv-link" onClick={() => { setEtapa('senha'); setCodigo(''); setErro(''); }}>
            Voltar
          </button>
        )}
      </form>
    </div>
  );
}

/* ============ Console ============ */

type Secao = 'painel' | 'vms' | 'chaves' | 'grupos' | 'vpc' | 'iam';

const SECOES: [Secao, string, string][] = [
  ['painel', 'Painel', I.painel],
  ['vms', 'Máquinas virtuais', I.vm],
  ['chaves', 'Pares de chaves', I.chave],
  ['grupos', 'Grupos de segurança', I.escudo],
  ['vpc', 'Rede (VPC)', I.rede],
  ['iam', 'IAM: usuários', I.pessoa],
];

export interface PropsConsole {
  rede: Rede;
  nuvemId: string;
  origem: string;
  agir: (r: Resultado) => void;
  sessao: string | null;
  setSessao: (u: string | null) => void;
}

/** Em que tela do console a pessoa estava (para não voltar ao Painel ao trocar para o PowerShell e voltar). */
const telas = new Map<string, { secao: Secao; selVm: string | null }>();

export function ConsoleNuvem(props: PropsConsole) {
  const { rede, nuvemId, sessao, setSessao } = props;
  const antes = telas.get(nuvemId);
  const [secao, setSecaoEstado] = useState<Secao>(antes?.secao ?? 'painel');
  const [selVm, setSelVmEstado] = useState<string | null>(antes?.selVm ?? null);
  const setSecao = (s: Secao) => {
    telas.set(nuvemId, { secao: s, selVm });
    setSecaoEstado(s);
  };
  const setSelVm = (v: string | null) => {
    telas.set(nuvemId, { secao, selVm: v });
    setSelVmEstado(v);
  };
  const conta = contaDe(rede, nuvemId);
  if (!sessao)
    return (
      <div className="nv">
        <Login rede={rede} nuvemId={nuvemId} agir={props.agir} entrar={setSessao} />
      </div>
    );
  const ir = (s: Secao, vm?: string) => {
    telas.set(nuvemId, { secao: s, selVm: vm ?? selVm });
    setSecaoEstado(s);
    if (vm) setSelVmEstado(vm);
  };
  return (
    <div className="nv">
      <header className="nv-topo">
        <Marca />
        <span className="nv-busca" aria-hidden="true">
          Pesquisar serviços
        </span>
        <span className="nv-regiao" title="Região onde os recursos ficam">
          {conta.regiao}
        </span>
        <span className="nv-usuario">
          {sessao === 'root' ? 'root' : sessao} @ {conta.conta}
          <button type="button" onClick={() => setSessao(null)}>
            Sair
          </button>
        </span>
      </header>
      {sessao === 'root' && (
        <div className="nv-faixa erro">
          <strong>Você entrou com o usuário raiz.</strong> Ele pode tudo, inclusive fechar a conta. No dia a dia, entre com o seu usuário do IAM, com MFA.
        </div>
      )}
      <div className="nv-corpo">
        <nav className="nv-menu" aria-label="Serviços">
          {SECOES.map(([id, rotulo, icone]) => (
            <button key={id} type="button" className={secao === id ? 'ativo' : ''} onClick={() => setSecao(id)}>
              <Ic d={icone} />
              <span>{rotulo}</span>
            </button>
          ))}
        </nav>
        <main className="nv-conteudo">
          {secao === 'painel' && <Painel {...props} ir={ir} />}
          {secao === 'vms' && <Vms {...props} sel={selVm} setSel={setSelVm} irGrupo={() => setSecao('grupos')} />}
          {secao === 'chaves' && <Chaves {...props} />}
          {secao === 'grupos' && <Grupos {...props} />}
          {secao === 'vpc' && <DiagramaVpc rede={rede} nuvemId={nuvemId} />}
          {secao === 'iam' && <Iam rede={rede} nuvemId={nuvemId} />}
        </main>
      </div>
    </div>
  );
}

/* ============ Painel ============ */

function Painel({ rede, nuvemId, ir }: PropsConsole & { ir: (s: Secao, vm?: string) => void }) {
  const conta = contaDe(rede, nuvemId);
  const vms = vmsDa(rede, nuvemId);
  const rodando = vms.filter((v) => v.vm!.estado === 'executando');
  const custo = rodando.reduce((s, v) => s + custoMes(v.vm!.tamanho, v.vm!.imagem), 0);
  const abertos = conta.grupos.filter(abertoAoMundo);
  const semMfa = conta.usuarios.filter((u) => !u.mfa);
  return (
    <div className="nv-pagina">
      <h2>Painel da conta {conta.conta}</h2>
      <div className="nv-cards">
        <button type="button" className="nv-card" onClick={() => ir('vms')}>
          <span className="nv-card-num">{rodando.length}</span>
          <span>máquina(s) virtual(is) executando</span>
          <small>{vms.length - rodando.length > 0 ? `${vms.length - rodando.length} parada(s)` : 'Clique para ver ou criar'}</small>
        </button>
        <div className="nv-card">
          <span className="nv-card-num">{real(custo)}</span>
          <span>custo estimado por mês</span>
          <small>VM ligada cobra por hora, mesmo sem ninguém usar.</small>
        </div>
        <button type="button" className={`nv-card${abertos.length ? ' alerta' : ''}`} onClick={() => ir('grupos')}>
          <span className="nv-card-num">{abertos.length}</span>
          <span>grupo(s) com SSH/RDP aberto para a internet</span>
          <small>{abertos.length ? 'Robôs testam senhas nessas portas o dia inteiro.' : 'Nenhuma porta de administração exposta.'}</small>
        </button>
        <button type="button" className={`nv-card${!conta.rootMfa || semMfa.length ? ' alerta' : ''}`} onClick={() => ir('iam')}>
          <span className="nv-card-num">{semMfa.length + (conta.rootMfa ? 0 : 1)}</span>
          <span>identidade(s) sem MFA</span>
          <small>{conta.rootMfa ? '' : 'Inclusive a conta root. '}Senha sozinha não basta.</small>
        </button>
      </div>
      <h3>Atalhos</h3>
      <div className="nv-atalhos">
        <button type="button" className="nv-botao primario" onClick={() => ir('vms')}>
          Criar máquina virtual
        </button>
        <button type="button" className="nv-botao" onClick={() => ir('vpc')}>
          Ver a rede (VPC)
        </button>
      </div>
    </div>
  );
}

/* ============ Máquinas virtuais ============ */

const ESTADO: Record<MaquinaVirtual['estado'] | 'iniciando', string> = { executando: 'Executando', parada: 'Parada', iniciando: 'Iniciando' };

/** VMs criadas há pouco aparecem "Iniciando" por alguns segundos (só na tela). */
function useIniciando() {
  const [nascidas, setNascidas] = useState<Record<string, number>>({});
  const [, setTique] = useState(0);
  useEffect(() => {
    if (!Object.keys(nascidas).length) return;
    const t = window.setInterval(() => setTique((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, [nascidas]);
  const iniciando = (id: string) => (nascidas[id] ?? 0) > Date.now() - 4000;
  return { iniciando, marcar: (id: string) => setNascidas((n) => ({ ...n, [id]: Date.now() })) };
}

function Estado({ e }: { e: MaquinaVirtual['estado'] | 'iniciando' }) {
  return (
    <span className={`nv-estado ${e}`}>
      <span /> {ESTADO[e]}
    </span>
  );
}

function Vms(props: PropsConsole & { sel: string | null; setSel: (v: string | null) => void; irGrupo: () => void }) {
  const { rede, nuvemId, agir, sel, setSel } = props;
  const [criando, setCriando] = useState(false);
  const { iniciando, marcar } = useIniciando();
  const vms = vmsDa(rede, nuvemId);
  const atual = vms.find((v) => v.id === sel);
  if (criando)
    return (
      <Assistente
        {...props}
        cancelar={() => setCriando(false)}
        criada={(id) => {
          setCriando(false);
          setSel(id);
          marcar(id);
        }}
      />
    );
  const estado = (v: Dispositivo) => (iniciando(v.id) && v.vm!.estado === 'executando' ? 'iniciando' : v.vm!.estado);
  return (
    <div className="nv-pagina">
      <div className="nv-titulo-linha">
        <h2>Máquinas virtuais ({vms.length})</h2>
        <div className="nv-acoes">
          {atual && (
            <>
              <button type="button" className="nv-botao" disabled={atual.vm!.estado === 'executando'} onClick={() => { agir(acaoVM(rede, atual.id, 'iniciar')); marcar(atual.id); }}>
                Iniciar
              </button>
              <button type="button" className="nv-botao" disabled={atual.vm!.estado !== 'executando'} onClick={() => agir(acaoVM(rede, atual.id, 'parar'))}>
                Parar
              </button>
              <button type="button" className="nv-botao" disabled={atual.vm!.estado !== 'executando'} onClick={() => { agir(acaoVM(rede, atual.id, 'reiniciar')); marcar(atual.id); }}>
                Reiniciar
              </button>
              <button
                type="button"
                className="nv-botao perigo"
                onClick={() => {
                  if (window.confirm(`Encerrar ${atual.nome}? A VM e o disco dela são apagados e isso não tem volta.`)) {
                    agir(acaoVM(rede, atual.id, 'encerrar'));
                    setSel(null);
                  }
                }}
              >
                Encerrar
              </button>
            </>
          )}
          <button type="button" className="nv-botao primario" onClick={() => setCriando(true)}>
            Criar máquina virtual
          </button>
        </div>
      </div>
      {vms.length === 0 ? (
        <div className="nv-vazio">
          <Ic d={I.vm} t={34} />
          <p>Nenhuma máquina virtual nesta região.</p>
          <button type="button" className="nv-botao primario" onClick={() => setCriando(true)}>
            Criar máquina virtual
          </button>
        </div>
      ) : (
        <table className="nv-tabela">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Estado</th>
              <th>Tipo</th>
              <th>IP público</th>
              <th>IP privado</th>
              <th>Sub-rede</th>
            </tr>
          </thead>
          <tbody>
            {vms.map((v) => (
              <tr key={v.id} className={v.id === sel ? 'sel' : ''} onClick={() => setSel(v.id)}>
                <td>
                  <button type="button" className="nv-link">
                    {v.nome}
                  </button>
                </td>
                <td>
                  <Estado e={estado(v)} />
                </td>
                <td>{v.vm!.tamanho}</td>
                <td className="mono">{v.vm!.ipPublico ?? '–'}</td>
                <td className="mono">{v.vm!.ipPrivado}</td>
                <td>{contaDe(rede, nuvemId).vpc.subredes.find((s) => s.id === v.vm!.subrede)?.nome}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {atual && <DetalhesVM rede={rede} vm={atual} origem={props.origem} irGrupo={props.irGrupo} estado={estado(atual)} />}
    </div>
  );
}

type AbaVm = 'detalhes' | 'seguranca' | 'conectar';

export function DetalhesVM({ rede, vm, origem, irGrupo, estado }: { rede: Rede; vm: Dispositivo; origem?: string; irGrupo?: () => void; estado?: MaquinaVirtual['estado'] | 'iniciando' }) {
  const [aba, setAba] = useState<AbaVm>('detalhes');
  const v = vm.vm!;
  const conta = contaDe(rede, v.nuvem);
  const sub = conta.vpc.subredes.find((s) => s.id === v.subrede)!;
  const grupos = conta.grupos.filter((g) => v.grupos.includes(g.id));
  const t = TAMANHOS.find((x) => x.id === v.tamanho) ?? TAMANHOS[0];
  const usuario = IMAGENS[v.imagem].usuario;
  return (
    <section className="nv-detalhe">
      <div className="nv-detalhe-topo">
        <strong>{vm.nome}</strong>
        <Estado e={estado ?? v.estado} />
      </div>
      <div className="nv-abas" role="tablist">
        {(
          [
            ['detalhes', 'Detalhes'],
            ['seguranca', 'Segurança'],
            ['conectar', 'Conectar'],
          ] as [AbaVm, string][]
        ).map(([id, r]) => (
          <button key={id} type="button" role="tab" aria-selected={aba === id} className={aba === id ? 'ativa' : ''} onClick={() => setAba(id)}>
            {r}
          </button>
        ))}
      </div>
      {aba === 'detalhes' && (
        <dl className="nv-dl">
          <dt>Imagem</dt>
          <dd>{IMAGENS[v.imagem].nome}</dd>
          <dt>Tipo</dt>
          <dd>
            {v.tamanho} · {t.vcpu} vCPU · {t.memoria} GiB
          </dd>
          <dt>IP público</dt>
          <dd className="mono">{v.ipPublico ?? 'nenhum'}</dd>
          <dt>IP privado</dt>
          <dd className="mono">{v.ipPrivado}</dd>
          <dt>VPC / sub-rede</dt>
          <dd>
            {conta.vpc.nome} · {sub.nome} ({sub.cidr}) {sub.publica ? <span className="nv-selo ok">pública</span> : <span className="nv-selo">privada</span>}
          </dd>
          <dt>Par de chaves</dt>
          <dd>{v.chave ?? <span className="nv-txt-erro">nenhum (não dá para entrar por SSH)</span>}</dd>
          <dt>Custo estimado</dt>
          <dd>{real(custoMes(v.tamanho, v.imagem))} por mês</dd>
        </dl>
      )}
      {aba === 'seguranca' && (
        <div>
          {grupos.map((g) => (
            <div key={g.id} className="nv-sg-resumo">
              <p>
                <Ic d={I.escudo} t={16} /> <strong>{g.nome}</strong> <span className="mono">{g.id}</span>
              </p>
              <TabelaRegras regras={g.regras} />
            </div>
          ))}
          {irGrupo && (
            <button type="button" className="nv-botao" onClick={irGrupo}>
              Editar nos Grupos de segurança
            </button>
          )}
        </div>
      )}
      {aba === 'conectar' && (
        <div className="nv-conectar">
          {v.imagem === 'windows' ? (
            <p>
              Conecte pela Conexão de Área de Trabalho Remota (RDP, porta 3389) no IP <span className="mono">{v.ipPublico ?? '(sem IP público)'}</span>, com o usuário <strong>Administrator</strong>.
            </p>
          ) : (
            <>
              <p>No PowerShell do seu PC, rode:</p>
              <pre>{`ssh -i .\\Downloads\\${v.chave ?? '<sua-chave>'}.pem ${usuario}@${v.ipPublico ?? '<ip-publico>'}`}</pre>
              <ul>
                <li>
                  O usuário desta imagem é <strong>{usuario}</strong> (não é root nem o seu nome).
                </li>
                <li>A chave é o arquivo .pem que baixou ao criar o par de chaves. Sem ela não entra: estas VMs não aceitam senha.</li>
                <li>O grupo de segurança precisa liberar a porta 22 para o IP público de onde você está{origem ? ` (${meuIpPublico(rede, origem) ?? '?'})` : ''}.</li>
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function TabelaRegras({ regras }: { regras: RegraSG[] }) {
  if (!regras.length) return <p className="nv-txt-erro">Nenhuma regra de entrada: nada entra nesta VM.</p>;
  return (
    <table className="nv-tabela compacta">
      <thead>
        <tr>
          <th>Tipo</th>
          <th>Protocolo</th>
          <th>Porta</th>
          <th>Origem</th>
          <th>Descrição</th>
        </tr>
      </thead>
      <tbody>
        {regras.map((x, i) => (
          <tr key={i} className={x.origem === '0.0.0.0/0' && (x.porta === 22 || x.porta === 3389) ? 'perigo' : ''}>
            <td>{x.tipo}</td>
            <td>{x.protocolo.toUpperCase()}</td>
            <td>{x.protocolo === 'icmp' ? 'Tudo' : x.porta}</td>
            <td className="mono">{x.origem}</td>
            <td>{x.descricao ?? ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---- Assistente de criação ---- */

type OrigemSsh = 'qualquer' | 'meu' | 'personalizado';

function Assistente({ rede, nuvemId, agir, origem, cancelar, criada }: PropsConsole & { cancelar: () => void; criada: (id: string) => void }) {
  const conta = contaDe(rede, nuvemId);
  const meuIp = meuIpPublico(rede, origem);
  const [nome, setNome] = useState('');
  const [imagem, setImagem] = useState<MaquinaVirtual['imagem']>('ubuntu');
  const [tamanho, setTamanho] = useState('a1.micro');
  const [chave, setChave] = useState<string>(conta.chaves[0] ?? '');
  const [novaChave, setNovaChave] = useState<string | null>(null);
  const [subrede, setSubrede] = useState(conta.vpc.subredes[0].id);
  const [ipPublico, setIpPublico] = useState(true);
  const [modoSg, setModoSg] = useState<'novo' | 'existente'>(conta.grupos.length ? 'existente' : 'novo');
  const [sgExistente, setSgExistente] = useState(conta.grupos[0]?.id ?? '');
  const [ssh, setSsh] = useState(true);
  const [origemSsh, setOrigemSsh] = useState<OrigemSsh>('qualquer');
  const [cidrSsh, setCidrSsh] = useState('');
  const [http, setHttp] = useState(false);
  const [https, setHttps] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  const portaAdm = imagem === 'windows' ? 'RDP' : 'SSH';
  const cidr = origemSsh === 'qualquer' ? '0.0.0.0/0' : origemSsh === 'meu' ? `${meuIp ?? '0.0.0.0'}/32` : cidrSsh.trim();
  const regrasNovas: RegraSG[] = [
    ...(ssh ? [regra(portaAdm, cidr)] : []),
    ...(https ? [regra('HTTPS', '0.0.0.0/0')] : []),
    ...(http ? [regra('HTTP', '0.0.0.0/0')] : []),
  ];
  const sub = conta.vpc.subredes.find((s) => s.id === subrede)!;

  const fazerChave = () => {
    const res = criarChave(rede, nuvemId, novaChave ?? '');
    if (res.erro) return setErro(res.erro);
    agir(res);
    setChave(novaChave!.trim());
    setAviso(`Par de chaves criado. O arquivo ${novaChave!.trim()}.pem foi baixado na pasta Downloads do seu PC. Guarde bem: a nuvem não guarda cópia.`);
    setNovaChave(null);
    setErro('');
  };

  const criar = () => {
    if (ssh && origemSsh === 'personalizado' && !/^\d+\.\d+\.\d+\.\d+\/\d+$/.test(cidr)) return setErro('Origem do SSH: digite um bloco CIDR, por exemplo 203.0.113.2/32.');
    const res = criarVM(rede, nuvemId, {
      nome,
      imagem,
      tamanho,
      subrede,
      ipPublico,
      chave: chave || undefined,
      grupo: modoSg === 'existente' ? { existente: sgExistente } : { novo: { nome: `sg-${nome.trim().toLowerCase() || 'vm'}`, regras: regrasNovas } },
    });
    if (res.erro) return setErro(res.erro);
    agir(res);
    criada(res.vmId!);
  };

  return (
    <div className="nv-pagina nv-assistente">
      <div className="nv-titulo-linha">
        <h2>Criar máquina virtual</h2>
        <button type="button" className="nv-botao" onClick={cancelar}>
          Cancelar
        </button>
      </div>
      <div className="nv-assistente-grade">
        <div className="nv-passos">
          <Bloco titulo="Nome">
            <input className="nv-input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex.: vm-web01" spellCheck={false} autoCapitalize="off" aria-label="Nome da VM" />
          </Bloco>

          <Bloco titulo="Imagem do sistema">
            <div className="nv-imagens">
              {(Object.keys(IMAGENS) as MaquinaVirtual['imagem'][]).map((k) => (
                <button key={k} type="button" className={`nv-imagem${imagem === k ? ' ativa' : ''}`} onClick={() => setImagem(k)}>
                  <span className={`nv-so ${k}`} aria-hidden="true" />
                  <strong>{IMAGENS[k].nome}</strong>
                  <small>{IMAGENS[k].detalhe}</small>
                </button>
              ))}
            </div>
          </Bloco>

          <Bloco titulo="Tipo de máquina">
            <select className="nv-input" value={tamanho} onChange={(e) => setTamanho(e.target.value)} aria-label="Tipo de máquina">
              {TAMANHOS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} · {t.vcpu} vCPU · {t.memoria} GiB · {real(t.hora * (imagem === 'windows' ? 1.6 : 1))}/hora
                </option>
              ))}
            </select>
          </Bloco>

          <Bloco titulo="Par de chaves (login)">
            <p className="nv-ajuda">A chave privada (.pem) fica com você e substitui a senha no SSH.</p>
            <div className="nv-linha">
              <select className="nv-input" value={chave} onChange={(e) => setChave(e.target.value)} aria-label="Par de chaves">
                <option value="">Continuar sem par de chaves (não recomendado)</option>
                {conta.chaves.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button type="button" className="nv-botao" onClick={() => setNovaChave('')}>
                Criar novo par de chaves
              </button>
            </div>
            {novaChave !== null && (
              <div className="nv-subform">
                <label className="nv-campo">
                  Nome do par de chaves
                  <input value={novaChave} onChange={(e) => setNovaChave(e.target.value)} placeholder="ex.: chave-analista" spellCheck={false} autoCapitalize="off" />
                </label>
                <p className="nv-ajuda">Tipo ED25519 · formato .pem (OpenSSH)</p>
                <div className="nv-linha">
                  <button type="button" className="nv-botao primario" onClick={fazerChave}>
                    Criar par de chaves
                  </button>
                  <button type="button" className="nv-botao" onClick={() => setNovaChave(null)}>
                    Cancelar
                  </button>
                </div>
              </div>
            )}
            {aviso && <p className="nv-ok">{aviso}</p>}
          </Bloco>

          <Bloco titulo="Configurações de rede">
            <div className="nv-campos-2">
              <label className="nv-campo">
                VPC
                <select className="nv-input" disabled value={conta.vpc.id}>
                  <option value={conta.vpc.id}>
                    {conta.vpc.nome} ({conta.vpc.cidr})
                  </option>
                </select>
              </label>
              <label className="nv-campo">
                Sub-rede
                <select className="nv-input" value={subrede} onChange={(e) => setSubrede(e.target.value)}>
                  {conta.vpc.subredes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome} · {s.cidr} · {s.publica ? 'rota para a internet' : 'sem rota para a internet'}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="nv-check">
              <input type="checkbox" checked={ipPublico} onChange={(e) => setIpPublico(e.target.checked)} />
              Atribuir IP público automaticamente
            </label>
            {ipPublico && !sub.publica && <p className="nv-alerta">Esta sub-rede não tem rota para o internet gateway: o IP público não vai funcionar.</p>}

            <p className="nv-sub-titulo">Firewall (grupo de segurança)</p>
            <div className="nv-segmentado">
              <button type="button" className={modoSg === 'novo' ? 'ativo' : ''} onClick={() => setModoSg('novo')}>
                Criar grupo de segurança
              </button>
              <button type="button" className={modoSg === 'existente' ? 'ativo' : ''} disabled={!conta.grupos.length} onClick={() => setModoSg('existente')}>
                Selecionar grupo existente
              </button>
            </div>
            {modoSg === 'existente' ? (
              <select className="nv-input" value={sgExistente} onChange={(e) => setSgExistente(e.target.value)} aria-label="Grupo de segurança">
                {conta.grupos.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nome} ({g.id})
                  </option>
                ))}
              </select>
            ) : (
              <div className="nv-sg-novo">
                <label className="nv-check">
                  <input type="checkbox" checked={ssh} onChange={(e) => setSsh(e.target.checked)} />
                  Permitir tráfego {portaAdm} de
                  <select className="nv-input pequeno" value={origemSsh} onChange={(e) => setOrigemSsh(e.target.value as OrigemSsh)} disabled={!ssh} aria-label={`Origem do ${portaAdm}`}>
                    <option value="qualquer">Qualquer lugar (0.0.0.0/0)</option>
                    <option value="meu">Meu IP ({meuIp ?? '?'}/32)</option>
                    <option value="personalizado">Personalizado</option>
                  </select>
                </label>
                {ssh && origemSsh === 'personalizado' && (
                  <input className="nv-input pequeno recuo" value={cidrSsh} onChange={(e) => setCidrSsh(e.target.value)} placeholder="ex.: 203.0.113.2/32" aria-label="CIDR de origem" />
                )}
                <label className="nv-check">
                  <input type="checkbox" checked={https} onChange={(e) => setHttps(e.target.checked)} />
                  Permitir tráfego HTTPS da internet
                </label>
                <label className="nv-check">
                  <input type="checkbox" checked={http} onChange={(e) => setHttp(e.target.checked)} />
                  Permitir tráfego HTTP da internet
                </label>
                {ssh && origemSsh === 'qualquer' && (
                  <p className="nv-alerta">
                    Regras com origem 0.0.0.0/0 deixam <strong>qualquer IP do mundo</strong> tentar entrar na VM. Libere a porta de administração só para IPs conhecidos.
                  </p>
                )}
              </div>
            )}
          </Bloco>

          <Bloco titulo="Armazenamento">
            <p>1 × 8 GiB · SSD de uso geral</p>
          </Bloco>
        </div>

        <aside className="nv-resumo">
          <h3>Resumo</h3>
          <dl className="nv-dl">
            <dt>Imagem</dt>
            <dd>{IMAGENS[imagem].nome}</dd>
            <dt>Tipo</dt>
            <dd>{tamanho}</dd>
            <dt>Rede</dt>
            <dd>
              {sub.nome} · {ipPublico ? 'com IP público' : 'sem IP público'}
            </dd>
            <dt>Firewall</dt>
            <dd>{modoSg === 'existente' ? conta.grupos.find((g) => g.id === sgExistente)?.nome : `novo grupo · ${regrasNovas.length} regra(s)`}</dd>
            <dt>Chave</dt>
            <dd>{chave || 'nenhuma'}</dd>
          </dl>
          <p className="nv-resumo-custo">
            {real(custoMes(tamanho, imagem))} <small>por mês (ligada 24 h)</small>
          </p>
          {erro && <p className="nv-erro">{erro}</p>}
          <button type="button" className="nv-botao primario largo" onClick={criar}>
            Criar máquina virtual
          </button>
        </aside>
      </div>
    </div>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="nv-bloco">
      <h3>{titulo}</h3>
      {children}
    </section>
  );
}

/* ============ Pares de chaves ============ */

function Chaves({ rede, nuvemId, agir }: PropsConsole) {
  const conta = contaDe(rede, nuvemId);
  const [nome, setNome] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const criar = (e: FormEvent) => {
    e.preventDefault();
    const res = criarChave(rede, nuvemId, nome);
    if (res.erro) return setMsg({ ok: false, texto: res.erro });
    agir(res);
    setMsg({ ok: true, texto: `${nome.trim()}.pem baixado na pasta Downloads do PC.` });
    setNome('');
  };
  return (
    <div className="nv-pagina">
      <h2>Pares de chaves ({conta.chaves.length})</h2>
      <p className="nv-ajuda">A nuvem guarda só a metade pública. A privada (.pem) é baixada uma vez e fica com você: perdeu, não tem como baixar de novo.</p>
      <table className="nv-tabela">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Tipo</th>
            <th>Usada por</th>
          </tr>
        </thead>
        <tbody>
          {conta.chaves.map((c) => (
            <tr key={c}>
              <td>{c}</td>
              <td>ED25519</td>
              <td>
                {vmsDa(rede, nuvemId)
                  .filter((v) => v.vm!.chave === c)
                  .map((v) => v.nome)
                  .join(', ') || '–'}
              </td>
            </tr>
          ))}
          {!conta.chaves.length && (
            <tr>
              <td colSpan={3}>Nenhum par de chaves.</td>
            </tr>
          )}
        </tbody>
      </table>
      <form className="nv-linha" onSubmit={criar}>
        <input className="nv-input" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="nome do novo par, ex.: chave-analista" aria-label="Nome do par de chaves" spellCheck={false} autoCapitalize="off" />
        <button type="submit" className="nv-botao primario">
          Criar par de chaves
        </button>
      </form>
      {msg && <p className={msg.ok ? 'nv-ok' : 'nv-erro'}>{msg.texto}</p>}
    </div>
  );
}

/* ============ Grupos de segurança ============ */

const TIPOS: TipoRegra[] = ['SSH', 'HTTP', 'HTTPS', 'RDP', 'ICMP', 'TCP personalizado'];

function Grupos({ rede, nuvemId, agir, origem }: PropsConsole) {
  const conta = contaDe(rede, nuvemId);
  const [sel, setSel] = useState(conta.grupos[0]?.id ?? '');
  const [editando, setEditando] = useState<RegraSG[] | null>(null);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const g = conta.grupos.find((x) => x.id === sel);
  const meuIp = meuIpPublico(rede, origem);
  const usam = (grupo: GrupoSeguranca) => vmsDa(rede, nuvemId).filter((v) => v.vm!.grupos.includes(grupo.id));

  const salvar = () => {
    const res = salvarRegras(rede, nuvemId, sel, editando!);
    if (res.erro) return setErro(res.erro);
    agir(res);
    setEditando(null);
    setErro('');
    setOk('Regras salvas. Valem na hora, sem reiniciar a VM.');
  };
  const mudar = (i: number, x: Partial<RegraSG>) => setEditando(editando!.map((y, j) => (j === i ? { ...y, ...x } : y)));

  return (
    <div className="nv-pagina">
      <h2>Grupos de segurança ({conta.grupos.length})</h2>
      <p className="nv-ajuda">O grupo de segurança é o firewall na frente da VM. O que não estiver liberado aqui não entra, nem o ping.</p>
      <table className="nv-tabela">
        <thead>
          <tr>
            <th>Nome</th>
            <th>ID</th>
            <th>Regras de entrada</th>
            <th>Usado por</th>
          </tr>
        </thead>
        <tbody>
          {conta.grupos.map((x) => (
            <tr key={x.id} className={x.id === sel ? 'sel' : ''} onClick={() => { setSel(x.id); setEditando(null); setOk(''); setErro(''); }}>
              <td>
                <button type="button" className="nv-link">
                  {x.nome}
                </button>
                {abertoAoMundo(x) && <span className="nv-selo perigo">aberto ao mundo</span>}
              </td>
              <td className="mono">{x.id}</td>
              <td>{x.regras.length}</td>
              <td>{usam(x).map((v) => v.nome).join(', ') || '–'}</td>
            </tr>
          ))}
          {!conta.grupos.length && (
            <tr>
              <td colSpan={4}>Nenhum grupo. Ele é criado junto com a VM.</td>
            </tr>
          )}
        </tbody>
      </table>

      {g && (
        <section className="nv-detalhe">
          <div className="nv-detalhe-topo">
            <strong>{g.nome}</strong>
            <span className="mono">{g.id}</span>
          </div>
          <h4>Regras de entrada</h4>
          {editando ? (
            <div className="nv-editor">
              {editando.map((x, i) => (
                <div className="nv-regra" key={i}>
                  <label>
                    Tipo
                    <select className="nv-input" value={x.tipo} onChange={(e) => { const tipo = e.target.value as TipoRegra; mudar(i, { tipo, protocolo: tipo === 'ICMP' ? 'icmp' : 'tcp', porta: PORTA_DO_TIPO[tipo] ?? x.porta }); }}>
                      {TIPOS.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Porta
                    <input className="nv-input" value={x.protocolo === 'icmp' ? 'Tudo' : (x.porta ?? '')} disabled={x.tipo !== 'TCP personalizado'} onChange={(e) => mudar(i, { porta: Number(e.target.value) || undefined })} inputMode="numeric" />
                  </label>
                  <label className="largo">
                    Origem
                    <span className="nv-linha">
                      <select
                        className="nv-input"
                        value={x.origem === '0.0.0.0/0' ? 'qualquer' : meuIp && x.origem === `${meuIp}/32` ? 'meu' : 'personalizado'}
                        onChange={(e) => mudar(i, { origem: e.target.value === 'qualquer' ? '0.0.0.0/0' : e.target.value === 'meu' ? `${meuIp}/32` : '' })}
                        aria-label="Origem"
                      >
                        <option value="personalizado">Personalizado</option>
                        <option value="qualquer">Qualquer lugar (IPv4)</option>
                        <option value="meu">Meu IP</option>
                      </select>
                      <input className="nv-input mono" value={x.origem} onChange={(e) => mudar(i, { origem: e.target.value })} placeholder="CIDR, ex.: 203.0.113.2/32" aria-label="CIDR de origem" />
                    </span>
                  </label>
                  <label className="largo">
                    Descrição
                    <input className="nv-input" value={x.descricao ?? ''} onChange={(e) => mudar(i, { descricao: e.target.value })} placeholder="opcional" />
                  </label>
                  <button type="button" className="nv-botao perigo" aria-label="Excluir regra" onClick={() => setEditando(editando.filter((_, j) => j !== i))}>
                    Excluir
                  </button>
                  {x.origem === '0.0.0.0/0' && (x.porta === 22 || x.porta === 3389) && <p className="nv-alerta">Porta de administração aberta para a internet inteira.</p>}
                </div>
              ))}
              <button type="button" className="nv-botao" onClick={() => setEditando([...editando, regra('HTTP', '0.0.0.0/0')])}>
                Adicionar regra
              </button>
              {erro && <p className="nv-erro">{erro}</p>}
              <div className="nv-linha fim">
                <button type="button" className="nv-botao" onClick={() => { setEditando(null); setErro(''); }}>
                  Cancelar
                </button>
                <button type="button" className="nv-botao primario" onClick={salvar}>
                  Salvar regras
                </button>
              </div>
            </div>
          ) : (
            <>
              <TabelaRegras regras={g.regras} />
              <button type="button" className="nv-botao" onClick={() => { setEditando(g.regras.map((x) => ({ ...x }))); setOk(''); }}>
                Editar regras de entrada
              </button>
              {ok && <p className="nv-ok">{ok}</p>}
            </>
          )}
          <h4>Regras de saída</h4>
          <table className="nv-tabela compacta">
            <tbody>
              <tr>
                <td>Todo o tráfego</td>
                <td>Tudo</td>
                <td className="mono">0.0.0.0/0</td>
                <td>a VM pode sair para a internet (apt, atualizações)</td>
              </tr>
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

/* ============ VPC (também é a tela do equipamento "nuvem" no desenho) ============ */

export function DiagramaVpc({ rede, nuvemId }: { rede: Rede; nuvemId: string }) {
  const conta = contaDe(rede, nuvemId);
  const vms = vmsDa(rede, nuvemId);
  return (
    <div className="nv-pagina">
      <h2>Rede (VPC)</h2>
      <p className="nv-ajuda">A VPC é a sua rede particular dentro da nuvem. As sub-redes dividem essa rede; o que torna uma sub-rede "pública" é ter rota para o internet gateway.</p>
      <div className="vpc">
        <div className="vpc-internet">
          <Ic d={I.nuvem} t={26} /> Internet
        </div>
        <div className="vpc-igw" title="Internet gateway: a porta da VPC para a internet, faz o NAT 1:1 do IP público para o privado">
          internet gateway
        </div>
        <div className="vpc-regiao">
          <span className="vpc-rotulo">Região {conta.regiao}</span>
          <div className="vpc-caixa">
            <span className="vpc-rotulo">
              {conta.vpc.nome} · <span className="mono">{conta.vpc.cidr}</span>
            </span>
            <div className="vpc-subredes">
              {conta.vpc.subredes.map((s) => {
                const aqui = vms.filter((v) => v.vm!.subrede === s.id);
                return (
                  <div key={s.id} className={`vpc-sub ${s.publica ? 'publica' : 'privada'}`}>
                    <span className="vpc-rotulo">
                      {s.nome} · <span className="mono">{s.cidr}</span> <span className={`nv-selo ${s.publica ? 'ok' : ''}`}>{s.publica ? 'pública' : 'privada'}</span>
                    </span>
                    <div className="vpc-vms">
                      {aqui.map((v) => {
                        const gs = conta.grupos.filter((g) => v.vm!.grupos.includes(g.id));
                        return (
                          <div key={v.id} className={`vpc-vm ${v.vm!.estado}`}>
                            <span className="vpc-sg" title={gs.map((g) => g.nome).join(', ')}>
                              <Ic d={I.escudo} t={14} /> {gs.map((g) => g.nome).join(', ')}
                            </span>
                            <strong>{v.nome}</strong>
                            <span className="mono">{v.vm!.ipPrivado}</span>
                            {v.vm!.ipPublico && <span className="mono pub">{v.vm!.ipPublico}</span>}
                            <Estado e={v.vm!.estado} />
                          </div>
                        );
                      })}
                      {!aqui.length && <span className="vpc-vazia">nenhuma VM</span>}
                    </div>
                    <table className="vpc-rotas">
                      <caption>Tabela de rotas</caption>
                      <tbody>
                        <tr>
                          <td className="mono">{conta.vpc.cidr}</td>
                          <td>local</td>
                        </tr>
                        {s.publica ? (
                          <tr>
                            <td className="mono">0.0.0.0/0</td>
                            <td>internet gateway</td>
                          </tr>
                        ) : (
                          <tr className="apagada">
                            <td className="mono">0.0.0.0/0</td>
                            <td>(sem rota: não sai nem entra da internet)</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============ IAM ============ */

function Iam({ rede, nuvemId }: { rede: Rede; nuvemId: string }) {
  const conta = contaDe(rede, nuvemId);
  return (
    <div className="nv-pagina">
      <h2>IAM: identidades e acessos</h2>
      <div className={`nv-faixa ${conta.rootMfa ? 'ok' : 'erro'}`}>
        Conta root: {conta.rootMfa ? 'MFA ativo.' : 'sem MFA. Quem descobrir a senha do e-mail da conta manda em tudo.'}
      </div>
      <table className="nv-tabela">
        <thead>
          <tr>
            <th>Usuário</th>
            <th>Quem é</th>
            <th>Permissões</th>
            <th>MFA</th>
          </tr>
        </thead>
        <tbody>
          {conta.usuarios.map((u) => (
            <tr key={u.login}>
              <td>{u.login}</td>
              <td>{u.nome}</td>
              <td>{u.admin ? 'Administrador da conta' : 'Somente leitura das VMs'}</td>
              <td>{u.mfa ? <span className="nv-selo ok">app autenticador</span> : <span className="nv-selo perigo">sem MFA</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="nv-ajuda">Boa prática: cada pessoa com o seu usuário, MFA para todos, só as permissões necessárias (menor privilégio) e a conta root guardada.</p>
    </div>
  );
}

/* ============ Página da VM aberta no navegador (nginx) ============ */

export function PaginaNginx({ rede, vmId }: { rede: Rede; vmId: string }) {
  const vm = disp(rede, vmId);
  return (
    <div className="nginx">
      <h1>Welcome to nginx!</h1>
      <p>If you see this page, the nginx web server is successfully installed and working.</p>
      <p className="nginx-nota">
        (Página padrão do nginx, servida pela VM <strong>{vm.nome}</strong>: o pedido entrou pelo IP público {vm.vm?.ipPublico}, passou pelo grupo de segurança na porta 80 e chegou no IP privado {vm.vm?.ipPrivado}.)
      </p>
    </div>
  );
}

/* ============ Tela da VM no desenho da rede ============ */

export function TelaVm({ rede, d }: { rede: Rede; d: Dispositivo }) {
  const v = d.vm!;
  return (
    <div className="nv nv-solta">
      <div className="nv-vm-ficha">
        <div className={`nv-vm-caixa ${v.estado}`} aria-hidden="true">
          <span className="nv-vm-luz" />
          <span className="nv-vm-linhas">
            <b />
            <b />
            <b />
          </span>
          <span className={`nv-so ${v.imagem}`} />
        </div>
        <p>
          Esta VM não tem tela nem teclado: ela roda num servidor do provedor, em outra cidade. Você administra pelo <strong>console web</strong> (no navegador do PC) e entra nela pelo <strong>SSH</strong> (no PowerShell do PC).
        </p>
      </div>
      <DetalhesVM rede={rede} vm={d} />
    </div>
  );
}
