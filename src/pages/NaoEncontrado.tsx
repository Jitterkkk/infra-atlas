import { buscar } from '../lib/search';
import { ItemEntrada } from '../components/Selos';

export function NaoEncontrado({ id }: { id?: string }) {
  const sugestoes = id ? buscar(id.replace(/-/g, ' '), 6) : [];
  return (
    <div className="nao-encontrado">
      <h1>Página não encontrada</h1>
      {id ? (
        <p>
          Ainda não existe uma página com o id <code>{id}</code>. Para criar:{' '}
          <code>npm run novo -- termo {id} "Título"</code>
        </p>
      ) : (
        <p>Esse endereço não existe.</p>
      )}
      {sugestoes.length > 0 && (
        <>
          <h2>Talvez você procure</h2>
          <div className="lista">{sugestoes.map((e) => <ItemEntrada key={e.id} e={e} />)}</div>
        </>
      )}
      <p><a href="#/">Voltar ao início</a></p>
    </div>
  );
}
