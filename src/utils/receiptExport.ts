import { formatCOP } from '../data/catalog';
import type { ConfirmedOrder } from '../types/store';
import { formatPaymentMethodLabel } from './checkout';
import { buildDeterministicQrMatrix, generateDeterministicPin } from './qrSvg';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildQrInlineSvg(payload: string): string {
  const matrix = buildDeterministicQrMatrix(payload);
  const size = matrix.length;
  const rects: string[] = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (matrix[r][c]) {
        rects.push(`<rect x="${c}" y="${r}" width="1" height="1" fill="#1A1816" />`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#FFFFFF" />${rects.join('')}</svg>`;
}

/**
 * Construye un comprobante HTML editorial autónomo y seguro (todos los campos
 * escapados contra inyección HTML) con QR determinístico, PIN Escrow y total COP.
 */
export function buildOrderReceiptHtml(order: ConfirmedOrder): string {
  const pin = order.deliveryPin || generateDeterministicPin(order.orderNumber);
  const qrSvg = buildQrInlineSvg(`${order.orderNumber}:${pin}:WECOM-ESCROW`);
  const deliveryLabel =
    order.customer.deliveryMode === 'recogida'
      ? 'Recogida en local ($0 COP)'
      : 'Domicilio urbano (Valle de Aburrá / Nacional)';

  const itemsRows = order.items
    .map(
      (item) =>
        `<tr>
          <td style="padding:8px 0;border-bottom:1px solid #E5DFD3;">${escapeHtml(
            `${item.quantity}× ${item.productName}`
          )}<br><small style="color:#57534E;">${escapeHtml(item.variantLabel)}</small></td>
          <td style="padding:8px 0;border-bottom:1px solid #E5DFD3;text-align:right;font-variant-numeric:tabular-nums;font-weight:600;">${escapeHtml(
            formatCOP(item.unitPrice * item.quantity)
          )}</td>
        </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="es-CO">
<head>
  <meta charset="utf-8" />
  <title>Comprobante ${escapeHtml(order.orderNumber)} · WECOM OFICIAL</title>
</head>
<body style="margin:0;padding:24px;background:#F5F1E8;color:#1A1816;font-family:system-ui,-apple-system,sans-serif;">
  <main style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid rgba(28,25,23,0.14);border-radius:16px;padding:24px;">
    <header style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid rgba(28,25,23,0.12);padding-bottom:16px;margin-bottom:16px;">
      <div>
        <div style="font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#C84B28;font-weight:700;">WECOM · OFICIAL · COMPROBANTE ESCROW</div>
        <h1 style="margin:6px 0 2px;font-size:20px;">Orden ${escapeHtml(order.orderNumber)}</h1>
        <div style="font-size:12px;color:#57534E;">Emitido: ${escapeHtml(order.createdAt)}</div>
      </div>
      <div style="border:1px solid rgba(28,25,23,0.15);padding:6px;border-radius:8px;background:#FFFFFF;">${qrSvg}</div>
    </header>

    <section style="background:#E8F3ED;border:1px solid rgba(4,87,67,0.22);border-radius:12px;padding:12px 14px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;">
      <span style="font-size:12px;color:#045743;font-weight:600;">PIN de entrega Escrow (6 dígitos)</span>
      <strong style="font-family:monospace;font-size:18px;letter-spacing:0.18em;color:#1A1816;">${escapeHtml(pin)}</strong>
    </section>

    <section style="font-size:13px;line-height:1.55;margin-bottom:16px;">
      <div><strong>Titular:</strong> ${escapeHtml(order.customer.fullName)} (${escapeHtml(order.customer.phone)})</div>
      ${
        order.customer.email?.trim()
          ? `<div><strong>Correo:</strong> ${escapeHtml(order.customer.email.trim())}</div>`
          : ''
      }
      <div><strong>Modalidad:</strong> ${escapeHtml(deliveryLabel)}</div>
      <div><strong>Destino / Punto:</strong> ${escapeHtml(order.customer.city)} — ${escapeHtml(order.customer.address)}</div>
      <div><strong>Pago:</strong> ${escapeHtml(formatPaymentMethodLabel(order.customer.paymentMethod))}</div>
    </section>

    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
      <tbody>${itemsRows}</tbody>
    </table>

    <section style="font-size:13px;font-variant-numeric:tabular-nums;">
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;color:#57534E;"><span>Subtotal</span><span>${escapeHtml(formatCOP(order.subtotal))}</span></div>
      ${
        order.discountAmount > 0
          ? `<div style="display:flex;justify-content:space-between;margin-bottom:4px;color:#9E1B32;"><span>Descuentos${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ''}</span><span>-${escapeHtml(formatCOP(order.discountAmount))}</span></div>`
          : ''
      }
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;color:#57534E;"><span>Envío / Recogida</span><span>${order.shippingCost === 0 ? '$0 COP' : escapeHtml(formatCOP(order.shippingCost))}</span></div>
      <div style="display:flex;justify-content:space-between;padding-top:10px;border-top:1px solid rgba(28,25,23,0.14);font-size:16px;font-weight:700;"><span>Total pagado / en custodia</span><span>${escapeHtml(formatCOP(order.total))}</span></div>
    </section>
  </main>
</body>
</html>`;
}

export function downloadOrderReceipt(order: ConfirmedOrder): string {
  const html = buildOrderReceiptHtml(order);
  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `comprobante-${order.orderNumber.toLowerCase()}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  return html;
}
