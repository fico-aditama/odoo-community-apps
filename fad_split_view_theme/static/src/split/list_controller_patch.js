import { onMounted, onWillUnmount, reactive, useEffect, useState, useSubEnv } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { useSetupAction } from "@web/search/action_hook";
import { FormController } from "@web/views/form/form_controller";
import { ListController } from "@web/views/list/list_controller";

patch(ListController.prototype, {
    setup() {
        super.setup(...arguments);
        this.fadSplit = useService("fad_split");
        this.fadSplitState = useState(this.fadSplit.state);
        // For the control panel and the rows, which only know the search and the records.
        this.fadFilesState = reactive({ counts: {} });
        useSubEnv({ fadList: this });
        this.fadLoadFiles();
        if (!this.fadCanSplit) {
            return;
        }
        useSetupAction({
            beforeLeave: (options) => this.fadSplit.leaveList(this, options),
            getLocalState: () => ({
                fadSplitResId: this.fadIsSplit && this.fadSplit.state.activeResId,
            }),
        });
        onMounted(() => {
            const resId = this.props.state?.fadSplitResId;
            if (resId && this.fadSplit.state.enabled) {
                this.fadOpenSplit(resId);
            }
        });
        onWillUnmount(() => this.fadSplit.release(this));
        // The pane starts under the control panel of the list, whatever its height.
        useEffect(
            (isSplit) => {
                const panel = isSplit && this.rootRef.el.querySelector(".o_control_panel");
                if (!panel) {
                    return;
                }
                const place = () =>
                    document.body.style.setProperty(
                        "--fad-split-top",
                        `${Math.round(panel.getBoundingClientRect().bottom)}px`
                    );
                const observer = new ResizeObserver(place);
                observer.observe(panel);
                place();
                return () => observer.disconnect();
            },
            () => [this.fadIsSplit]
        );
        // Mark the row of the open record.
        useEffect(() => {
            const resId = this.fadIsSplit && this.fadSplitState.activeResId;
            const open = resId && this.model.root.records.find((r) => r.resId === resId);
            for (const row of this.rootRef.el.querySelectorAll(".o_data_row")) {
                row.classList.toggle("fad_split_row", Boolean(open) && row.dataset.id === open.id);
            }
        });
    },

    /** Number of files of each record on the page. */
    fadLoadFiles() {
        if (this.env.inDialog || this.env.isSmall) {
            return;
        }
        useEffect(
            (resIds) => {
                if (!resIds) {
                    this.fadFilesState.counts = {};
                    return;
                }
                this.orm.silent
                    .formattedReadGroup(
                        "ir.attachment",
                        [
                            ["res_model", "=", this.props.resModel],
                            ["res_id", "in", resIds.split(",").map(Number)],
                        ],
                        ["res_id"],
                        ["__count"]
                    )
                    .then((groups) => {
                        this.fadFilesState.counts = Object.fromEntries(
                            groups.map((group) => [group.res_id, group.__count])
                        );
                    });
            },
            () => [
                this.model.useSampleModel
                    ? ""
                    : (this.model.root?.records || []).map((record) => record.resId).filter(Boolean).join(","),
            ]
        );
    },

    get fadCanCreateMany() {
        return Boolean(this.activeActions.create && this.props.showButtons && this.fadCanSplit);
    },

    async fadFoldAll(isFolded) {
        const visit = async (groups) => {
            for (const group of groups) {
                if (group.isFolded !== isFolded) {
                    await group.toggle();
                }
                if (!isFolded && group.list.isGrouped) {
                    await visit(group.list.groups);
                }
            }
        };
        await visit(this.model.root.groups);
    },

    get fadCanSplit() {
        const { actionType, views } = this.env.config;
        return Boolean(
            !this.env.inDialog &&
                actionType === "ir.actions.act_window" &&
                !this.archInfo.openAction &&
                this.props.allowOpenAction &&
                views?.some(([, type]) => type === "form")
        );
    },

    get fadIsSplit() {
        return this.fadSplitState.current?.owner === this;
    },

    fadOpenSplit(resId) {
        const [formViewId] = this.env.config.views.find(([, type]) => type === "form");
        return this.fadSplit.open(this, {
            resId,
            resIds: this.model.root.records.map((record) => record.resId),
            resModel: this.props.resModel,
            context: this.props.context,
            viewId: formViewId,
            actionId: this.env.config.actionId,
        });
    },

    async openRecord(record, options = {}) {
        if (
            !this.fadSplit.state.enabled ||
            !this.fadCanSplit ||
            this.env.isSmall ||
            options.newWindow ||
            !record.resId
        ) {
            return super.openRecord(...arguments);
        }
        if ((await record.isDirty()) && !(await record.save())) {
            return;
        }
        return this.fadOpenSplit(record.resId);
    },
});

// The list has to follow what is saved or executed in the record next to it.
patch(FormController.prototype, {
    async onRecordSaved() {
        const result = await super.onRecordSaved(...arguments);
        this.env.fadSplitReload?.();
        return result;
    },

    async afterExecuteActionButton() {
        const result = await super.afterExecuteActionButton(...arguments);
        this.env.fadSplitReload?.();
        return result;
    },
});
