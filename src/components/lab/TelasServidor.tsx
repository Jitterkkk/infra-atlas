import { useEffect, useState } from 'react';
import { compartilhar, definirNtfs, grupoAD } from '../../lab/acoes';
import { controladorDeDominio, identidadesDoAD, niveisPara, semDominio } from '../../lab/rede';
import type { NivelNtfs, NivelPermissao, Pasta } from '../../lab/tipos';
import { acaoServico } from '../../lab/windows';
import type { PropsTela } from './TelasWindows';

const NIVEIS_SHARE: NivelPermissao[] = ['Leitura', 'Alteração', 'Controle total'];
const NIVEIS_NTFS: NivelNtfs[] = ['Leitura', 'Modificar', 'Controle total'];
const ROTULO_NIVEL = ['Sem acesso', 'Leitura', 'Modificar', 'Controle total'];

function principais(grupos: string[]) {
  return ['Todos', 'Usuários autenticados', 'Usuários', 'Administradores', ...grupos];
}

const profundidade = (p: Pasta) => p.caminho.split('\\').length - 2;

/* ============ Pastas: Compartilhamento, Segurança e Quem entra ============ */

type Aba = 'compartilhamento' | 'seguranca' | 'quem';

export function TelaPastas({ rede, d, agir }: PropsTela) {
  const pastas = d.servidor!.pastas;
  const [sel, setSel] = useState(pastas.find((p) => !p.compartilhamento && p.caminho.split('\\').length > 2)?.caminho ?? pastas[0]?.caminho);
  const [aba, setAba] = useState<Aba>('compartilhamento');
  const pasta = pastas.find((p) => p.caminho === sel);
  const dc = controladorDeDominio(rede);
  const grupos = dc?.servidor?.ad?.grupos ?? [];

  return (
    <div className="win-janela win-pastas">
      <div className="win-titulo">Explorador de Arquivos · {d.nome}</div>
      <div className="win-explorer-corpo">
        <nav className="win-arvore" aria-label="Pastas do servidor">
          <div className="win-arvore-titulo">Dados (D:)</div>
          {pastas.map((p) => (
            <button
              key={p.caminho}
              type="button"
              className={`win-unidade${sel === p.caminho ? ' ativa' : ''}`}
              style={{ paddingLeft: 10 + profundidade(p) * 14 }}
              onClick={() => setSel(p.caminho)}
            >
              <span className={`win-ic pasta${p.compartilhamento ? ' compartilhada' : ''}`} /> {p.caminho.split('\\').pop()}
            </button>
          ))}
        </nav>
        {pasta && (
          <div className="win-conteudo">
            <div className="win-propriedades-titulo">Propriedades de {pasta.caminho.split('\\').pop()}</div>
            <div className="win-abas" role="tablist">
              {(
                [
                  ['compartilhamento', 'Compartilhamento'],
                  ['seguranca', 'Segurança'],
                  ['quem', 'Quem entra?'],
                ] as [Aba, string][]
              ).map(([id, rotulo]) => (
                <button key={id} type="button" role="tab" aria-selected={aba === id} className={aba === id ? 'ativa' : ''} onClick={() => setAba(id)}>
                  {rotulo}
                </button>
              ))}
            </div>
            {aba === 'compartilhamento' && <AbaCompartilhamento key={pasta.caminho} {...{ rede, d, agir, pasta, grupos }} />}
            {aba === 'seguranca' && <AbaSeguranca key={pasta.caminho} {...{ rede, d, agir, pasta, grupos }} />}
            {aba === 'quem' && <AbaQuemEntra rede={rede} pasta={pasta} />}
          </div>
        )}
      </div>
    </div>
  );
}

