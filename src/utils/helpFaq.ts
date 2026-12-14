export interface HelpFaqItem {
  id: string;
  category: 'envios' | 'escrow' | 'pagos' | 'cupones' | 'devoluciones';
  title: string;
  answer: string;
  keywords: string[];
  couponCode?: 'WECOM30' | 'VELOZA35' | 'ENVIOGRATIS';
}

export const HELP_FAQ_ITEMS: HelpFaqItem[] = [
  {
    id: 'faq-shipping-24-48h',
    category: 'envios',
    title: 'Envíos nacionales 24–48h y envío gratis',
    answer:
      'Las Tiendas Oficiales Verificadas despachan en 24–48 horas hacia Bogotá, Medellín, Cali, Barranquilla, Cartagena, Bucaramanga y más de 1.100 municipios. El envío queda automáticamente en $0 COP al superar $80.000 COP o al aplicar el cupón ENVIOGRATIS.',
    keywords: ['envio', 'envíos', '24h', '48h', 'gratis', '80000', 'ciudad', 'despacho'],
  },
  {
    id: 'faq-escrow-custody',
    category: 'escrow',
    title: '¿Cómo funciona la Custodia Escrow 100%?',
    answer:
      'Al pagar con PSE, Nequi / Daviplata, Tarjeta o Contraentrega, tu dinero permanece protegido en la bóveda Escrow de WECOM. El vendedor solo cobra cuando tú confirmas que recibiste la pieza en perfecto estado.',
    keywords: ['escrow', 'custodia', 'seguridad', 'proteccion', 'garantia', 'cobro', 'dinero'],
  },
  {
    id: 'faq-pin-qr',
    category: 'escrow',
    title: 'Entrega presencial con PIN de 6 dígitos y código QR',
    answer:
      'Cada orden genera un PIN determinístico de 6 dígitos y su QR SVG verificable dentro de la pestaña "Mis Órdenes y Escrow". Valida ese PIN al recibir tu paquete para liberar los fondos de forma segura.',
    keywords: ['pin', 'qr', 'entrega', 'presencial', 'codigo', 'liberar', 'confirmar'],
  },
  {
    id: 'faq-returns-mediation',
    category: 'devoluciones',
    title: 'Devoluciones y mediación directa sin salir a WhatsApp',
    answer:
      'Si tu pedido llega con novedad o quieres devolverlo dentro de los 7 días hábiles, abre una disputa in-app desde "Mis Órdenes y Escrow". Congelamos los fondos al instante (DISPUTE_FROZEN) y resolvemos el reintegro dentro de WECOM, sin redirigirte a chats externos.',
    keywords: ['devolucion', 'devoluciones', 'disputa', 'mediacion', 'reembolso', 'whatsapp', 'soporte'],
  },
  {
    id: 'faq-coupons',
    category: 'cupones',
    title: 'Uso de cupones WECOM30, VELOZA35 y ENVIOGRATIS',
    answer:
      'Aplica WECOM30 (30% extra desde $60.000 COP), VELOZA35 (35% extra desde $50.000 COP) o ENVIOGRATIS (envío $0 COP sin umbral alto) directamente en Tu Selección antes del checkout. Además, al superar $160.000 COP recibes 10% automático del Hito 2.',
    keywords: ['cupon', 'cupones', 'wecom30', 'veloza35', 'enviogratis', 'descuento', 'codigo'],
    couponCode: 'WECOM30',
  },
  {
    id: 'faq-veloza35',
    category: 'cupones',
    title: 'Cupón VELOZA35 (-35% en colecciones seleccionadas)',
    answer:
      'El código VELOZA35 otorga un 35% adicional sobre el subtotal en compras desde $50.000 COP y es compatible con la protección Escrow y el visor 3D / Try-On.',
    keywords: ['veloza35', '35%', 'cupon', 'promocion'],
    couponCode: 'VELOZA35',
  },
  {
    id: 'faq-enviogratis',
    category: 'cupones',
    title: 'Cupón ENVIOGRATIS para despacho sin costo',
    answer:
      'Si tu bolsa aún no supera $80.000 COP, aplica ENVIOGRATIS desde Tu Selección o desde el Centro de Ayuda para desbloquear $0 COP en envío en el Paso 1 del checkout.',
    keywords: ['enviogratis', 'envio gratis', 'flete', 'cupon', 'costo'],
    couponCode: 'ENVIOGRATIS',
  },
];

function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function searchHelpFaq(query: string): HelpFaqItem[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return HELP_FAQ_ITEMS;

  const terms = normalized.split(/\s+/).filter(Boolean);
  return HELP_FAQ_ITEMS.filter((item) => {
    const haystack = normalizeSearchText(
      `${item.title} ${item.answer} ${item.keywords.join(' ')} ${item.category}`
    );
    return terms.every((term) => haystack.includes(term));
  });
}
