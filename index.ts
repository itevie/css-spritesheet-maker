import { Jimp, ResizeStrategy } from "jimp";
import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const KRITA_KRA_DIR = "/home/isabella/Pictures/Krita/icons";
const PROCESSING_DIR = "./images";
const OUTPUT_DIR = "./output";
const SPRITE_SIZE = 64;
const SPRITESHEET_WIDTH = 3;
const CSS_RULE_PREFIX = ".dawn-icon";
const TS_TYPE_NAME = "DawnIcon";
const SPRITESHEET_URL = "/images/spritesheet.png";

async function exportKrita(): Promise<string[]> {
  if (!fs.existsSync(KRITA_KRA_DIR)) throw new Error("Invalid krita_kra_dir");

  if (fs.existsSync(PROCESSING_DIR))
    fs.rmSync(PROCESSING_DIR, { recursive: true });
  fs.mkdirSync(PROCESSING_DIR);

  const files = fs.readdirSync(KRITA_KRA_DIR);
  const images: string[] = [];

  for await (const file of files) {
    const kraPath = path.join(KRITA_KRA_DIR, file);
    const pngPath = path.join(PROCESSING_DIR, file.replace(".kra", ".png"));

    execSync(`krita ${kraPath} --export --export-filename=${pngPath}`);
    console.log(`Converted ${file} .kra -> .png`);
    images.push(path.resolve(pngPath));
  }

  return images;
}

async function createSpriteSheet(imagePaths: string[]) {
  // Load all images
  let images = await Promise.all(
    imagePaths.map((imagePath) => Jimp.read(imagePath)),
  );

  await Promise.all(
    images.map((x) =>
      x.resize({
        w: SPRITE_SIZE,
        h: SPRITE_SIZE,
        mode: ResizeStrategy.BICUBIC,
      }),
    ),
  );

  const spriteSheet = new Jimp({
    width: SPRITESHEET_WIDTH * SPRITE_SIZE,
    height: SPRITE_SIZE * Math.ceil(images.length / SPRITESHEET_WIDTH),
  });

  let css: string = "";

  let xOffset = 0;
  let yOffset = 0;
  let spritesSoFar = 0;
  for (const [idx, img] of images.entries()) {
    let file_name = path.basename(imagePaths[idx]).split(".")[0];
    css += `${CSS_RULE_PREFIX}-${file_name} { background: url('${SPRITESHEET_URL}') ${xOffset} ${yOffset}; }`;

    spriteSheet.composite(img, xOffset, yOffset);
    xOffset += img.bitmap.width;
    spritesSoFar++;
    if (spritesSoFar === SPRITESHEET_WIDTH) {
      spritesSoFar = 0;
      xOffset = 0;
      yOffset += SPRITE_SIZE;
    }
  }

  if (fs.existsSync(OUTPUT_DIR)) fs.rmSync(OUTPUT_DIR, { recursive: true });
  fs.mkdirSync(OUTPUT_DIR);

  await spriteSheet.write(path.join(OUTPUT_DIR, "spritesheet.png") as any);
  fs.writeFileSync(path.join(OUTPUT_DIR, "spritesheet.css"), css);
  fs.writeFileSync(
    path.join(OUTPUT_DIR, "icons.d.ts"),
    `export type ${TS_TYPE_NAME} = ${imagePaths.map((x) => `"${path.basename(x).split(".")[0]}"`).join(" | ")};`,
  );
  console.log(`All files have been exported to ${OUTPUT_DIR}`);
}

async function process() {
  let images = await exportKrita();
  await createSpriteSheet(images);
}

process();
