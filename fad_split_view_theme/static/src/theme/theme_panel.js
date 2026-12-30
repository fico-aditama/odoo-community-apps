import { Component, onWillUnmount, useExternalListener, useState } from "@odoo/owl";
import { browser } from "@web/core/browser/browser";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { useService } from "@web/core/utils/hooks";
import { FONTS, useThemeSettings } from "./theme_service";

const BRANDS = [
    "#0b6e63", "#2f5d9b", "#43418f", "#7a3e6d",
    "#a8452f", "#85600f", "#3d6b35", "#37474f",
];

class FadThemePanel extends Component {
    static template = "fad_split_view_theme.ThemePanel";
    static props = {};

    setup() {
        this.theme = useService("fad_split_view_theme");
        this.settings = useThemeSettings();
        this.fonts = FONTS;
        this.brands = BRANDS;
        this.isSystem = user.isSystem;
        this.state = useState({
            brandColor: this.settings.brand_color,
            forEveryone: false,
            isSaving: false,
        });
        useExternalListener(window, "keydown", (ev) => {
            if (ev.key === "Escape") {
                this.theme.cancel();
            }
        });
        document.body.classList.add("fad_panel_open");
        onWillUnmount(() => document.body.classList.remove("fad_panel_open"));
    }

    set(name, value) {
        this.theme.set({ [name]: value });
    }

    async openLogin() {
        this.theme.cancel();
        await this.env.services.action.doAction("fad_split_view_theme.action_login_page");
    }

    onScaleInput(ev) {
        this.set("text_scale", parseInt(ev.target.value, 10));
    }

    async save() {
        this.state.isSaving = true;
        try {
            if (await this.theme.save(this.state)) {
                browser.location.reload();
            }
        } finally {
            this.state.isSaving = false;
        }
    }
}

export class FadThemePanelContainer extends Component {
    static template = "fad_split_view_theme.ThemePanelContainer";
    static components = { FadThemePanel };
    static props = {};

    setup() {
        this.panel = useState(useService("fad_split_view_theme").panel);
    }
}

registry
    .category("main_components")
    .add("fad_split_view_theme.theme_panel", { Component: FadThemePanelContainer });
