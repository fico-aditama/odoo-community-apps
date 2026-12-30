import { Component, useEffect, useState } from "@odoo/owl";
import { browser } from "@web/core/browser/browser";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { humanSize } from "@web/core/utils/binary";
import { useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { ListRenderer } from "@web/views/list/list_renderer";
import { useThemeSettings } from "../theme/theme_service";
import { FadColumnFilter } from "./column_filter";
import { FadColumnManager } from "./column_manager";

export class FadFilesBadge extends Component {
    static template = "fad_split_view_theme.FilesBadge";
    static components = { Dropdown };
    static props = { count: Number, resModel: String, resId: Number };

    setup() {
        this.orm = useService("orm");
        this.state = useState({ files: [] });
    }

    async load() {
        const { resModel, resId } = this.props;
        const files = await this.orm.searchRead(
            "ir.attachment",
            [
                ["res_model", "=", resModel],
                ["res_id", "=", resId],
            ],
            ["name", "mimetype", "file_size"],
            { limit: 20 }
        );
        this.state.files = files.map((file) => ({
            ...file,
            mimetype: file.mimetype || "",
            size: humanSize(file.file_size),
        }));
    }
}

// Only for the list of a page (env.fadList), not for the lists inside a form.
patch(ListRenderer.prototype, {
    setup() {
        super.setup(...arguments);
        this.fadIsMain = Boolean(
            this.env.fadList && this.env.searchModel && !this.env.inDialog && !this.isX2Many
        );
        if (!this.fadIsMain) {
            return;
        }
        this.fadSettings = useThemeSettings();
        this.fadFilesState = useState(this.env.fadList.fadFilesState);
        this.fadOptionsKey = `fad_columns,${this.keyOptionalFields}`;
        this.fadOptions = JSON.parse(browser.localStorage.getItem(this.fadOptionsKey) || "{}");
        useEffect(() => {
            const { classList, style } = this.rootRef.el;
            classList.toggle("fad_freeze_first", Boolean(this.fadOptions.freeze));
            classList.toggle("fad_row_numbers", Boolean(this.fadOptions.numbers));
            style.setProperty("--fad-first-row", this.props.list.offset || 0);
            // The filters stick under the titles.
            const titles = this.tableRef.el.querySelector("thead > tr");
            style.setProperty("--fad-titles-height", `${titles.offsetHeight}px`);
        });
    },

    get fadColumnFilter() {
        return FadColumnFilter;
    },

    get fadColumnManager() {
        return FadColumnManager;
    },

    get fadFilesBadge() {
        return FadFilesBadge;
    },

    get fadFiles() {
        return this.fadIsMain && this.fadFilesState.counts;
    },

    get fadHasFilters() {
        return this.fadIsMain && this.fadSettings.show_filters && !this.env.isSmall;
    },

    /** Columns without a place in the saved order stay after the one they follow in the view. */
    fadSort(columns) {
        const order = this.fadOptions?.order;
        if (!order) {
            return columns;
        }
        let last = -1;
        return columns
            .map((column, index) => {
                const position = column.type === "field" ? order.indexOf(column.name) : -1;
                last = position >= 0 ? position : last;
                return { column, index, position: position >= 0 ? position : last + 0.5 };
            })
            .sort((a, b) => a.position - b.position || a.index - b.index)
            .map(({ column }) => column);
    },

    fadSaveOptions(values) {
        Object.assign(this.fadOptions, values);
        browser.localStorage.setItem(this.fadOptionsKey, JSON.stringify(this.fadOptions));
        this.render();
    },

    getActiveColumns() {
        return this.fadSort(super.getActiveColumns(...arguments));
    },

    get displayOptionalFields() {
        return super.displayOptionalFields || Boolean(this.fadIsMain && !this.env.isSmall);
    },

    onCellClicked(record, column, ev, newWindow) {
        return super.onCellClicked(record, column, ev, newWindow || ev.ctrlKey || ev.metaKey);
    },
});
