export interface WheelSlice {
  id: string;
  shortLabel: string;
  title: string;
  description: string;
  couponCode: string | null;
  bonusPoints: number;
  fill: string;
  textColor: string;
  icon: 'tag' | 'coins' | 'truck' | 'gift';
}

export const WHEEL_SLICES: WheelSlice[] = [
  {
    id: 'wecom25',
    shortLabel: '25% OFF',
    title: '25% Extra Directo',
    description: 'Aplica en toda la tienda sin monto mínimo hoy.',
    couponCode: 'WECOM25',
    bonusPoints: 20,
    fill: '#C84B28',
    textColor: '#F5F1E8',
    icon: 'tag',
  },
  {
    id: 'pts60',
    shortLabel: '+60 PTS',
    title: '+60 Puntos Club WECOM',
    description: 'Se suman de inmediato a tu nivel de coleccionista.',
    couponCode: null,
    bonusPoints: 60,
    fill: '#EAE3D5',
    textColor: '#1A1816',
    icon: 'coins',
  },
  {
    id: 'envio',
    shortLabel: 'ENVÍO $0',
    title: 'Envío Nacional Gratis',
    description: 'Despacho sin costo a cualquier ciudad de Colombia.',
    couponCode: 'ENVIOGRATIS',
    bonusPoints: 15,
    fill: '#2F5E4E',
    textColor: '#F5F1E8',
    icon: 'truck',
  },
  {
    id: 'wecom30',
    shortLabel: '30% OFF',
    title: '30% Extra Editorial',
    description: 'Válido en compras desde $60.000 COP.',
    couponCode: 'WECOM30',
    bonusPoints: 25,
    fill: '#1A1816',
    textColor: '#F5F1E8',
    icon: 'tag',
  },
  {
    id: 'pts100',
    shortLabel: '+100 PTS',
    title: '+100 Puntos Dorados',
    description: 'Impulso rápido hacia tu Caja Misteriosa.',
    couponCode: null,
    bonusPoints: 100,
    fill: '#C49A45',
    textColor: '#1A1816',
    icon: 'coins',
  },
  {
    id: 'wecom35',
    shortLabel: '35% VIP',
    title: '35% Descuento VIP',
    description: 'Aplica en pedidos desde $50.000 COP.',
    couponCode: 'WECOM35',
    bonusPoints: 30,
    fill: '#F5F1E8',
    textColor: '#1A1816',
    icon: 'gift',
  },
  {
    id: 'wecom20',
    shortLabel: '20% OFF',
    title: '20% Relámpago Directo',
    description: 'Descuento inmediato sin monto mínimo hoy.',
    couponCode: 'WECOM20',
    bonusPoints: 20,
    fill: '#9E1B32',
    textColor: '#F5F1E8',
    icon: 'tag',
  },
  {
    id: 'wecom40',
    shortLabel: '40% VIP',
    title: '40% Edición VIP WECOM',
    description: 'Aplica en pedidos desde $80.000 COP.',
    couponCode: 'WECOM40',
    bonusPoints: 40,
    fill: '#0F1D3A',
    textColor: '#F5F1E8',
    icon: 'gift',
  },
];
