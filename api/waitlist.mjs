// Ajoute un e-mail à la liste d'attente (contacts Resend). L'adresse n'est jamais écrite dans les journaux.
// shortcut: pas de limite par adresse IP ici, ajouter la règle « Rate limiting » du pare-feu Vercel si des robots s'inscrivent
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;

const reply = (status) => Response.json({ ok: status === 200 }, { status });

const resend = (path, body) =>
  fetch(`https://api.resend.com${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_WAITLIST_KEY}`,
      'Content-Type': 'application/json',
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });

export async function POST(request) {
  // JSON obligatoire : un autre site ne peut pas l'envoyer depuis le navigateur d'un visiteur
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply(415);

  const data = await request.json().catch(() => null);
  // Champ invisible rempli : c'est un robot, on ne lui dit pas qu'il est repéré
  if (data?.site) return reply(200);

  const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL.test(email)) return reply(400);

  const segment = process.env.RESEND_WAITLIST_SEGMENT;
  if (!process.env.RESEND_WAITLIST_KEY || !segment) {
    console.error('Liste d’attente : RESEND_WAITLIST_KEY ou RESEND_WAITLIST_SEGMENT manquante');
    return reply(500);
  }

  try {
    const created = await resend('/contacts', { email, segments: [{ id: segment }] });
    if (created.ok) return reply(200);
    // Contact déjà connu de Resend : il suffit de l'ajouter à la liste
    const added = await resend(`/contacts/${encodeURIComponent(email)}/segments/${segment}`);
    if (added.ok) return reply(200);
    console.error('Liste d’attente, refus de Resend :', created.status, added.status);
  } catch (error) {
    console.error('Liste d’attente, Resend injoignable :', error.name);
  }
  return reply(502);
}
