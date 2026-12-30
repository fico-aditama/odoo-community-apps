import { Component, useState } from "@odoo/owl";
import { browser } from "@web/core/browser/browser";
import { cookie } from "@web/core/browser/cookie";
import { router } from "@web/core/browser/router";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { useBus, useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { NavBar } from "@web/webclient/navbar/navbar";
import { useThemeSettings } from "../theme/theme_service";

/** Left part of the navbar: menu button, search of everything, name of the app. */
export class FadTopbar extends Component {
    static template = "fad_split_view_theme.Topbar";
    static props = {};

    setup() {
        this.menuService = useService("menu");
        this.commandService = useService("command");
        this.sidebar = useState(useService("fad_sidebar"));
        this.settings = useThemeSettings();
        // Only Enterprise has a home menu; Community keeps its own list of apps.
        this.homeMenu = this.env.services.home_menu;
        useBus(this.env.bus, "MENUS:APP-CHANGED", () => this.render());
    }

    get currentApp() {
        return this.menuService.getCurrentApp();
    }

    get hasButton() {
        return this.settings.menu_mode === "sidebar" || Boolean(this.homeMenu);
    }

    get buttonTitle() {
        if (this.settings.menu_mode === "home") {
            return _t("Home menu");
        }
        return this.sidebar.collapsed ? _t("Expand the menu") : _t("Collapse the menu");
    }

    onButtonClick() {
        if (this.settings.menu_mode === "home") {
            this.homeMenu.toggle(true);
        } else {
            this.sidebar.toggle();
        }
    }

    openSearch() {
        // "/" lists the apps and the menus.
        this.commandService.openMainPalette({ searchValue: "/" });
    }
}

patch(NavBar.prototype, {
    get fadTopbar() {
        return FadTopbar;
    },
});

/** Buttons at the right of the navbar. */
class FadSystray extends Component {
    static template = "fad_split_view_theme.Systray";
    static props = {};

    setup() {
        this.theme = useService("fad_split_view_theme");
        this.isDark = cookie.get("color_scheme") === "dark";
        this.hasDarkMode = Boolean(this.env.services.color_scheme);
        this.canDebug = user.isSystem;
    }

    async toggleDark() {
        const scheme = this.isDark ? "light" : "dark";
        await user.setUserSettings("color_scheme", scheme);
        cookie.set("color_scheme", scheme);
        browser.location.reload();
    }

    toggleDebug() {
        router.pushState({ debug: this.env.debug ? 0 : 1 }, { reload: true });
    }
}

registry
    .category("systray")
    .add(
        "fad_split_view_theme.buttons",
        { Component: FadSystray, isDisplayed: (env) => !env.isSmall },
        { sequence: 1 }
    );
