import { Component, reactive, useEffect, useState, useSubEnv } from "@odoo/owl";
import { browser } from "@web/core/browser/browser";
import { Dialog } from "@web/core/dialog/dialog";
import { SIZES } from "@web/core/ui/ui_service";
import { useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { FormController } from "@web/views/form/form_controller";
import { useThemeSettings } from "../theme/theme_service";

const CHATTER_KEY = "fad_split_view_theme.chatter_hidden";
// What a write can put back as it was.
const UNDO_TYPES = [
    "char", "text", "html", "integer", "float", "monetary", "date", "datetime",
    "selection", "boolean", "many2one",
];

const chatter = reactive({ isHidden: browser.localStorage.getItem(CHATTER_KEY) === "1" });

class FadLeaveDialog extends Component {
    static template = "fad_split_view_theme.LeaveDialog";
    static components = { Dialog };
    static props = { close: Function, choose: Function };

    choose(choice) {
        this.props.choose(choice);
        this.props.close();
    }
}

patch(FormController.prototype, {
    setup() {
        const isPage = !this.env.inDialog && !this.env.fadSplitReload;
        if (isPage) {
            // Forms put the chatter beside or below from the size of the window.
            const { ui, fad_split_view_theme: theme } = this.env.services;
            const formUi = Object.create(ui, {
                size: {
                    get: () => {
                        if (ui.size < SIZES.LG) {
                            return ui.size;
                        }
                        return theme.settings.chatter === "beside" ? SIZES.XXL : SIZES.XL;
                    },
                    configurable: true,
                },
            });
            useSubEnv({
                services: Object.create(this.env.services, {
                    ui: { value: formUi, enumerable: true },
                }),
            });
        }
        super.setup(...arguments);
        this.fadSettings = useThemeSettings();
        this.fadChatter = useState(chatter);
        this.fadHistory = useState({ resId: false, done: [], undone: [] });
        this.fadBefore = null;
        this.fadHasChatter =
            !this.env.inDialog && Boolean(this.archInfo.xmlDoc?.querySelector("chatter"));
        useEffect(
            (resId) => {
                if (resId !== this.fadHistory.resId) {
                    Object.assign(this.fadHistory, { resId, done: [], undone: [] });
                }
            },
            () => [this.model.root?.resId]
        );
    },

    get className() {
        const result = super.className;
        result.fad_chatter_hidden = this.fadHasChatter && this.fadChatter.isHidden;
        return result;
    },

    fadToggleChatter() {
        chatter.isHidden = !chatter.isHidden;
        browser.localStorage.setItem(CHATTER_KEY, chatter.isHidden ? "1" : "0");
    },

    // ------------------------------------------------------------------
    // Leaving with changes
    // ------------------------------------------------------------------

    /** Returns false to stay. */
    async fadAskLeave() {
        const { root } = this.model;
        if (this.fadSettings.leave_mode !== "ask" || !(await root.isDirty())) {
            return true;
        }
        const choice = await new Promise((resolve) => {
            this.dialogService.add(
                FadLeaveDialog,
                { choose: resolve },
                { onClose: () => resolve("stay") }
            );
        });
        if (choice === "discard") {
            await root.discard();
        }
        return choice !== "stay";
    },

    async beforeLeave({ forceLeave } = {}) {
        if (!forceLeave && !(await this.fadAskLeave())) {
            return false;
        }
        return super.beforeLeave(...arguments);
    },

    async onPagerUpdate() {
        if (await this.fadAskLeave()) {
            return super.onPagerUpdate(...arguments);
        }
    },

    // ------------------------------------------------------------------
    // Undo and redo of what was saved
    // ------------------------------------------------------------------

    async onWillSaveRecord(record, changes) {
        const result = await super.onWillSaveRecord(...arguments);
        this.fadBefore = null;
        const names = Object.keys(changes || {});
        if (
            result !== false &&
            record.resId &&
            names.length &&
            !this.env.inDialog &&
            names.every((name) => UNDO_TYPES.includes(record.fields[name]?.type))
        ) {
            const [values] = await this.orm.silent.read(record.resModel, [record.resId], names, {
                load: false,
            });
            delete values.id;
            this.fadBefore = values;
        }
        return result;
    },

    async onRecordSaved(record, changes) {
        const result = await super.onRecordSaved(...arguments);
        if (this.fadBefore) {
            this.fadHistory.done.push({ before: this.fadBefore, after: { ...changes } });
        } else {
            // Lines or a new record: earlier values may not fit any more.
            this.fadHistory.done = [];
        }
        this.fadHistory.undone = [];
        this.fadBefore = null;
        return result;
    },

    async fadWrite(values) {
        const { resModel, resId, context } = this.model.root;
        await this.orm.write(resModel, [resId], values, { context });
        await this.model.load();
        this.env.fadSplitReload?.();
    },

    async fadUndo() {
        if (await this.model.root.isDirty()) {
            // Not saved yet: only that is dropped.
            return this.model.root.discard();
        }
        const change = this.fadHistory.done.at(-1);
        await this.fadWrite(change.before);
        this.fadHistory.done.pop();
        this.fadHistory.undone.push(change);
    },

    async fadRedo() {
        const change = this.fadHistory.undone.at(-1);
        await this.fadWrite(change.after);
        this.fadHistory.undone.pop();
        this.fadHistory.done.push(change);
    },
});
