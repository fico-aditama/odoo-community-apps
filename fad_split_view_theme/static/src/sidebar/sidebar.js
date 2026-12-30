import { Component, onMounted, onWillUnmount, useEffect, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { useBus, useService } from "@web/core/utils/hooks";
import { computeAppsAndMenuItems, reorderApps } from "@web/webclient/menus/menu_helpers";
import { useThemeSettings } from "../theme/theme_service";

// Buttons at the bottom, away from the apps of the daily work.
const PINNED_APPS = {
    "base.menu_management": "fa fa-th-large",
    "base.menu_administration": "fa fa-cog",
};
// The website app fills its top menu with entries that only its own navbar can run.
const KEEP_TOP_MENU = ["website.menu_website_configuration"];

export class FadSidebar extends Component {
    static template = "fad_split_view_theme.Sidebar";
    static props = {};

    setup() {
        this.menuService = useService("menu");
        this.actionService = useService("action");
        this.commandService = useService("command");
        this.sidebar = useState(useService("fad_sidebar"));
        this.recent = useState(useService("fad_recent"));
        this.theme = useService("fad_split_view_theme");
        this.settings = useThemeSettings();
        this.state = useState({
            recentTab: "menus",
            fullscreen: false,
            unfolded: {},
            activeMenuId: false,
            currentAppId: false,
        });
        this.lastClickedId = false;

        useBus(this.env.bus, "MENUS:APP-CHANGED", () => {
            this.syncCurrentApp();
            this.render();
        });
        useBus(this.env.bus, "ACTION_MANAGER:UI-UPDATED", ({ detail: mode }) => {
            if (mode === "new") {
                return;
            }
            this.state.fullscreen = mode === "fullscreen";
            this.syncCurrentApp();
            this.syncActiveMenu();
        });

        onMounted(() => {
            this.syncCurrentApp();
            this.syncActiveMenu();
        });
        useEffect(
            (shown, collapsed, hideTopMenu) => {
                const { classList } = document.body;
                classList.toggle("fad_sidebar_on", shown);
                classList.toggle("fad_sidebar_collapsed", shown && collapsed);
                classList.toggle("fad_sidebar_hide_top", shown && hideTopMenu);
            },
            () => [
                this.isShown,
                this.sidebar.collapsed,
                !this.sidebar.collapsed && !KEEP_TOP_MENU.includes(this.currentApp?.xmlid),
            ]
        );
        onWillUnmount(() =>
            document.body.classList.remove(
                "fad_sidebar_on",
                "fad_sidebar_collapsed",
                "fad_sidebar_hide_top"
            )
        );
    }

    get isShown() {
        return !this.state.fullscreen && this.settings.menu_mode === "sidebar";
    }

    get currentApp() {
        return this.state.currentAppId && this.menuService.getMenu(this.state.currentAppId);
    }

    /** Same apps, icons and order as the home menu. */
    get apps() {
        const { apps } = computeAppsAndMenuItems(this.menuService.getMenuAsTree("root"));
        const order = JSON.parse(user.settings?.homemenu_config || "null");
        if (order) {
            reorderApps(apps, order);
        }
        return apps.map((app) => ({
            ...app,
            sections: this.menuService.getMenuAsTree(app.id).childrenTree,
        }));
    }

    /** A pinned app is in the list only while it is open: that is where its menus are. */
    get mainApps() {
        return this.apps.filter(
            (app) => !(app.xmlid in PINNED_APPS) || app.id === this.state.currentAppId
        );
    }

    get pinnedApps() {
        return this.apps
            .filter((app) => app.xmlid in PINNED_APPS)
            .map((app) => ({ ...app, icon: PINNED_APPS[app.xmlid] }));
    }

    get company() {
        const { id, name } = user.activeCompany;
        return { name, logo: `/web/image/res.company/${id}/logo_web/64x64` };
    }

    openSearch() {
        // "/" lists the apps and the menus.
        this.commandService.openMainPalette({ searchValue: "/" });
    }

    get recentItems() {
        if (this.state.recentTab === "menus") {
            return this.recent.menus
                .map(({ id }) => this.menuService.getMenu(id))
                .filter(Boolean)
                .map((menu) => ({
                    key: menu.id,
                    label: menu.name,
                    icon: this.menuService.getMenu(menu.appID)?.webIconData,
                    href: this.getHref(menu),
                    open: () => this.openMenu(menu),
                }));
        }
        return this.recent.records.map(({ resModel, resId, name, appId }) => ({
            key: `${resModel},${resId}`,
            label: name,
            icon: this.menuService.getMenu(appId)?.webIconData,
            href: `/odoo/${resModel.includes(".") ? resModel : "m-" + resModel}/${resId}`,
            open: () =>
                this.actionService.doAction({
                    type: "ir.actions.act_window",
                    res_model: resModel,
                    res_id: resId,
                    views: [[false, "form"]],
                }),
        }));
    }

    get hasRecent() {
        const { menus, records } = this.recent;
        return this.settings.show_recent && !this.sidebar.collapsed && menus.length + records.length;
    }

    getHref(menu) {
        return `/odoo/${menu.actionPath || "action-" + menu.actionID}`;
    }

    syncCurrentApp() {
        const app = this.menuService.getCurrentApp();
        if (app && app.id !== this.state.currentAppId) {
            this.state.currentAppId = app.id;
            this.state.unfolded[app.id] = true;
        }
    }

    /** The menu service only knows the current app, so the entry is found by its action. */
    syncActiveMenu() {
        const actionId = this.actionService.currentController?.action?.id;
        const matches = this.menuService
            .getAll()
            .filter(
                (menu) =>
                    actionId &&
                    menu.actionID === actionId &&
                    menu.appID === this.state.currentAppId &&
                    !menu.children.length
            );
        if (matches.length) {
            const clicked = matches.find((menu) => menu.id === this.lastClickedId);
            const activeMenuId = (clicked || matches[0]).id;
            if (activeMenuId !== this.state.activeMenuId) {
                this.state.activeMenuId = activeMenuId;
                this.recent.addMenu(activeMenuId);
            }
            this.unfoldParents(this.state.activeMenuId);
        } else if (!this.menuService.getMenu(this.state.activeMenuId)) {
            this.state.activeMenuId = false;
        } else if (
            this.menuService.getMenu(this.state.activeMenuId).appID !== this.state.currentAppId
        ) {
            this.state.activeMenuId = false;
        }
    }

    unfoldParents(menuId) {
        const search = (menu) => {
            if (menu.id === menuId) {
                return true;
            }
            if (menu.childrenTree.some(search)) {
                this.state.unfolded[menu.id] = true;
                return true;
            }
            return false;
        };
        search(this.menuService.getMenuAsTree(this.state.currentAppId));
    }

    toggle(menuId) {
        this.state.unfolded[menuId] = !this.state.unfolded[menuId];
    }

    onAppClick(app) {
        if (this.sidebar.collapsed || !app.sections.length) {
            this.openMenu(app);
        } else {
            this.toggle(app.id);
        }
    }

    openMenu(menu) {
        this.lastClickedId = menu.id;
        return this.menuService.selectMenu(menu.id);
    }
}

registry.category("main_components").add("fad_split_view_theme.sidebar", { Component: FadSidebar });
