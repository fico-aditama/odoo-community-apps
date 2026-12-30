import { _t } from "@web/core/l10n/translation";
import { CELL, MOVES, sheet } from "./animals";

const GRAVITY = 1900; // pixels per second, twice
const WALK = { cat: 13, dog: 17 }; // pixels of the drawing per second
const RUN = { cat: 48, dog: 56 };
const REST = ["idle", "sit", "lick", "groom", "itch", "sleep"];

const between = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export class Pet {
    constructor(animal, scale, world) {
        this.animal = animal;
        this.world = world;
        this.el = document.createElement("div");
        this.el.className = "fad_pet";
        this.el.dataset.pet = animal.id;
        this.sprite = document.createElement("div");
        this.sprite.className = "fad_pet_sprite";
        this.sprite.style.backgroundImage = `url(${sheet(animal.id)})`;
        this.el.append(this.sprite);
        this.setScale(scale);
        this.x = between(0.15, 0.85) * innerWidth;
        this.y = 0;
        this.vx = this.vy = 0;
        this.face = Math.random() < 0.5 ? -1 : 1;
        this.go("idle", between(1, 4));
    }

    setScale(scale) {
        this.scale = scale;
        this.width = this.animal.width * scale;
        this.height = this.animal.height * scale;
        const { style } = this.el;
        style.width = `${this.width}px`;
        style.height = `${this.height}px`;
        Object.assign(this.sprite.style, {
            width: `${CELL.width * scale}px`,
            height: `${CELL.height * scale}px`,
            marginLeft: `${(CELL.width * scale) / -2}px`,
            backgroundSize: `${CELL.width * 13 * scale}px auto`,
        });
    }

    get isMoving() {
        return ["walk", "run", "held", "fall"].includes(this.mode);
    }

    get left() {
        return this.width / 2;
    }

    get right() {
        return Math.max(this.left, innerWidth - this.width / 2);
    }

    /** `mode`: what it does; the drawing of the same name, or the closest one. */
    go(mode, seconds, options = {}) {
        this.mode = mode;
        this.remaining = seconds;
        this.goal = options.goal;
        this.next = options.next;
        this.move = { held: "itch", fall: "run" }[mode] || mode;
        if (!this.animal.frames[this.move]) {
            this.move = mode === "held" ? "idle" : "lick";
        }
        this.clock = 0;
        this.el.dataset.mode = mode;
    }

    goTo(goal, mode = "walk", next) {
        goal = clamp(goal, this.left, this.right);
        this.go(mode, 40, { goal, next });
    }

    say(text, seconds = 1.6) {
        this.bubble?.remove();
        clearTimeout(this.bubbleTimer);
        this.bubble = document.createElement("span");
        this.bubble.className = "fad_pet_bubble";
        this.bubble.textContent = text;
        this.el.append(this.bubble);
        this.bubbleTimer = setTimeout(() => this.bubble.remove(), seconds * 1000);
    }

    talk() {
        this.say(this.animal.kind === "cat" ? _t("Meow!") : _t("Woof!"));
        this.go("talk", 1.3);
    }

    celebrate() {
        if (["held", "fall"].includes(this.mode)) {
            return;
        }
        this.say("❤", 3);
        const away = this.x > innerWidth / 2 ? -1 : 1;
        const far = this.x + away * Math.min(420, innerWidth * 0.4);
        this.goTo(far, "run", () => this.goTo(far - away * 300, "run", () => this.talk()));
    }

    drop(vx, vy) {
        this.vx = clamp(vx, -1400, 1400);
        this.vy = clamp(vy, -1400, 1400);
        this.go("fall", 60);
    }

    decide() {
        if (this.world.isAway) {
            return this.mode === "sleep" ? this.go("sleep", 5) : this.rest();
        }
        if (this.mode === "sleep") {
            return this.go("stretch", 2);
        }
        if (this.world.isCalm) {
            return this.go(this.mode === "sit" ? "lick" : "sit", between(8, 20));
        }
        const chance = Math.random();
        if (chance < 0.45) {
            return this.goTo(between(this.left, this.right));
        }
        if (chance < 0.52) {
            const other = this.world.pets.find(
                (pet) => pet !== this && REST.includes(pet.mode) && pet.mode !== "sleep"
            );
            if (other) {
                return this.chase(other);
            }
        }
        if (chance < 0.6) {
            return this.rest();
        }
        this.go(["idle", "sit", "lick", "groom", "itch", "stretch"][Math.floor(between(0, 6))], between(3, 8));
    }

    rest() {
        this.go("lie", 1.2, { next: () => this.go("sleep", between(8, 25)) });
    }

    chase(other) {
        const away = other.x >= this.x ? 1 : -1;
        const goal = away > 0 ? other.right : other.left;
        other.goTo(goal, "run", () => other.talk());
        this.goTo(goal - away * (this.width + other.width) * 0.7, "run");
    }

    /** Someone touched the mouse or the keyboard again. */
    wake() {
        if (this.mode === "sleep" && this.remaining > 2) {
            this.remaining = between(0.2, 2);
        }
    }

    step(seconds) {
        this.remaining -= seconds;
        this.clock += seconds;
        if (this.mode === "walk" || this.mode === "run") {
            const gap = clamp(this.goal, this.left, this.right) - this.x;
            const speed = (this.mode === "run" ? RUN : WALK)[this.animal.kind] * this.scale * seconds;
            this.face = Math.sign(gap) || this.face;
            this.x += this.face * Math.min(Math.abs(gap), speed);
            if (Math.abs(gap) <= speed) {
                this.remaining = 0;
            }
        } else if (this.mode === "fall") {
            this.vy -= GRAVITY * seconds;
            this.x += this.vx * seconds;
            this.y += this.vy * seconds;
            if (this.x < this.left || this.x > this.right) {
                this.x = clamp(this.x, this.left, this.right);
                this.vx *= -0.5;
            }
            if (this.y <= 0) {
                this.y = 0;
                this.vx *= 0.5;
                this.vy = this.vy < -500 ? this.vy * -0.3 : 0;
                if (!this.vy) {
                    this.go("sit", 1.5);
                }
            }
        }
        if (this.remaining <= 0 && this.mode !== "held") {
            const { next } = this;
            this.next = undefined;
            next ? next() : this.decide();
        }
        if (!["held", "fall"].includes(this.mode)) {
            this.x = clamp(this.x, this.left, this.right);
        }
        this.draw();
    }

    draw() {
        const { row, fps, once } = MOVES[this.move];
        const count = this.animal.frames[this.move];
        const picture = Math.floor(this.clock * fps);
        const column = once ? Math.min(picture, count - 1) : picture % count;
        this.el.style.transform = `translate(${Math.round(this.x - this.width / 2)}px, ${-Math.round(this.y)}px)`;
        this.sprite.style.backgroundPosition = `${-column * CELL.width * this.scale}px ${-row * CELL.height * this.scale}px`;
        this.sprite.style.transform = this.face < 0 ? "scaleX(-1)" : "";
    }

    remove() {
        clearTimeout(this.bubbleTimer);
        this.el.remove();
    }
}
