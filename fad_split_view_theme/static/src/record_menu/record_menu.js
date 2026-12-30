import { Component, reactive, useEffect, useExternalListener, useRef, useState } from "@odoo/owl";
import { ConfirmationDialog, deleteConfirmationMessage } from "@web/core/confirmation_dialog/confirmation_dialog";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { KanbanController } from "@web/views/kanban/kanban_controller";
import { ListController } from "@web/views/list/list_controller";
import { FormViewDialog } from "@web/views/view_dialogs/form_view_dialog";

registry.category("services").add("fad_record_menu", {
    start() {
        return reactive({ menu: null });
    },
});

class FadRecordMenuItems extends Component {
    static template = "fad_split_view_theme.RecordMenu";
    static props = { menu: Object, close: Function };

    setup() {
        this.rootRef = useRef("root");
        const close = (ev) => {
            if (!this.rootRef.el?.contains(ev.target)) {
                this.props.close();
            }
        };
        useExternalListener(window, "pointerdown", close, { capture: true });
        useExternalListener(window, "wheel", close, { capture: true });
        useExternalListener(window, "keydown", (ev) => this.onKeydown(ev), { capture: true });
        useEffect(() => {
            // Kept inside the window.
            const { el } = this.rootRef;
            const { x, y } = this.props.menu;
            el.style.left = `${Math.max(4, Math.min(x, window.innerWidth - el.offsetWidth - 8))}px`;
            el.style.top = `${Math.max(4, Math.min(y, window.innerHeight - el.offsetHeight - 8))}px`;
            el.querySelector("button").focus({ preventScroll: true });
        });
    }

    onKeydown(ev) {
        const buttons = [...this.rootRef.el.querySelectorAll("button")];
        const index = buttons.indexOf(document.activeElement);
        if (ev.key === "Escape") {
            this.props.close();
        } else if (ev.key === "ArrowDown") {
            buttons[(index + 1) % buttons.length].focus();
        } else if (ev.key === "ArrowUp") {
            buttons.at(index - 1).focus();
        } else {
            return;
        }
        ev.preventDefault();
        ev.stopPropagation();
    }

    select(item) {
        this.props.close();
        item.run();
    }
}

class FadRecordMenu extends Component {
    static template = "fad_split_view_theme.RecordMenuContainer";
    static components = { FadRecordMenuItems };
    static props = {};

    setup() {
        this.state = useState(useService("fad_record_menu"));
    }

    close() {
        this.state.menu = null;
    }
}

registry.category("main_components").add("fad_split_view_theme.record_menu", { Component: FadRecordMenu });

const recordMenuPatch = () => ({
    setup() {
        super.setup(...arguments);
        if (this.env.inDialog) {
            return;
        }
        this.fadRecordMenu = useService("fad_record_menu");
        this.fadServices = {
            action: useService("action"),
            dialog: useService("dialog"),
            orm: useService("orm"),
        };
        useEffect(
            (el) => {
                const onContextMenu = (ev) => this.fadOnContextMenu(ev);
                el?.addEventListener("contextmenu", onContextMenu);
                return () => el?.removeEventListener("contextmenu", onContextMenu);
            },
            () => [this.rootRef.el]
        );
    },

    fadOnContextMenu(ev) {
        const el = ev.target.closest(".o_data_row, .o_kanban_record:not(.o_kanban_ghost)");
        const record =
            el && this.model.root.records.find((record) => record.id === el.dataset.id);
        // The menu of the browser stays on links, inputs and selected text.
        if (
            !record?.resId ||
            record.isInEdition ||
            this.model.useSampleModel ||
            ev.target.closest("input, textarea, a[href]") ||
            !document.getSelection().isCollapsed
        ) {
            return;
        }
        ev.preventDefault();
        this.fadRecordMenu.menu = {
            key: `${record.id},${ev.clientX},${ev.clientY}`,
            x: ev.clientX,
            y: ev.clientY,
            groups: this.fadGetMenuGroups(record),
        };
    },

    fadGetMenuGroups(record) {
        const { action, dialog, orm } = this.fadServices;
        const { resId, resModel, context } = record;
        const { activeActions = {} } = this.props.archInfo;
        const reload = () => this.model.load();
        const formView = this.env.config.views?.find(([, type]) => type === "form");
        const open = [];
        if (formView) {
            open.push(
                {
                    icon: "fa fa-eye",
                    label: _t("Quick Open"),
                    run: () =>
                        dialog.add(FormViewDialog, {
                            resModel,
                            resId,
                            context,
                            viewId: formView[0],
                            title: record.data.display_name || record.data.name || undefined,
                            onRecordSaved: reload,
                        }),
                },
                {
                    icon: "fa fa-external-link",
                    label: _t("Open in a New Tab"),
                    hint: _t("Ctrl+click"),
                    run: () => this.openRecord(record, { newWindow: true }),
                }
            );
        }
        if (this.fadCanSplit) {
            open.push({
                icon: "fa fa-columns",
                label: _t("Split View"),
                run: () => this.fadOpenSplit(resId),
            });
        }
        const edit = [];
        if (activeActions.create && activeActions.duplicate) {
            edit.push({
                icon: "fa fa-clone",
                label: _t("Duplicate"),
                run: async () => {
                    await orm.call(resModel, "copy", [[resId]], { context });
                    await reload();
                },
            });
        }
        const activeField = ["active", "x_active"].find((name) => name in this.props.fields);
        if (activeActions.edit && activeField && !this.props.fields[activeField].readonly) {
            if (record.data[activeField] === false) {
                edit.push({
                    icon: "oi oi-unarchive",
                    label: _t("Unarchive"),
                    run: async () => {
                        await record.unarchive();
                        await reload();
                    },
                });
            } else {
                edit.push({
                    icon: "oi oi-archive",
                    label: _t("Archive"),
                    run: () =>
                        dialog.add(ConfirmationDialog, {
                            body: _t("Are you sure that you want to archive this record?"),
                            confirmLabel: _t("Archive"),
                            confirm: async () => {
                                await record.archive();
                                await reload();
                            },
                            cancel: () => {},
                        }),
                });
            }
        }
        if (activeActions.delete) {
            edit.push({
                icon: "fa fa-trash-o",
                label: _t("Delete"),
                isDanger: true,
                run: () =>
                    dialog.add(ConfirmationDialog, {
                        title: _t("Delete"),
                        body: deleteConfirmationMessage,
                        confirmLabel: _t("Delete"),
                        confirm: async () => {
                            await orm.unlink(resModel, [resId], { context });
                            await reload();
                        },
                        cancel: () => {},
                    }),
            });
        }
        const print = (this.props.info.actionMenus?.print || []).map((report) => ({
            icon: "fa fa-print",
            label: report.name || report.description,
            run: () =>
                action.doAction(report.id, {
                    additionalContext: {
                        ...context,
                        active_id: resId,
                        active_ids: [resId],
                        active_model: resModel,
                    },
                    onClose: reload,
                }),
        }));
        return [
            { key: "open", items: open },
            { key: "edit", items: edit },
            { key: "print", title: _t("Print"), items: print },
        ].filter((group) => group.items.length);
    },
});

patch(ListController.prototype, recordMenuPatch());
patch(KanbanController.prototype, recordMenuPatch());
