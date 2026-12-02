/** Add an editable website-origin message to a WhatsApp click-to-chat link. */
export function whatsappLink(baseUrl: string, lang: 'ka' | 'en', message: string) {
  const url = new URL(baseUrl);
  const source = lang === 'ka'
    ? 'გამარჯობა, napertskala.ge-დან გწერთ.'
    : 'Hello, I am contacting you from napertskala.ge.';
  url.searchParams.set('text', `${source}\n${message}`);
  return url.toString();
}