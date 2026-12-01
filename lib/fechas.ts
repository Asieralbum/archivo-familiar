export const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

export const ANIO_MINIMO = 1800;
export const ANIO_MAXIMO = 2100;

export type FechaParcial = {
  anio: number | null;
  mes: number | null;
  dia: number | null;
};

export function capitalizar(texto: string): string {
  if (!texto) return texto;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function bisiesto(anio: number): boolean {
  return (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
}

function diasDelMes(mes: number, anio: number | null): number {
  if (mes === 2) {
    if (anio === null) return 29;
    return bisiesto(anio) ? 29 : 28;
  }
  if (mes === 4 || mes === 6 || mes === 9 || mes === 11) return 30;
  return 31;
}

/** Cualquiera de los tres puede faltar. Si están mes y día, el día tiene que existir. */
export function fechaParcialValida(fecha: FechaParcial): boolean {
  const { anio, mes, dia } = fecha;
  if (anio !== null && (anio < ANIO_MINIMO || anio > ANIO_MAXIMO)) return false;
  if (mes !== null && (mes < 1 || mes > 12)) return false;
  if (dia !== null && (dia < 1 || dia > 31)) return false;
  if (mes !== null && dia !== null && dia > diasDelMes(mes, anio)) return false;
  return true;
}

export function textoDeFecha(fecha: FechaParcial): string | null {
  if (fecha.anio === null && fecha.mes === null && fecha.dia === null) return null;
  return formatearFecha(fecha);
}

export function formatearFecha(fecha: FechaParcial): string {
  const { anio, mes, dia } = fecha;
  const nombreMes = mes && mes >= 1 && mes <= 12 ? MESES[mes - 1] : null;
  if (dia && nombreMes && anio) return `${dia} de ${nombreMes} de ${anio}`;
  if (nombreMes && anio) return `${nombreMes} de ${anio}`;
  if (dia && nombreMes) return `${dia} de ${nombreMes}`;
  if (anio) return String(anio);
  if (nombreMes) return nombreMes;
  if (dia) return `día ${dia}`;
  return "Fecha desconocida";
}

export function formatearDiaDeArchivo(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Madrid",
  }).format(fecha);
}

export function fechaDesdeTextoExif(texto: string): FechaParcial | null {
  const coincidencia = texto.match(/(\d{4}):(\d{2}):(\d{2})/);
  if (!coincidencia) return null;
  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);
  const fecha: FechaParcial = {
    anio: anio > 0 ? anio : null,
    mes: mes > 0 ? mes : null,
    dia: dia > 0 ? dia : null,
  };
  return fechaParcialValida(fecha) ? fecha : null;
}
