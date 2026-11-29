// Acknowledging a tap never grants a publication claim or starts a send.
export async function preparePublicationClaim({acknowledge,claim}) {
  try { await acknowledge(); } catch { /* expired spinner must not change the decision */ }
  return claim();
}
