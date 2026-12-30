import { Component, useState } from "@odoo/owl";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { ANIMALS, sheet } from "./animals";

export class FadPetsMenu extends Component {
    static template = "fad_pets.Menu";
    static components = { Dropdown };
    static props = {};

    setup() {
        this.pets = useService("fad_pets");
        this.state = useState(this.pets.state);
        this.ui = useState(useService("ui"));
        this.animals = ANIMALS;
        this.sizes = [
            ["small", _t("Small")],
            ["medium", _t("Medium")],
            ["large", _t("Large")],
        ];
    }

    picture(id) {
        return `background-image: url(${sheet(id)})`;
    }
}

registry.category("systray").add("fad_pets.Menu", { Component: FadPetsMenu }, { sequence: 30 });
