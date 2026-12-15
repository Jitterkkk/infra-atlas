/** Repositório do projeto no GitHub (usado no botão "Editar no GitHub"). */
export const REPO_URL = 'https://github.com/Jitterkkk/infra-atlas';
export const BRANCH = 'main';

export const linkEdicao = (caminho: string) => `${REPO_URL}/edit/${BRANCH}/${caminho}`;
export const linkHistorico = (caminho: string) => `${REPO_URL}/commits/${BRANCH}/${caminho}`;
