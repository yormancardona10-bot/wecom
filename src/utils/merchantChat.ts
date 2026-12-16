import { ensureMarketplaceSeeded, wecomDb } from '../db/wecomDb';
import type {
  DbConversationRecord,
  DbMessageRecord,
  UserRole,
} from '../types/store';

export const MERCHANT_QUICK_REPLIES = [
  '¡Hola! Sí tenemos stock disponible para despacho hoy en el Valle de Aburrá.',
  'Puedes recoger tu pieza en nuestro punto físico sin costo ($0 COP) 2 horas después del pedido.',
  'Todas nuestras piezas incluyen garantía Escrow y validación con PIN de 6 dígitos al recibir.',
  'Con gusto preparamos empaque de regalo sin costo adicional al confirmar tu orden.',
] as const;

const EXTERNAL_LINK_REGEX =
  /\b(?:https?:\/\/[^\s]+|www\.[^\s]+|wa\.me\/[^\s]+|t\.me\/[^\s]+|instagram\.com\/[^\s]+|facebook\.com\/[^\s]+|linktr\.ee\/[^\s]+)\b/gi;
const EMAIL_REGEX = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi;
const HANDLE_REGEX = /(^|\s)@[a-z0-9_.-]{3,}/gi;
const PHONE_REGEX = /(?:\+?\s*57[\s.\-_]*)?(?:\d[\s.\-_]*){7,13}/g;
const NUMBER_WORDS_REGEX =
  /\b(?:cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)(?:\s+(?:cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)){4,}\b/gi;

export interface SanitizedDlpMessage {
  text: string;
  sanitizedByDlp: boolean;
  maskedCount: number;
}

/**
 * Filtro DLP para mensajería directa: enmascara teléfonos, enlaces externos,
 * correos y handles (@usuario) antes de que exista una compra confirmada.
 */
export function sanitizeMessageWithDlp(
  rawText: string,
  orderConfirmed = false
): SanitizedDlpMessage {
  const trimmed = rawText.trim();
  if (!trimmed || orderConfirmed) {
    return { text: trimmed, sanitizedByDlp: false, maskedCount: 0 };
  }

  let maskedCount = 0;
  const maskToken = '[protegido por Escrow]';

  let output = trimmed.replace(EXTERNAL_LINK_REGEX, () => {
    maskedCount += 1;
    return maskToken;
  });

  output = output.replace(EMAIL_REGEX, () => {
    maskedCount += 1;
    return maskToken;
  });

  output = output.replace(HANDLE_REGEX, (match, prefix: string) => {
    maskedCount += 1;
    return `${prefix}${maskToken}`;
  });

  output = output.replace(PHONE_REGEX, (match) => {
    const digitsOnly = match.replace(/\D/g, '');
    // Evitar falsos positivos con precios cortos o años, enmascarar desde 7 dígitos
    if (digitsOnly.length >= 7) {
      maskedCount += 1;
      return maskToken;
    }
    return match;
  });

  output = output.replace(NUMBER_WORDS_REGEX, () => {
    maskedCount += 1;
    return maskToken;
  });

  return {
    text: output,
    sanitizedByDlp: maskedCount > 0,
    maskedCount,
  };
}

let chatSeedPromise: Promise<void> | null = null;

export async function ensureDemoConversationsSeeded(): Promise<void> {
  if (chatSeedPromise) return chatSeedPromise;
  chatSeedPromise = (async () => {
    try {
      await ensureMarketplaceSeeded();
      const count = await wecomDb.conversations.count();
      if (count > 0) return;

      const now = Date.now();
      const conv1: DbConversationRecord = {
        id: 'conv-studio-medellin-demo',
        buyerId: 'demo-buyer-01',
        storeId: 'studio-medellin',
        buyerName: 'Valeria Ospina',
        storeName: 'Studio Medellín',
        productId: 'tech-studio-anc',
        lastMessage:
          '¡Hola Valeria! Tenemos unidades en Azul Medianoche listas para entrega hoy en Laureles.',
        unreadBuyer: 1,
        unreadSeller: 0,
        updatedAt: now - 18 * 60_000,
      };

      const conv2: DbConversationRecord = {
        id: 'conv-atelier-poblado-demo',
        buyerId: 'demo-buyer-01',
        storeId: 'atelier-bogota',
        buyerName: 'Valeria Ospina',
        storeName: 'Atelier Bogotá · Sede El Poblado',
        orderNumber: 'WCM-4895',
        lastMessage:
          'Tu pedido WCM-4895 ya está empacado. Recuerda validar tu PIN Escrow de 6 dígitos al recibir.',
        unreadBuyer: 1,
        unreadSeller: 1,
        updatedAt: now - 45 * 60_000,
      };

      await wecomDb.conversations.bulkPut([conv1, conv2]);
      await wecomDb.messages.bulkAdd([
        {
          conversationId: conv1.id,
          senderRole: 'cliente',
          senderName: 'Valeria Ospina',
          text: 'Hola, ¿los audífonos Studio ANC tienen entrega el mismo día en Laureles?',
          sanitizedByDlp: false,
          createdAt: now - 25 * 60_000,
        },
        {
          conversationId: conv1.id,
          senderRole: 'comerciante',
          senderName: 'Studio Medellín',
          text: conv1.lastMessage,
          sanitizedByDlp: false,
          createdAt: now - 18 * 60_000,
        },
        {
          conversationId: conv2.id,
          senderRole: 'comerciante',
          senderName: 'Atelier Bogotá · Sede El Poblado',
          text: conv2.lastMessage,
          sanitizedByDlp: false,
          createdAt: now - 45 * 60_000,
        },
      ]);
    } catch {
      // Ignorar en modo privado estricto
    } finally {
      chatSeedPromise = null;
    }
  })();
  return chatSeedPromise;
}

