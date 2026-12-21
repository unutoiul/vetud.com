// Unit tests only (see jest.config.js): the shop never sends Amboss payments, so nothing calls this.
const unavailable = () => {
  throw new Error("nostr-tools is not loaded in unit tests; Amboss sends are not used by the shop.")
}

module.exports = { nip44: { v2: { encrypt: unavailable, decrypt: unavailable } } }
