/**
 * Efectos de sonido sintéticos tipo ruleta/casino usando Web Audio API.
 * No requiere archivos externos (compatible con CSP estricta) y falla
 * en silencio en entornos sin audio (tests JSDOM o autoplay bloqueado).
 */

let contextoAudio = null;

function obtenerContexto() {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!contextoAudio || contextoAudio.state === "closed") {
      contextoAudio = new Ctor();
    }
    if (contextoAudio.state === "suspended") {
      contextoAudio.resume().catch(() => {});
    }
    return contextoAudio;
  } catch {
    return null;
  }
}

function tocarTono({
  tipo = "triangle",
  freqInicio,
  freqFin,
  duracion = 0.05,
  ganancia = 0.08,
  retraso = 0,
}) {
  const ctx = obtenerContexto();
  if (!ctx) return;

  try {
    const inicio = ctx.currentTime + retraso;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = tipo;
    osc.frequency.setValueAtTime(freqInicio, inicio);
    if (freqFin && freqFin !== freqInicio) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqFin), inicio + duracion);
    }

    amp.gain.setValueAtTime(0.0001, inicio);
    amp.gain.linearRampToValueAtTime(ganancia, inicio + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);

    osc.connect(amp);
    amp.connect(ctx.destination);

    osc.start(inicio);
    osc.stop(inicio + duracion + 0.01);
  } catch {
    // Entornos sin soporte completo de audio no deben romper la UI.
  }
}

/**
 * Clic corto tipo clavija de ruleta al pasar por cada casilla.
 */
export function sonarTickRuleta(factor = 1) {
  const freq = 820 + Math.round(240 * Math.min(1, Math.max(0, factor)));
  tocarTono({
    tipo: "triangle",
    freqInicio: freq,
    freqFin: 340,
    duracion: 0.032,
    ganancia: 0.075,
  });
}

/**
 * Golpe metálico ascendente al fijar la línea de un jugador en Rotacao.
 */
const NOTAS_BLOQUEO = [523.25, 587.33, 659.25, 783.99, 880.0];

export function sonarBloqueoLinea(indice = 0) {
  const freq = NOTAS_BLOQUEO[indice % NOTAS_BLOQUEO.length];
  tocarTono({
    tipo: "triangle",
    freqInicio: freq,
    freqFin: freq * 1.02,
    duracion: 0.11,
    ganancia: 0.095,
  });
  tocarTono({
    tipo: "sine",
    freqInicio: freq * 2,
    freqFin: freq * 2,
    duracion: 0.08,
    ganancia: 0.035,
  });
}

/**
 * Arpegio brillante de premio al revelar el campeón o completar la asignación.
 */
const ARPEGIO_JACKPOT = [523.25, 659.25, 783.99, 1046.5];

export function sonarJackpot() {
  ARPEGIO_JACKPOT.forEach((freq, i) => {
    const esUltima = i === ARPEGIO_JACKPOT.length - 1;
    tocarTono({
      tipo: "triangle",
      freqInicio: freq,
      freqFin: freq,
      duracion: esUltima ? 0.34 : 0.15,
      ganancia: esUltima ? 0.11 : 0.085,
      retraso: i * 0.06,
    });
    if (esUltima) {
      tocarTono({
        tipo: "sine",
        freqInicio: freq * 1.5,
        freqFin: freq * 1.5,
        duracion: 0.28,
        ganancia: 0.04,
        retraso: i * 0.06,
      });
    }
  });
}

/**
 * Programa una secuencia de ticks desacelerando durante la ruleta de campeones.
 * Devuelve una función de cancelación para limpiar los timers al cerrar o reiniciar.
 */
export function programarTicksRuleta(duracionMs, alTick = sonarTickRuleta) {
  const timers = [];
  let transcurrido = 40;
  let paso = 0;

  while (transcurrido < duracionMs - 90) {
    const progreso = Math.min(1, transcurrido / duracionMs);
    const tiempo = Math.round(transcurrido);
    const velocidad = 1 - progreso;
    const id = setTimeout(() => {
      alTick(velocidad);
    }, tiempo);
    timers.push(id);

    // Desaceleración progresiva emulando fricción de ruleta (de ~48ms a ~260ms)
    const intervalo = 48 + Math.pow(progreso, 2.15) * 215 + (paso % 2) * 4;
    transcurrido += intervalo;
    paso += 1;
  }

  return () => {
    timers.forEach((id) => clearTimeout(id));
  };
}
