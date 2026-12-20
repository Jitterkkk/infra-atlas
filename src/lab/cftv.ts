/* CFTV: o gravador (NVR) enxerga a câmera? Usado pela tela do gravador e pelas missões. */
import { rastrear } from './rede';
import type { Rede } from './tipos';

export interface StatusCamera {
  online: boolean;
  ip?: string;
  motivo: string;
}

/** Câmera ligada, com IP válido e alcançável pela rede do gravador. */
export function cameraNoNvr(r: Rede, nvrId: string, camId: string): StatusCamera {
  const cam = r.dispositivos.find((x) => x.id === camId);
  if (!cam) return { online: false, motivo: 'canal sem câmera' };
  if (!cam.ligado) return { online: false, motivo: 'câmera sem energia' };
  const ip = cam.ip?.ip;
  if (!ip) return { online: false, motivo: 'câmera sem rede (sem cabo ou sem link)' };
  if (cam.ip?.apipa) return { online: false, ip, motivo: `câmera sem IP válido (${ip}: o DHCP não respondeu)` };
  if (!rastrear(r, nvrId, ip).ok) return { online: false, ip, motivo: 'câmera fora da rede do gravador' };
  return { online: true, ip, motivo: 'gravando' };
}
