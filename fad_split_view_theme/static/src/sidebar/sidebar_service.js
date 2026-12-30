import { reactive } from "@odoo/owl";
import { browser } from "@web/core/browser/browser";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { session } from "@web/session";

const COLLAPSED_KEY = "fad_split_view_theme.sidebar_collapsed";
const MAX_RECENT = 5;

export const sidebarService = {
    start() {
        return reactive({
            collapsed: browser.localStorage.getItem(COLLAPSED_KEY) === "1",
            toggle() {
                this.collapsed = !this.collapsed;
                browser.localStorage.setItem(COLLAPSED_KEY, this.collapsed ? "1" : "0");
            },
        });
    },
};

/** Last menus and records opened in this browser, per user. */
export const recentService = {
    start() {
        const key = `fad_split_view_theme.recent.${session.db}.${user.userId}`;
        const stored = JSON.parse(browser.localStorage.getItem(key) || "null");
        const recent = reactive({
            menus: stored?.menus || [],
            records: stored?.records || [],
            addMenu(id) {
                add("menus", { id }, (item) => item.id === id);
            },
            addRecord({ resModel, resId, name, appId }) {
                add(
                    "records",
                    { resModel, resId, name, appId },
                    (item) => item.resModel === resModel && item.resId === resId
                );
            },
        });
        function add(kind, item, isSame) {
            recent[kind] = [item, ...recent[kind].filter((other) => !isSame(other))].slice(
                0,
                MAX_RECENT
            );
            const { menus, records } = recent;
            browser.localStorage.setItem(key, JSON.stringify({ menus, records }));
        }
        return recent;
    },
};

registry.category("services").add("fad_sidebar", sidebarService);
registry.category("services").add("fad_recent", recentService);
