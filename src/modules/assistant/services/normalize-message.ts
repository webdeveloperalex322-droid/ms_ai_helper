/** One spelling for questions that differ only in case, "ё", spacing or punctuation (spec 020). */
export function normalizeMessage(message: string): string {
  return message
    .normalize('NFC')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/(\d)[.,](?=\d)/g, '$1.')
    .replace(/(?!(?<=\d)\.(?=\d))[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
