export function foldTableName(text: string) { return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
