import { registry } from "@web/core/registry";

const pet = (id) => `.fad_pets .fad_pet[data-pet=${id}]`;
const service = () => odoo.__WOWL_DEBUG__.root.env.services.fad_pets;
const pointer = (target, type, x, y) =>
    target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1 }));
const check = (value, message) => {
    if (!value) {
        throw new Error(message);
    }
};
/** Puts the animal in the middle, in front of an element of our own, and points at it. */
const pointAt = (el, tag) => {
    document.querySelector(".fad_test_behind")?.remove();
    const behind = document.createElement(tag);
    behind.className = "fad_test_behind";
    behind.style.cssText = "position: fixed; bottom: 0; left: 0; right: 0; height: 120px; z-index: 5;";
    document.body.append(behind);
    const [animal] = service().world.pets;
    Object.assign(animal, { x: innerWidth / 2, y: 0 });
    animal.go("sit", 30);
    animal.draw();
    const box = el.getBoundingClientRect();
    const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
    pointer(document.body, "pointermove", cx, cy);
    return [cx, cy];
};

registry.category("web_tour.tours").add("fad_pets_tour", {
    steps: () => [
        { content: "Two animals to begin with", trigger: "body:has([data-pet=cat_4]):has([data-pet=golden_retriever])" },
        { trigger: ".fad_pets_toggle", run: "click" },
        { trigger: ".fad_pets_menu [data-animal=cat_4].active", run: "click" },
        { trigger: "body:not(:has([data-pet=cat_4]))" },
        { trigger: ".fad_pets_menu [data-animal=golden_retriever].active", run: "click" },
        { trigger: ".fad_pets_menu [data-animal=akita]:not(.active)", run: "click" },
        { trigger: ".fad_pets_menu [data-size=large]:not(.active)", run: "click" },
        { trigger: ".fad_pets_menu [data-size=large].active" },
        { trigger: ".fad_pets_toggle", run: "click" },
        {
            content: "A click makes it bark",
            trigger: `body:not(:has(.fad_pets_menu)) ${pet("akita")}`,
            run({ anchor }) {
                const [x, y] = pointAt(anchor, "div");
                check(anchor.classList.contains("fad_pet_free"), "The animal cannot be clicked");
                pointer(anchor, "pointerdown", x, y);
                pointer(anchor, "pointerup", x, y);
            },
        },
        { trigger: `${pet("akita")} .fad_pet_bubble:contains(Woof!)` },
        {
            content: "Pick it up and let it fall",
            trigger: pet("akita"),
            run({ anchor }) {
                const [x, y] = pointAt(anchor, "div");
                pointer(anchor, "pointerdown", x, y);
                pointer(document.body, "pointermove", x + 60, y - 200);
                check(anchor.dataset.mode === "held", "The animal is not held");
                check(service().world.pets[0].y > 150, "The animal did not go up");
                pointer(anchor, "pointerup", x + 60, y - 200);
            },
        },
        { trigger: `${pet("akita")}[data-mode=sit]` },
        {
            content: "A button behind the animal still works",
            trigger: pet("akita"),
            run({ anchor }) {
                const [x, y] = pointAt(anchor, "button");
                check(!anchor.classList.contains("fad_pet_free"), "The animal covers a button");
                check(document.elementFromPoint(x, y).className === "fad_test_behind", "The button cannot be clicked");
                document.querySelector(".fad_test_behind").remove();
            },
        },
        {
            content: "It sleeps while nobody is there",
            trigger: pet("akita"),
            run() {
                const { world } = service();
                world.isAway = true;
                world.pets[0].decide();
            },
        },
        { trigger: `${pet("akita")}[data-mode=sleep]` },
    ],
});

registry.category("web_tour.tours").add("fad_pets_saved_tour", {
    steps: () => [
        { trigger: "body:has([data-pet=akita]):not(:has([data-pet=cat_4]))" },
        { trigger: ".fad_pets_toggle", run: "click" },
        { trigger: ".fad_pets_menu [data-size=large].active" },
        { trigger: ".fad_pets_clear", run: "click" },
        { trigger: "body:not(:has(.fad_pet)) .fad_pets_clear:disabled" },
    ],
});
