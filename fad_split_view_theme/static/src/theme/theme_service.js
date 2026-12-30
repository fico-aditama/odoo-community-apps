import { reactive, useState } from "@odoo/owl";
import { browser } from "@web/core/browser/browser";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { session } from "@web/session";

/** `css` empty: the font of the device. */
export const FONTS = [
    { id: "inter", label: "Inter", css: '"Fad Inter"' },
    { id: "jakarta", label: "Plus Jakarta Sans", css: '"Plus Jakarta Sans"' },
    { id: "nunito", label: "Nunito", css: '"Nunito"' },
    { id: "opensans", label: "Open Sans", css: '"Open Sans"' },
    { id: "roboto", label: "Roboto", css: '"Fad Roboto"' },
    { id: "device", label: "System", css: "system-ui" },
];
const TEXT_SCALES = { small: 92, normal: 100, large: 110 };
const DEFAULTS = {
    menu_mode: "sidebar",
    chatter: "beside",
    font: "inter",
    text_size: "normal",
    text_scale: 100,
    leave_mode: "save",
    pdf_mode: "download",
    show_tabs: true,
    show_filters: true,
    show_recent: true,
};

export const themeService = {
    dependencies: ["orm"],
    start(env, { orm }) {
        let saved = { ...DEFAULTS, ...session.fad_split_view_theme };
        const settings = reactive({ ...saved });
        const panel = reactive({ isOpen: false });

        function apply() {
            const font = FONTS.find((f) => f.id === settings.font) || FONTS[0];
            const scale =
                settings.text_size === "custom"
                    ? settings.text_scale
                    : TEXT_SCALES[settings.text_size];
            const { style } = document.documentElement;
            style.setProperty("--fad-font", font.css);
            style.fontSize = scale === 100 ? "" : `${scale}%`;
            document.body.classList.toggle("fad_menu_home", settings.menu_mode === "home");
        }

        function set(values) {
            const chatterMoves = values.chatter && values.chatter !== settings.chatter;
            Object.assign(settings, values);
            apply();
            if (chatterMoves || values.text_size || values.text_scale) {
                // Forms and tables measure the window again.
                browser.dispatchEvent(new Event("resize"));
            }
        }

        apply();
        return {
            settings,
            panel,
            set,
            openPanel() {
                panel.isOpen = true;
            },
            cancel() {
                set(saved);
                panel.isOpen = false;
            },
            /** Returns true when the page has to be loaded again (new colours). */
            async save({ forEveryone, brandColor }) {
                const newBrand = brandColor && brandColor !== saved.brand_color;
                saved = await orm.call("fad.split.theme.settings", "save_theme", [{ ...settings }], {
                    for_everyone: Boolean(forEveryone),
                    brand_color: newBrand ? brandColor : null,
                });
                set(saved);
                panel.isOpen = false;
                return Boolean(newBrand);
            },
            async hideRecent() {
                set({ show_recent: false });
                await this.save({});
            },
            async reset() {
                saved = await orm.call("fad.split.theme.settings", "reset_theme", []);
                set(saved);
            },
        };
    },
};

registry.category("services").add("fad_split_view_theme", themeService);

export function useThemeSettings() {
    return useState(useService("fad_split_view_theme").settings);
}
