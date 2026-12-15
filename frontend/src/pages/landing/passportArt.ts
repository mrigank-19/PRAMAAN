import coverUrl from "./art/leather.webp";
import spreadUrl from "./art/spread.webp";

async function decode(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export function loadPassportArt() {
  return Promise.all([decode(coverUrl), decode(spreadUrl)]);
}
