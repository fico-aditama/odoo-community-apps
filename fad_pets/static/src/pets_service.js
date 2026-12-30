import { reactive } from "@odoo/owl";
import { browser } from "@web/core/browser/browser";
import { rpcBus } from "@web/core/network/rpc";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { ANIMALS } from "./animals";
import { Pet } from "./pet";

const SCALES = { small: 1.5, medium: 2, large: 3 };
const AWAY_AFTER = 120000;
const CONTROLS = "a, button, input, select, textarea, label, [contenteditable=true], [role=button], .fad_pet_keep_clear";
/** Buttons worth a little party. */
const GOOD_NEWS = { "sale.order": ["action_confirm"], "crm.lead": ["action_set_won", "action_set_won_rainbowman"] };

export const petsService = {
    dependencies: ["ui"],
    start(env, { ui }) {
        const names = (user.settings?.fad_pets || "").split(",");
        const state = reactive({
            chosen: ANIMALS.filter(({ id }) => names.includes(id)).map(({ id }) => id),
            size: user.settings?.fad_pets_size || "medium",
        });
        const calm = browser.matchMedia("(prefers-reduced-motion: reduce)");
        const world = {
            pets: [],
            isAway: false,
            get isCalm() {
                return calm.matches;
            },
        };
        const layer = document.createElement("div");
        layer.className = "fad_pets d-print-none";
        layer.setAttribute("aria-hidden", "true");
        let timer, awayTimer, before, held;

        // The clock: smooth while an animal moves, slow while they rest, stopped when nobody can see them.

        function plan() {
            browser.clearTimeout(timer);
            if (!world.pets.length || document.hidden) {
                before = undefined;
                return;
            }
            const wait = world.pets.some((pet) => pet.isMoving) ? 33 : world.pets.every((pet) => pet.mode === "sleep") ? 500 : 125;
            timer = browser.setTimeout(tick, wait);
        }

        function tick() {
            const now = performance.now();
            const seconds = Math.min(0.5, (now - (before ?? now)) / 1000);
            before = now;
            for (const pet of world.pets) {
                pet.step(pet.mode === "fall" ? Math.min(seconds, 0.05) : seconds);
            }
            plan();
        }

        function sync() {
            const chosen = ui.isSmall ? [] : state.chosen;
            for (const pet of world.pets.filter(({ animal }) => !chosen.includes(animal.id))) {
                pet.remove();
            }
            world.pets = world.pets.filter(({ animal }) => chosen.includes(animal.id));
            for (const pet of world.pets) {
                pet.setScale(SCALES[state.size]);
            }
            for (const animal of ANIMALS) {
                if (chosen.includes(animal.id) && !world.pets.some((pet) => pet.animal === animal)) {
                    const pet = new Pet(animal, SCALES[state.size], world);
                    world.pets.push(pet);
                    layer.append(pet.el);
                    pet.draw();
                }
            }
            plan();
        }

        // The mouse goes through the animals, except where there is nothing to click behind them.

        function isFree(pet, x, y) {
            const behind = document.elementsFromPoint(x, y).find((el) => !layer.contains(el));
            return !behind?.closest(CONTROLS) && !behind?.closest(".o-overlay-item, .modal, .o-dropdown--menu");
        }

        function onPointerMove({ clientX: x, clientY: y }) {
            onActivity();
            if (held) {
                return carry(x, y);
            }
            for (const pet of world.pets) {
                const { left, right, top, bottom } = pet.el.getBoundingClientRect();
                const isOver = x >= left && x <= right && y >= top && y <= bottom;
                pet.el.classList.toggle("fad_pet_free", isOver && isFree(pet, x, y));
            }
        }

        function onPointerDown(ev) {
            const pet = world.pets.find(({ el }) => el.contains(ev.target));
            if (!pet || ev.button) {
                return;
            }
            ev.preventDefault();
            pet.el.setPointerCapture(ev.pointerId);
            held = { pet, x: ev.clientX, y: ev.clientY, dx: pet.x - ev.clientX, dy: pet.y + ev.clientY, trail: [], isUp: false };
        }

        function carry(x, y) {
            const { pet } = held;
            if (!held.isUp && Math.hypot(x - held.x, y - held.y) < 6) {
                return;
            }
            if (!held.isUp) {
                held.isUp = true;
                pet.go("held", 0);
                plan();
            }
            pet.x = x + held.dx;
            pet.y = Math.max(0, held.dy - y);
            held.trail = [...held.trail.slice(-4), { t: performance.now(), x: pet.x, y: pet.y }];
            pet.draw();
        }

        function onPointerUp() {
            if (!held) {
                return;
            }
            const { pet, trail, isUp } = held;
            held = undefined;
            if (!isUp) {
                pet.talk();
            } else {
                const [first, last] = [trail[0], trail.at(-1)];
                const seconds = (last.t - first.t) / 1000;
                const isThrown = seconds > 0 && performance.now() - last.t < 80;
                pet.drop(isThrown ? (last.x - first.x) / seconds : 0, isThrown ? (last.y - first.y) / seconds : 0);
            }
            plan();
        }

        let lastActivity = 0;
        function onActivity() {
            const now = Date.now();
            if (now - lastActivity < 1000) {
                return;
            }
            lastActivity = now;
            if (world.isAway) {
                world.isAway = false;
                world.pets.forEach((pet) => pet.wake());
            }
            browser.clearTimeout(awayTimer);
            awayTimer = browser.setTimeout(() => (world.isAway = true), AWAY_AFTER);
        }

        // One after the other: with quick clicks, an older choice could otherwise be saved last.
        let saving = Promise.resolve();
        function save(key, value) {
            sync();
            const saved = saving.then(() => user.setUserSettings(key, value));
            saving = saved.catch(() => {});
            return saved;
        }

        document.addEventListener("pointermove", onPointerMove, { passive: true });
        document.addEventListener("keydown", onActivity, { passive: true });
        document.addEventListener("visibilitychange", plan);
        layer.addEventListener("pointerdown", onPointerDown);
        layer.addEventListener("pointerup", onPointerUp);
        layer.addEventListener("pointercancel", onPointerUp);
        browser.addEventListener("resize", sync);
        rpcBus.addEventListener("RPC:RESPONSE", ({ detail }) => {
            const { model, method } = detail.data?.params || {};
            if (!detail.error && GOOD_NEWS[model]?.includes(method)) {
                world.pets.forEach((pet) => pet.celebrate());
                plan();
            }
        });
        document.body.append(layer);
        onActivity();
        sync();

        return {
            state,
            world,
            toggle(id) {
                state.chosen = state.chosen.includes(id) ? state.chosen.filter((name) => name !== id) : [...state.chosen, id];
                return save("fad_pets", state.chosen.join(","));
            },
            clear() {
                state.chosen = [];
                return save("fad_pets", "");
            },
            setSize(size) {
                state.size = size;
                return save("fad_pets_size", size);
            },
        };
    },
};

registry.category("services").add("fad_pets", petsService);
