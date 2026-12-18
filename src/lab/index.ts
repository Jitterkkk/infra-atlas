/* Lista dos laboratórios. Para criar um novo, faça um arquivo em src/lab/labs/ e coloque aqui. */
import { impressoraDeRede } from './labs/impressora-de-rede';
import { pastaCompartilhada } from './labs/pasta-compartilhada';
import { pcNaRede } from './labs/pc-na-rede';
import { roteadorDoZero } from './labs/roteador-do-zero';
import { sistemaParou } from './labs/sistema-parou';
import type { Laboratorio } from './tipos';

export const LABORATORIOS: Laboratorio[] = [pcNaRede, roteadorDoZero, impressoraDeRede, pastaCompartilhada, sistemaParou].sort((a, b) => a.ordem - b.ordem);

export const laboratorio = (id: string) => LABORATORIOS.find((l) => l.id === id);

export const NIVEL_LAB: Record<Laboratorio['nivel'], string> = { basico: 'Básico', intermediario: 'Intermediário', avancado: 'Avançado' };

/** Laboratórios que praticam uma página do Atlas. */
export const labsDaPagina = (id: string) => LABORATORIOS.filter((l) => l.relacionados.includes(id));
