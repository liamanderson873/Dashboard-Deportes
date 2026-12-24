export const NIGHT_KEY = "marcador.night.v1";
/** Runs before the first paint so a saved night never flashes white. */
export const NIGHT_SCRIPT = `try{if(localStorage.getItem("${NIGHT_KEY}")==="1")document.documentElement.dataset.night=""}catch{}`;
