const topSlots = [340, 480, 620, 760, 900];
const leftSlots = [275, 351, 427, 503, 579, 655];
const rightSlots = [305, 380, 455, 530];

export const PARKING_LAYOUT = [
  ...topSlots.map((x, index) => ({
    code: `P${String(index + 1).padStart(2, "0")}`,
    referenceCode: `A${index + 1}`,
    x,
    y: 195,
    width: 132,
    height: 72,
  })),
  ...leftSlots.map((y, index) => ({
    code: `P${["06", "08", "10", "12", "16", "17"][index]}`,
    referenceCode: `B${index + 1}`,
    x: 205,
    y,
    width: 132,
    height: 66,
  })),
  ...rightSlots.map((y, index) => ({
    code: `P${String(index * 2 + 7).padStart(2, "0")}`,
    referenceCode: `C${index + 1}`,
    x: 1000,
    y,
    width: 142,
    height: 66,
  })),
  { code: "P18", referenceCode: "C5", x: 1000, y: 620, width: 88, height: 104 },
  { code: "P14", referenceCode: "D1", x: 600, y: 345, width: 210, height: 72 },
  { code: "P15", referenceCode: "D2", x: 600, y: 435, width: 210, height: 72 },
];

export const SLOT_POSITION_BY_CODE = new Map(
  PARKING_LAYOUT.map((position) => [position.code, position]),
);

export const PARKING_MAP_VIEWBOX = "0 0 1200 760";
