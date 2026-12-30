import { Component, onError, useEffect, useRef, useState, useSubEnv } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { SIZES } from "@web/core/ui/ui_service";
import { useHotkey } from "@web/core/hotkeys/hotkey_hook";
import { useService } from "@web/core/utils/hooks";
import { getDefaultConfig, View } from "@web/views/view";

/** One record. A new instance is created for each record opened from the list. */
class FadSplitForm extends Component {
    static template = "fad_split_view_theme.SplitForm";
    static components = { View };
    static props = { current: Object };

    setup() {
        this.split = useService("fad_split");
        this.splitState = useState(this.split.state);
        this.rootRef = useRef("root");
        this.actionService = useService("action");
        const { params, beforeLeave } = this.props.current;

        const config = Object.assign(getDefaultConfig(), {
            actionId: params.actionId,
            actionType: "ir.actions.act_window",
            views: [[params.viewId, "form"]],
            historyBack: () => this.split.discard(),
        });
        // Forms choose their layout from the window size. The pane is half of it, so
        // the chatter goes below the form and not beside it.
        const { ui } = this.env.services;
        const paneUi = Object.create(ui, {
            size: { get: () => Math.min(ui.size, SIZES.LG), configurable: true },
        });
        useSubEnv({
            config,
            services: Object.create(this.env.services, {
                ui: { value: paneUi, enumerable: true },
            }),
            fadSplitReload: () => this.split.reload(),
        });

        this.viewProps = {
            type: "form",
            resModel: params.resModel,
            resId: params.resId,
            resIds: params.resIds,
            viewId: params.viewId,
            context: params.context,
            display: { controlPanel: {} },
            loadActionMenus: true,
            preventCreate: true,
            updateActionState: ({ resId }) => this.onRecordShown(resId),
            __beforeLeave__: beforeLeave,
        };

        // The list has the same shortcuts: here they go to the record.
        for (const [hotkey, name] of [["alt+n", "next"], ["alt+p", "previous"]]) {
            useHotkey(
                hotkey,
                () => this.rootRef.el.querySelector(`.o_control_panel .o_pager_${name}`)?.click(),
                { bypassEditableProtection: true, allowRepeat: true }
            );
        }

        onError((error) => {
            this.split.discard();
            Promise.resolve().then(() => {
                throw error;
            });
        });
    }

    /** The pager of the pane, or a duplicate, can show another record of the list. */
    onRecordShown(resId) {
        if (resId && resId !== this.split.state.activeResId) {
            this.split.state.activeResId = resId;
        }
    }

    get placeTitle() {
        return this.splitState.place === "below"
            ? _t("Show the record beside the list")
            : _t("Show the record under the list");
    }

    async openFull() {
        const { resModel, resIds, context, viewId } = this.props.current.params;
        const resId = this.split.state.activeResId;
        await this.actionService.doAction(
            {
                type: "ir.actions.act_window",
                res_model: resModel,
                res_id: resId,
                views: [[viewId, "form"]],
                context,
            },
            { props: { resIds } }
        );
    }
}

export class FadSplitPane extends Component {
    static template = "fad_split_view_theme.SplitPane";
    static components = { FadSplitForm };
    static props = {};

    setup() {
        this.split = useService("fad_split");
        this.state = useState(this.split.state);
        useEffect(
            (open, place) => {
                document.body.classList.toggle("fad_split_on", open);
                document.body.classList.toggle("fad_split_below", open && place === "below");
                return () => document.body.classList.remove("fad_split_on", "fad_split_below");
            },
            () => [Boolean(this.state.current), this.state.place]
        );
    }
}

registry.category("main_components").add("fad_split_view_theme.split_pane", { Component: FadSplitPane });
