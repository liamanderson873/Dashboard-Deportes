/** Letters that do not come apart into a plain one and its accent. */
const PLAIN: Record<string, string> = { ø: "o", ł: "l", đ: "d", ð: "d", ı: "i", ß: "ss", æ: "ae", œ: "oe", þ: "th" };

export function foldTableName(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[øłđðıßæœþ]/g, (letter) => PLAIN[letter]);
}