export interface OpenConversationParams {
  storeId: string;
  storeName: string;
  buyerId?: string;
  buyerName?: string;
  productId?: string;
  orderNumber?: string;
}

export async function openOrCreateStoreConversation(
  params: OpenConversationParams
): Promise<DbConversationRecord> {
  await ensureDemoConversationsSeeded();
  const buyerId = params.buyerId ?? 'demo-buyer-01';
  const buyerName = params.buyerName ?? 'Comprador WECOM';

  const existingList = await wecomDb.conversations
    .where('storeId')
    .equals(params.storeId)
    .toArray();

  const exactMatch = existingList.find(
    (c) =>
      c.buyerId === buyerId &&
      (!params.orderNumber || c.orderNumber === params.orderNumber)
  );
  if (exactMatch) {
    if (params.productId && !exactMatch.productId) {
      const patched = { ...exactMatch, productId: params.productId };
      await wecomDb.conversations.put(patched);
      return patched;
    }
    return exactMatch;
  }

  const now = Date.now();
  const newConv: DbConversationRecord = {
    id: `conv-${params.storeId}-${now.toString(36)}`,
    buyerId,
    storeId: params.storeId,
    buyerName,
    storeName: params.storeName,
    productId: params.productId,
    orderNumber: params.orderNumber,
    lastMessage: params.orderNumber
      ? `Consulta abierta sobre orden ${params.orderNumber}`
      : `Conversación iniciada con ${params.storeName}`,
    unreadBuyer: 0,
    unreadSeller: 1,
    updatedAt: now,
  };

  await wecomDb.conversations.put(newConv);
  return newConv;
}

export async function sendConversationMessage(params: {
  conversationId: string;
  senderRole: UserRole;
  senderName: string;
  rawText: string;
}): Promise<{
  ok: boolean;
  message?: DbMessageRecord;
  sanitizedByDlp: boolean;
}> {
  const conv = await wecomDb.conversations.get(params.conversationId);
  if (!conv) {
    return { ok: false, sanitizedByDlp: false };
  }

  const orderConfirmed = Boolean(conv.orderNumber);
  const { text, sanitizedByDlp } = sanitizeMessageWithDlp(
    params.rawText,
    orderConfirmed
  );
  if (!text) {
    return { ok: false, sanitizedByDlp: false };
  }

  const now = Date.now();
  const msg: DbMessageRecord = {
    conversationId: conv.id,
    senderRole: params.senderRole,
    senderName: params.senderName,
    text,
    sanitizedByDlp,
    createdAt: now,
  };

  const insertedId = await wecomDb.messages.add(msg);
  await wecomDb.conversations.put({
    ...conv,
    lastMessage: text,
    updatedAt: now,
    unreadBuyer:
      params.senderRole === 'comerciante' ? conv.unreadBuyer + 1 : 0,
    unreadSeller:
      params.senderRole === 'cliente' ? conv.unreadSeller + 1 : 0,
  });

  return {
    ok: true,
    message: { ...msg, id: insertedId },
    sanitizedByDlp,
  };
}

export async function markConversationRead(
  conversationId: string,
  readerRole: UserRole
): Promise<void> {
  const conv = await wecomDb.conversations.get(conversationId);
  if (!conv) return;
  if (readerRole === 'cliente' && conv.unreadBuyer === 0) return;
  if (readerRole === 'comerciante' && conv.unreadSeller === 0) return;

  await wecomDb.conversations.put({
    ...conv,
    unreadBuyer: readerRole === 'cliente' ? 0 : conv.unreadBuyer,
    unreadSeller: readerRole === 'comerciante' ? 0 : conv.unreadSeller,
  });
}
