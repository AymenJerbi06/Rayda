// Online payment, behind one small interface so the provider can change (Konnect today; Flouci, Paymee or ClicToPay
// would each be another adapter with the same two methods):
//   create({ amount, orderId, description, client, webhookUrl, successUrl, failUrl, lifespanMinutes }) → { payUrl, ref }
//   verify(ref) → { paid, amount, raw }
// The webhook never trusts what it is told: it asks the provider again with verify().

// Konnect (https://docs.konnect.network): POST /payments/init-payment and GET /payments/:id, with the x-api-key header.
// Amounts are in millimes. The base URL and keys come from Base44 secrets: KONNECT_API_URL, KONNECT_API_KEY,
// KONNECT_WALLET_ID (sandbox first, then production once Konnect approves the account).
export function konnect({ apiUrl, apiKey, walletId, fetchImpl = fetch }) {
  const call = async (path, init = {}) => {
    const res = await fetchImpl(apiUrl.replace(/\/$/, '') + path, Object.assign({}, init, {
      headers: Object.assign({ 'x-api-key': apiKey, 'Content-Type': 'application/json' }, init.headers || {})
    }));
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error('Konnect ' + res.status + ': ' + (body.errors ? JSON.stringify(body.errors) : res.statusText));
    return body;
  };
  return {
    name: 'konnect',
    async create({ amount, orderId, description, client = {}, webhookUrl, successUrl, failUrl, lifespanMinutes = 15 }) {
      const [firstName, ...rest] = String(client.name || '').trim().split(/\s+/);
      const body = await call('/payments/init-payment', {
        method: 'POST',
        body: JSON.stringify({
          receiverWalletId: walletId, token: 'TND', amount: Math.round(amount * 1000), type: 'immediate',
          description, acceptedPaymentMethods: ['wallet', 'bank_card', 'e-DINAR'], lifespan: lifespanMinutes,
          checkoutForm: false, addPaymentFeesToAmount: false,
          firstName: firstName || undefined, lastName: rest.join(' ') || undefined,
          phoneNumber: client.phone || undefined, email: client.email || undefined,
          orderId, webhook: webhookUrl, successUrl, failUrl, theme: 'light'
        })
      });
      return { payUrl: body.payUrl, ref: body.paymentRef };
    },
    async verify(ref) {
      const { payment = {} } = await call('/payments/' + encodeURIComponent(ref));
      const okTransaction = (payment.transactions || []).some(t => t.status === 'success');
      const paid = payment.status === 'completed' && okTransaction;
      return { paid, amount: (payment.amount || 0) / 1000, orderId: payment.orderId, raw: { status: payment.status } };
    }
  };
}

// The stand-in used until Konnect approves the account: the site's own demo payment step, as today.
export function demoPayment(siteUrl) {
  return {
    name: 'demo',
    async create({ orderId }) { return { payUrl: siteUrl + '/coaching/paiement/?r=' + encodeURIComponent(orderId), ref: 'demo-' + orderId }; },
    async verify(ref) { return { paid: false, amount: 0, raw: { demo: true, ref } }; }
  };
}

// A parameter of the webhook's address. Read from the address as written: our webhook address already carries its key
// (?k=…), and a provider that adds its own part with a second « ? » instead of « & » must still be understood.
export function webhookParam(url, ...names) {
  for (const name of names) {
    const found = String(url).match(new RegExp('[?&]' + name + '=([^&?#]*)'));
    if (found && found[1]) { try { return decodeURIComponent(found[1].replace(/\+/g, ' ')); } catch { return found[1]; } }
  }
  return '';
}
// The payment reference in Konnect's webhook call. Its docs say the webhook is a GET to our URL; the parameter's
// name is checked against the sandbox before going live, so the usual spellings are all accepted.
export function webhookRef(url) {
  return webhookParam(url, 'payment_ref', 'paymentRef', 'payment_id', 'ref');
}