function AbaCompartilhamento({ rede, d, agir, pasta, grupos }: PropsTela & { pasta: Pasta; grupos: string[] }) {
  const ultimo = pasta.caminho.split('\\').pop() ?? '';
  const [ligado, setLigado] = useState(!!pasta.compartilhamento);
  const [nome, setNome] = useState(pasta.compartilhamento?.nome ?? ultimo);
  const [perms, setPerms] = useState(pasta.compartilhamento?.permissoes ?? [{ quem: 'Todos', nivel: 'Leitura' as NivelPermissao }]);
  const [novo, setNovo] = useState('Usuários autenticados');
  const [msg, setMsg] = useState('');
  const opcoes = principais(grupos).filter((q) => !perms.some((p) => p.quem === q));
  const escolhido = opcoes.includes(novo) ? novo : (opcoes[0] ?? '');

  useEffect(() => {
    setLigado(!!pasta.compartilhamento);
    if (pasta.compartilhamento) {
      setNome(pasta.compartilhamento.nome);
      setPerms(pasta.compartilhamento.permissoes);
    }
  }, [pasta.compartilhamento]);

  const aplicar = () => {
    if (ligado && !/^[\w\-$ çãõáéíóúâêô]+$/i.test(nome.trim())) return setMsg('Dê um nome simples ao compartilhamento, sem barras.');
    if (ligado && !perms.length) return setMsg('Sem ninguém na lista, ninguém entra pela rede. Adicione pelo menos um grupo.');
    agir(compartilhar(rede, d.id, pasta.caminho, ligado ? { nome: nome.trim(), permissoes: perms } : null));
    setMsg(ligado ? `Compartilhada como \\\\${d.nome}\\${nome.trim()}` : 'Compartilhamento removido.');
  };

  return (
    <div className="win-aba-corpo">
      <p className="win-status">
        {pasta.compartilhamento ? (
          <>
            Caminho de rede: <code>\\{d.nome}\{pasta.compartilhamento.nome}</code>
          </>
        ) : (
          'Não compartilhada'
        )}
      </p>
      <label className="win-radio">
        <input type="checkbox" checked={ligado} onChange={(e) => setLigado(e.target.checked)} /> Compartilhar esta pasta
      </label>
      <div className={`win-campos${ligado ? '' : ' inativo'}`}>
        <label>
          Nome do compartilhamento: <input value={nome} onChange={(e) => setNome(e.target.value)} disabled={!ligado} />
        </label>
        <div className="win-tabela-titulo">Permissões do compartilhamento (quem entra pela rede)</div>
        <table className="win-tabela">
          <tbody>
            {perms.map((p, i) => (
              <tr key={p.quem}>
                <td>{p.quem}</td>
                <td>
                  <select
                    value={p.nivel}
                    disabled={!ligado}
                    onChange={(e) => setPerms(perms.map((x, k) => (k === i ? { ...x, nivel: e.target.value as NivelPermissao } : x)))}
                    aria-label={`Nível de ${p.quem}`}
                  >
                    {NIVEIS_SHARE.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <button type="button" className="botao discreto win-mini" disabled={!ligado} onClick={() => setPerms(perms.filter((_, k) => k !== i))}>
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="win-adicionar">
          <select value={escolhido} onChange={(e) => setNovo(e.target.value)} disabled={!ligado} aria-label="Grupo para adicionar">
            {opcoes.map((q) => (
              <option key={q}>{q}</option>
            ))}
          </select>
          <button
            type="button"
            className="botao win-mini"
            disabled={!ligado || !escolhido}
            onClick={() => setPerms([...perms, { quem: escolhido, nivel: 'Leitura' }])}
          >
            Adicionar
          </button>
        </div>
      </div>
      <div className="win-botoes">
        <button type="button" className="botao primario" onClick={aplicar}>
          Aplicar
        </button>
      </div>
      {msg && <p className="win-msg">{msg}</p>}
    </div>
  );
}

function AbaSeguranca({ rede, d, agir, pasta, grupos }: PropsTela & { pasta: Pasta; grupos: string[] }) {
  const [lista, setLista] = useState(pasta.ntfs);
  const [novo, setNovo] = useState(grupos[0] ?? 'Usuários');
  const [msg, setMsg] = useState('');
  useEffect(() => setLista(pasta.ntfs), [pasta.ntfs]);
  const opcoes = principais(grupos).filter((q) => !lista.some((p) => semDominio(p.quem) === semDominio(q)));
  const escolhido = opcoes.includes(novo) ? novo : (opcoes[0] ?? '');
  const pai = pasta.caminho.split('\\').slice(0, -1).join('\\');
  const temHerdada = lista.some((x) => x.herdada);
  const mudou = JSON.stringify(lista) !== JSON.stringify(pasta.ntfs);

  return (
    <div className="win-aba-corpo">
      <div className="win-tabela-titulo">Permissões NTFS (o que cada um pode fazer nos arquivos)</div>
      <table className="win-tabela">
        <tbody>
          {lista.map((p, i) => (
            <tr key={p.quem} className={p.herdada ? 'herdada' : ''}>
              <td>
                {p.quem}
                {p.herdada && <span className="win-herdada" title={`Vem da pasta ${pai}`}>herdada de {pai}</span>}
              </td>
              <td>
                <select
                  value={p.nivel}
                  disabled={p.herdada}
                  onChange={(e) => setLista(lista.map((x, k) => (k === i ? { ...x, nivel: e.target.value as NivelNtfs } : x)))}
                  aria-label={`Nível de ${p.quem}`}
                >
                  {NIVEIS_NTFS.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </td>
              <td>
                <button
                  type="button"
                  className="botao discreto win-mini"
                  disabled={p.herdada}
                  title={p.herdada ? 'Permissão herdada: desabilite a herança primeiro' : undefined}
                  onClick={() => setLista(lista.filter((_, k) => k !== i))}
                >
                  Remover
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="win-adicionar">
        <select value={escolhido} onChange={(e) => setNovo(e.target.value)} aria-label="Grupo para adicionar">
          {opcoes.map((q) => (
            <option key={q}>{q}</option>
          ))}
        </select>
        <button
          type="button"
          className="botao win-mini"
          disabled={!escolhido}
          onClick={() => setLista([...lista, { quem: escolhido, nivel: 'Modificar' }])}
        >
          Adicionar
        </button>
        {temHerdada && (
          <button
            type="button"
            className="botao win-mini"
            onClick={() => {
              setLista(lista.map((x) => ({ ...x, herdada: false })));
              setMsg('Herança desabilitada: as permissões herdadas viraram explícitas e agora podem ser removidas.');
            }}
          >
            Desabilitar herança
          </button>
        )}
      </div>
      <div className="win-botoes">
        <button
          type="button"
          className="botao primario"
          disabled={!mudou}
          onClick={() => {
            agir(definirNtfs(rede, d.id, pasta.caminho, lista));
            setMsg('Permissões aplicadas.');
          }}
        >
          Aplicar
        </button>
      </div>
      {msg && <p className="win-msg">{msg}</p>}
    </div>
  );
}

function AbaQuemEntra({ rede, pasta }: { rede: PropsTela['rede']; pasta: Pasta }) {
  const usuarios = controladorDeDominio(rede)?.servidor?.ad?.usuarios ?? [];
  if (!pasta.compartilhamento) return <p className="win-vazio">Esta pasta não está compartilhada: pela rede, ninguém entra.</p>;
  return (
    <div className="win-aba-corpo">
      <p className="win-exemplo">Vale o mais restritivo entre o compartilhamento e o NTFS. Calculado com os grupos que cada pessoa tem hoje no AD.</p>
      <table className="win-tabela lab-quem">
        <thead>
          <tr>
            <th>Usuário</th>
            <th>Compartilhamento</th>
            <th>NTFS</th>
            <th>Resultado</th>
          </tr>
        </thead>
        <tbody>
          {usuarios.map((u) => {
            const n = niveisPara(pasta, identidadesDoAD(u.login, u.grupos));
            return (
              <tr key={u.login}>
                <td>
                  {u.nome}
                  <small>{u.grupos.join(', ') || 'sem grupos de setor'}</small>
                </td>
                <td>{['Nada', 'Leitura', 'Alteração', 'Controle total'][n.share]}</td>
                <td>{ROTULO_NIVEL[n.ntfs]}</td>
                <td>
                  <span className={`lab-nivel n${n.efetivo}`}>{ROTULO_NIVEL[n.efetivo]}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ============ Usuários e grupos do AD ============ */

export function TelaUsuarios({ rede, d, agir }: PropsTela) {
  const ad = d.servidor!.ad!;
  const [sel, setSel] = useState(ad.usuarios[0]?.login);
  const u = ad.usuarios.find((x) => x.login === sel);
  const livres = ad.grupos.filter((g) => !u?.grupos.includes(g));
  const [grupo, setGrupo] = useState(livres[0] ?? '');
  const [msg, setMsg] = useState('');
  useEffect(() => setGrupo(livres[0] ?? ''), [sel, u?.grupos.length]);

  return (
    <div className="win-janela">
      <div className="win-titulo">Usuários e Computadores do Active Directory · {ad.dominio}</div>
      <div className="win-explorer-corpo">
        <nav className="win-arvore" aria-label="Usuários">
          <div className="win-arvore-titulo">OU=Usuarios</div>
          {ad.usuarios.map((x) => (
            <button key={x.login} type="button" className={`win-unidade${sel === x.login ? ' ativa' : ''}`} onClick={() => setSel(x.login)}>
              <span className="win-ic usuario" /> {x.nome}
            </button>
          ))}
        </nav>
        {u && (
          <div className="win-conteudo">
            <div className="win-propriedades-titulo">
              Propriedades de {u.nome} <small>({u.login})</small>
            </div>
            <div className="win-tabela-titulo">Membro de</div>
            <ul className="lab-grupos grande">
              <li className="auto">Usuários do domínio</li>
              {u.grupos.map((g) => (
                <li key={g}>
                  {g}
                  <button
                    type="button"
                    aria-label={`Tirar ${u.nome} de ${g}`}
                    onClick={() => {
                      agir(grupoAD(rede, d.id, u.login, g, false));
                      setMsg(`${u.nome} saiu de ${g}.`);
                    }}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            {livres.length > 0 && (
              <div className="win-adicionar">
                <select value={grupo} onChange={(e) => setGrupo(e.target.value)} aria-label="Grupo">
                  {livres.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="botao primario win-mini"
                  onClick={() => {
                    if (!grupo) return;
                    agir(grupoAD(rede, d.id, u.login, grupo, true));
                    setMsg(`${u.nome} agora é membro de ${grupo}. Vale a partir do próximo logon.`);
                  }}
                >
                  Adicionar ao grupo
                </button>
              </div>
            )}
            {msg && <p className="win-msg ok">{msg}</p>}
            <div className="win-tabela-titulo">Grupos do domínio</div>
            <table className="win-tabela">
              <tbody>
                {ad.grupos.map((g) => (
                  <tr key={g}>
                    <td>{g}</td>
                    <td>{ad.usuarios.filter((x) => x.grupos.includes(g)).map((x) => x.nome).join(', ') || '(vazio)'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============ Painel do servidor: discos e serviços ============ */

export function PainelServidor({ rede, d, agir }: PropsTela) {
  const s = d.servidor!;
  return (
    <div className="win-janela">
      <div className="win-titulo">Painel · {d.nome}</div>
      <div className="win-corpo lab-painel-srv">
        <div className="win-tabela-titulo">Discos</div>
        {s.discos.map((k) => {
          const pct = Math.round((k.usadoGB / k.totalGB) * 1000) / 10;
          const nivel = pct >= 95 ? 'erro' : pct >= 80 ? 'alerta' : 'ok';
          return (
            <div key={k.letra} className="lab-disco">
              <div className="lab-disco-rotulo">
                <strong>
                  {k.rotulo} ({k.letra}:)
                </strong>
                <span>
                  {(k.totalGB - k.usadoGB).toFixed(1).replace('.', ',')} GB livres de {k.totalGB} GB
                </span>
              </div>
              <div className={`lab-barra ${nivel}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Disco ${k.letra}: ${pct}% usado`}>
                <span style={{ width: `${Math.min(100, pct)}%` }} />
              </div>
              <small className={nivel}>{String(pct).replace('.', ',')}% usado</small>
            </div>
          );
        })}
        {s.servicos.length > 0 && (
          <>
            <div className="win-tabela-titulo">Serviços</div>
            <ul className="lab-servicos">
              {s.servicos.map((x) => (
                <li key={x.nome}>
                  <span className={`lab-bolinha ${x.rodando ? 'ok' : 'erro'}`} />
                  <span>{x.exibicao}</span>
                  <small>{x.rodando ? 'Em execução' : 'Parado'}</small>
                  {x.rodando ? (
                    <button type="button" className="lab-servico-botao" onClick={() => agir(acaoServico(rede, d.id, x.nome, 'reiniciar'))} aria-label={`Reiniciar ${x.exibicao}`}>
                      Reiniciar
                    </button>
                  ) : (
                    <button type="button" className="lab-servico-botao" onClick={() => agir(acaoServico(rede, d.id, x.nome, 'iniciar'))} aria-label={`Iniciar ${x.exibicao}`}>
                      Iniciar
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        {s.pastas.some((p) => p.compartilhamento) && (
          <>
            <div className="win-tabela-titulo">Compartilhamentos</div>
            <ul className="lab-servicos">
              {s.pastas
                .filter((p) => p.compartilhamento)
                .map((p) => (
                  <li key={p.caminho}>
                    <span className="win-ic pasta compartilhada" />
                    <code>
                      \\{d.nome}\{p.compartilhamento!.nome}
                    </code>
                    <small>{p.arquivos.length} arquivo(s)</small>
                  </li>
                ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
