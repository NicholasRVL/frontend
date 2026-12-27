const topSlots = [340, 480, 620, 760, 900];
const leftSlots = [275, 350, 425, 500, 575, 650];
const rightSlots = [275, 350, 425, 500, 575];

export const PARKING_LAYOUT = [
  ...topSlots.map((x, index) => ({
    code: `P${String(index + 1).padStart(2, "0")}`,
    x,
    y: 195,
    width: 132,
    height: 72,
  })),
  ...leftSlots.map((y, index) => ({
    code: `P${["06", "08", "10", "12", "16", "17"][index]}`,
    x: 205,
    y,
    width: 132,
    height: 66,
  })),
  ...rightSlots.map((y, index) => ({
    code: ["P07", "P09", "P11", "P13", "P18"][index],
    x: 995,
    y,
    width: 132,
    height: 66,
  })),
  { code: "P14", x: 520, y: 410, width: 132, height: 72 },
  { code: "P15", x: 680, y: 410, width: 132, height: 72 },
];

export const SLOT_POSITION_BY_CODE = new Map(
  PARKING_LAYOUT.map((position) => [position.code, position]),
);

export const SLOT_DISPLAY_CODE_BY_LEGACY_CODE = new Map([
  ["P01", "PA1"],
  ["P02", "PA2"],
  ["P03", "PA3"],
  ["P04", "PA4"],
  ["P05", "PA5"],
  ["P06", "PB1"],
  ["P07", "PC1"],
  ["P08", "PB2"],
  ["P09", "PC2"],
  ["P10", "PB3"],
  ["P11", "PC3"],
  ["P12", "PB4"],
  ["P13", "PC4"],
  ["P14", "PD1"],
  ["P15", "PD2"],
  ["P16", "PB5"],
  ["P17", "PB6"],
  ["P18", "PC5"],
]);

export function formatSlotCode(code) {
  const normalized = String(code ?? "").toUpperCase();
  return SLOT_DISPLAY_CODE_BY_LEGACY_CODE.get(normalized) ?? normalized;
}

export const PARKING_MAP_VIEWBOX = "0 0 1200 760";
