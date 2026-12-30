import { _t } from "@web/core/l10n/translation";

export const CELL = { width: 72, height: 36 };

/** Rows of a sheet, in order. `fps`: pictures a second. */
export const MOVES = {
    idle: { row: 0, fps: 7 },
    walk: { row: 1, fps: 10 },
    run: { row: 2, fps: 14 },
    talk: { row: 3, fps: 6 },
    sit: { row: 4, fps: 1 },
    lie: { row: 5, fps: 7, once: true },
    sleep: { row: 6, fps: 1 },
    lick: { row: 7, fps: 5 },
    groom: { row: 8, fps: 5 },
    itch: { row: 9, fps: 7 },
    stretch: { row: 10, fps: 7, once: true },
};

const CAT = { idle: 10, walk: 8, run: 8, talk: 4, sit: 1, lie: 8, sleep: 1, lick: 5, groom: 5, itch: 2, stretch: 13 };
const DOG = { idle: 10, walk: 8, run: 8, talk: 3, sit: 1, lie: 7, sleep: 1, lick: 4, groom: 4, itch: 2, stretch: 10 };

const cat = (id, label, width = 21, height = 14, frames = CAT) => ({ id, label, kind: "cat", width, height, frames });
const dog = (id, label, width, height) => ({ id, label, kind: "dog", width, height, frames: DOG });

/** `width` and `height`: the animal itself, standing, in pixels of the drawing. */
export const ANIMALS = [
    cat("cat_1", _t("Orange Cat")),
    cat("cat_2", _t("Black Cat")),
    // This one was drawn without scratching.
    cat("cat_3", _t("Siamese"), 21, 14, { ...CAT, itch: 0 }),
    cat("cat_4", _t("Grey Cat"), 22, 16),
    cat("cat_5", _t("White Cat"), 21, 16),
    cat("cat_6", _t("Tabby Cat")),
    dog("golden_retriever", _t("Golden Retriever"), 33, 22),
    dog("akita", _t("Akita"), 20, 15),
    dog("great_dane", _t("Great Dane"), 40, 34),
    dog("schnauzer", _t("Schnauzer"), 28, 23),
    dog("saint_bernard", _t("Saint Bernard"), 44, 29),
    dog("siberian_husky", _t("Siberian Husky"), 34, 24),
];

export const sheet = (id) => `/fad_pets/static/img/${id}.png`;
