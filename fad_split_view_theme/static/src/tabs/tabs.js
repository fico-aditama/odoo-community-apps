import { Component, onWillStart, reactive, useExternalListener, useState } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { useBus, useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { SearchBarMenu } from "@web/search/search_bar_menu/search_bar_menu";
import { useThemeSettings } from "../theme/theme_service";

const ICONS = {
    favorite: "fa fa-star-o",
    filter: "fa fa-filter",
    dateFilter: "fa fa-filter",
    groupBy: "oi oi-group",
    dateGroupBy: "oi oi-group",
};

function tabKey(item, option) {
    return [item.type, item.fieldName || "", item.description, option?.id || ""].join("|");
}

/** Filters pinned by the user, per model. */
export const tabsService = {
    dependencies: ["orm"],
    start(env, { orm }) {
        const state = reactive({});
        return {
            state,
            async load(resModel) {
                if (!state[resModel]) {
                    state[resModel] = await orm
                        .cache()
                        .call("fad.split.theme.tab", "get_tabs", [resModel]);
                }
            },
            async toggle(resModel, key) {
                state[resModel] = await orm.call("fad.split.theme.tab", "toggle_tab", [resModel, key]);
            },
        };
    },
};

export class FadTabs extends Component {
    static template = "fad_split_view_theme.Tabs";
    static props = {};

    setup() {
        const service = useService("fad_tabs");
        this.pins = useState(service.state);
        this.searchModel = this.env.searchModel;
        useBus(this.searchModel, "update", () => this.render());
        useExternalListener(window, "keydown", (ev) => {
            if (ev.altKey && ev.shiftKey && /^Digit\d$/.test(ev.code)) {
                const tab = this.tabs[Number(ev.code.at(-1))];
                if (tab) {
                    ev.preventDefault();
                    this.open(tab);
                }
            }
        });
        onWillStart(() => service.load(this.searchModel.resModel));
    }

    /** All, then the favorites, then what is pinned in the search menu. */
    get tabs() {
        const pinned = this.pins[this.searchModel.resModel] || [];
        const tabs = [];
        for (const item of this.searchModel.getSearchItems(
            (item) => item.type in ICONS && !item.fadColumn
        )) {
            if (item.options) {
                for (const option of item.options) {
                    if (pinned.includes(tabKey(item, option))) {
                        tabs.push(this.makeTab(item, option));
                    }
                }
            } else if (item.type === "favorite" || pinned.includes(tabKey(item))) {
                tabs.push(this.makeTab(item));
            }
        }
        const isFavorite = (tab) => tab.item.type === "favorite";
        return [
            { key: "all", isActive: !this.searchModel.query.length },
            ...tabs.filter(isFavorite),
            ...tabs.filter((tab) => !isFavorite(tab)),
        ];
    }

    makeTab(item, option) {
        const { query } = this.searchModel;
        const isOnly = query.every((elem) => elem.searchItemId === item.id);
        return {
            key: tabKey(item, option),
            item,
            option,
            label: option ? `${item.description}: ${option.description}` : item.description,
            icon: ICONS[item.type],
            isActive: Boolean(query.length && isOnly && (option || item).isActive),
        };
    }

    open({ item, option, isActive }) {
        const { searchModel } = this;
        searchModel.blockNotification = true;
        searchModel.clearQuery();
        if (item && !isActive) {
            if (item.type === "dateFilter") {
                searchModel.toggleDateFilter(item.id, option.id);
            } else if (item.type === "dateGroupBy") {
                searchModel.toggleDateGroupBy(item.id, option.id);
            } else {
                searchModel.toggleSearchItem(item.id);
            }
        }
        searchModel.blockNotification = false;
        searchModel._notify();
    }
}

patch(SearchBarMenu.prototype, {
    setup() {
        super.setup(...arguments);
        this.fadTabs = useService("fad_tabs");
        this.fadPins = useState(this.fadTabs.state);
        this.fadSettings = useThemeSettings();
    },

    fadIsPinned(item, option) {
        return this.fadPins[this.env.searchModel.resModel]?.includes(tabKey(item, option));
    },

    fadTogglePin(item, option) {
        this.fadTabs.toggle(this.env.searchModel.resModel, tabKey(item, option));
    },
});

registry.category("services").add("fad_tabs", tabsService);
