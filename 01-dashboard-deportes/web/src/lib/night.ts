export const NIGHT_KEY = "marcador.night.v2";
/** The server sends the page dark. This runs before the first paint, so whoever chose the light one never sees it change. */
export const NIGHT_SCRIPT = `try{if(localStorage.getItem("${NIGHT_KEY}")==="0")delete document.documentElement.dataset.night}catch{}`;
