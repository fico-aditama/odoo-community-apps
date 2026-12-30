import { Component, useState } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { ControlPanel } from "@web/search/control_panel/control_panel";
import { FadBatchButton } from "../batch_create/batch_create";
import { FadTabs } from "../tabs/tabs";
import { useThemeSettings } from "../theme/theme_service";

export class FadSplitToggle extends Component {
    static template = "fad_split_view_theme.SplitToggle";
    static props = {};

    setup() {
        this.split = useService("fad_split");
        this.state = useState(this.split.state);
    }

    get title() {
        return this.state.enabled
            ? _t("Split view is on: records open next to their list")
            : _t("Split view is off: records open on the full page");
    }
}

patch(ControlPanel.prototype, {
    setup() {
        super.setup(...arguments);
        this.fadSettings = useThemeSettings();
    },

    get fadBatchButton() {
        return FadBatchButton;
    },

    get fadTabs() {
        return FadTabs;
    },

    /** The page of an app with a search: not a form, a dialog or a dashboard. */
    get fadHasTabs() {
        const { env } = this;
        return Boolean(
            this.fadSettings.show_tabs &&
                !env.isSmall &&
                !env.inDialog &&
                env.searchModel?.searchMenuTypes?.has("filter") &&
                env.config.actionType === "ir.actions.act_window" &&
                env.config.viewType !== "form"
        );
    },

    get fadIsGroupedList() {
        return Boolean(this.env.fadList?.model.root?.isGrouped && !this.env.isSmall);
    },

    get fadSplitToggle() {
        return FadSplitToggle;
    },
});
